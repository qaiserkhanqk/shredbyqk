// Speech to text with the iPhone's own recogniser (the one the keyboard microphone uses).
// Why: inside the store app, the web page's speech recognition did not start at all on a real iPhone (2026-11-30:
// nothing heard, no error). This plugin is used instead when present (js/listen.js); the web version stays for the
// website.
// JS: Speech.listen({ lang, interim }) → events "partial" { text } and "final" { text }, "end" {}, "error" { code }.
//     Speech.stop(), Speech.locales() → { locales: [...] }.
import Capacitor
import Speech
import AVFoundation

@objc(SpeechPlugin)
public class SpeechPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SpeechPlugin"
    public let jsName = "Speech"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "listen", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "locales", returnType: CAPPluginReturnPromise),
    ]
    private let engine = AVAudioEngine()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var silence: Timer?
    // How long a pause ends the listening. Food asks for longer: people stop to think between dishes (QK, 2026-11-30).
    private var pause: Double = 1.5

    @objc func locales(_ call: CAPPluginCall) {
        call.resolve(["locales": SFSpeechRecognizer.supportedLocales().map { $0.identifier }])
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { if !self.latest.isEmpty && self.task != nil { self.notifyListeners("final", data: ["text": self.latest]) }; self.finish(error: nil) }
        call.resolve()
    }

    /// { lang: "en-IN", interim: true } → resolves { lang } once listening has started (the words come as events).
    @objc func listen(_ call: CAPPluginCall) {
        let want = call.getString("lang") ?? "en-US"
        pause = max(0.8, min(8, (call.getDouble("pauseMs") ?? 1500) / 1000))
        SFSpeechRecognizer.requestAuthorization { status in
            guard status == .authorized else { call.reject("not-allowed"); return }
            let go: (Bool) -> Void = { ok in
                guard ok else { call.reject("not-allowed"); return }
                DispatchQueue.main.async { self.start(call, want: want) }
            }
            if #available(iOS 17.0, *) { AVAudioApplication.requestRecordPermission(completionHandler: go) }
            else { AVAudioSession.sharedInstance().requestRecordPermission(go) }
        }
    }

    // The language asked for, or the nearest one this phone has (no iPhone has Urdu: Hindi is the closest spoken match).
    private func recognizer(for want: String) -> SFSpeechRecognizer? {
        let fallbacks: [String: [String]] = ["ur-PK": ["hi-IN", "en-IN"], "pa-IN": ["hi-IN", "en-IN"], "hi-IN-translit": ["hi-IN", "en-IN"]]
        for id in [want] + (fallbacks[want] ?? []) + ["en-IN", "en-US"] {
            if let r = SFSpeechRecognizer(locale: Locale(identifier: id)), r.isAvailable { return r }
        }
        return SFSpeechRecognizer()
    }

    // Listening runs until the person has been quiet for `pause` seconds (or taps stop). No overall time limit.
    // iOS sometimes ends a recognition by itself mid-speech (a "final" after a short breath, or its ~1 minute cap):
    // the words so far are kept and a new recognition carries on from the same microphone (QK, 2026-11-30: "speak for
    // 7–8 seconds, then it switches off").
    private var rec: SFSpeechRecognizer?
    private var committed = ""     // words from earlier recognitions in this listen
    private var latest = ""        // committed + the current recognition's words
    private var ending = false     // the pause timer fired or stop was tapped: the next final is the last
    private var interim = true

    private func start(_ call: CAPPluginCall, want: String) {
        finish(error: nil, silent: true)
        guard let r = recognizer(for: want) else { call.reject("language-not-supported"); return }
        rec = r; committed = ""; latest = ""; ending = false; interim = call.getBool("interim") ?? true
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playAndRecord, mode: .measurement, options: [.duckOthers, .defaultToSpeaker, .allowBluetoothHFP])
            try session.setActive(true, options: .notifyOthersOnDeactivation)
            let input = engine.inputNode
            input.removeTap(onBus: 0)
            // The tap feeds whichever recognition is current, so a new one can take over without stopping the mic.
            input.installTap(onBus: 0, bufferSize: 1024, format: input.outputFormat(forBus: 0)) { [weak self] buf, _ in self?.request?.append(buf) }
            engine.prepare()
            try engine.start()
            newTask()
            // Nothing said at all: stop after 10 s.
            armSilence(10)
            call.resolve(["lang": r.locale.identifier])
        } catch {
            finish(error: error.localizedDescription, silent: true)
            call.reject("audio-capture")
        }
    }

    private func newTask() {
        guard let r = rec else { return }
        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = interim
        if r.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = false } // allow the server when it's better
        request = req
        task = r.recognitionTask(with: req) { [weak self] result, error in
            DispatchQueue.main.async { self?.handle(result, error, from: req) }
        }
    }

    private func handle(_ result: SFSpeechRecognitionResult?, _ error: Error?, from req: SFSpeechAudioBufferRecognitionRequest) {
        guard req === request else { return } // an older recognition finishing late
        if let r = result {
            let words = r.bestTranscription.formattedString
            latest = [committed, words].filter { !$0.isEmpty }.joined(separator: " ")
            if r.isFinal {
                if ending { notifyListeners("final", data: ["text": latest]); finish(error: nil); return }
                // iOS ended it early: keep the words and carry on listening.
                committed = latest
                task = nil; request = nil
                newTask()
                return
            }
            notifyListeners("partial", data: ["text": latest])
            armSilence(pause) // quiet for `pause` seconds from the last word = done
            return
        }
        if let e = error {
            if !latest.isEmpty && !ending { committed = latest; task = nil; request = nil; newTask(); return } // a hiccup mid-speech: carry on
            if !latest.isEmpty { notifyListeners("final", data: ["text": latest]); finish(error: nil); return }
            finish(error: (e as NSError).localizedDescription)
        }
    }

    private func armSilence(_ seconds: Double) {
        silence?.invalidate()
        silence = Timer.scheduledTimer(withTimeInterval: seconds, repeats: false) { [weak self] _ in self?.wrapUp() }
    }

    // Done listening: ask for the last words, and finish even if iOS never answers.
    private func wrapUp() {
        guard request != nil, !ending else { return }
        ending = true
        request?.endAudio()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
            guard let self = self, self.ending, self.task != nil else { return }
            if !self.latest.isEmpty { self.notifyListeners("final", data: ["text": self.latest]) }
            self.finish(error: nil)
        }
    }

    private func finish(error: String?, silent: Bool = false) {
        silence?.invalidate(); silence = nil
        if engine.isRunning { engine.stop() }
        engine.inputNode.removeTap(onBus: 0)
        request?.endAudio(); request = nil
        let had = task != nil
        task?.cancel(); task = nil
        ending = false
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        if silent || !had { return }
        if let e = error { notifyListeners("error", data: ["code": e]) }
        notifyListeners("end", data: [:])
    }
}
