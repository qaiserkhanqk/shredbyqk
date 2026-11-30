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
        DispatchQueue.main.async { self.finish(error: nil) }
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

    private func start(_ call: CAPPluginCall, want: String) {
        finish(error: nil, silent: true)
        guard let rec = recognizer(for: want) else { call.reject("language-not-supported"); return }
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playAndRecord, mode: .measurement, options: [.duckOthers, .defaultToSpeaker, .allowBluetoothHFP])
            try session.setActive(true, options: .notifyOthersOnDeactivation)
            let req = SFSpeechAudioBufferRecognitionRequest()
            req.shouldReportPartialResults = call.getBool("interim") ?? true
            if rec.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = false } // allow the server when it's better
            request = req
            let input = engine.inputNode
            input.removeTap(onBus: 0)
            input.installTap(onBus: 0, bufferSize: 1024, format: input.outputFormat(forBus: 0)) { buf, _ in req.append(buf) }
            engine.prepare()
            try engine.start()
            task = rec.recognitionTask(with: req) { [weak self] result, error in
                guard let self = self else { return }
                if let r = result {
                    let text = r.bestTranscription.formattedString
                    self.notifyListeners(r.isFinal ? "final" : "partial", data: ["text": text])
                    if r.isFinal { self.finish(error: nil); return }
                    // Stop once the person has been quiet for `pause` seconds.
                    DispatchQueue.main.async {
                        self.silence?.invalidate()
                        self.silence = Timer.scheduledTimer(withTimeInterval: self.pause, repeats: false) { _ in self.request?.endAudio() }
                    }
                }
                if let e = error { self.finish(error: (e as NSError).localizedDescription) }
            }
            // Nothing said at all: stop after 8 s.
            silence = Timer.scheduledTimer(withTimeInterval: 8, repeats: false) { [weak self] _ in self?.request?.endAudio() }
            call.resolve(["lang": rec.locale.identifier])
        } catch {
            finish(error: error.localizedDescription, silent: true)
            call.reject("audio-capture")
        }
    }

    private func finish(error: String?, silent: Bool = false) {
        silence?.invalidate(); silence = nil
        if engine.isRunning { engine.stop() }
        engine.inputNode.removeTap(onBus: 0)
        request?.endAudio(); request = nil
        let had = task != nil
        task?.cancel(); task = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        if silent || !had { return }
        if let e = error { notifyListeners("error", data: ["code": e]) }
        notifyListeners("end", data: [:])
    }
}
