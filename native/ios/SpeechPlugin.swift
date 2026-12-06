// Speech to text with the iPhone's own recogniser (the one the keyboard microphone uses).
// Why: inside the store app, the web page's speech recognition did not start at all on a real iPhone (2026-11-30:
// nothing heard, no error). This plugin is used instead when present (js/listen.js); the web version stays for the
// website.
//
// Two languages at once (QK, 2026-11-30: "yaar Muhammad, maine aaj ye kiya" and "yaar Muhammad, I did this" must
// both be understood). No iPhone recognises Urdu. Hindi hears spoken Urdu well but mangles English words; English
// (India) hears English and garbles Urdu. So both listen to the same microphone side by side ("lanes"), and when the
// person stops, the lane whose words iOS was more confident about wins. Both texts are passed on, so the food page can
// pick the one that names more dishes. Each lane is told the words it is likely to hear (contextualStrings).
//
// JS: Speech.listen({ lang, interim, pauseMs, dual }) → events "partial" { text }, "final" { text, alts: [...],
//     lang }, "end" {}, "error" { code }. Speech.stop() keeps the words so far. Speech.locales() → { locales }.
// Listening runs until the person has been quiet for `pauseMs` (or taps stop); no overall time limit. When iOS ends a
// recognition by itself mid-speech, the words are kept and a new one carries on from the same microphone.
import Capacitor
import Speech
import AVFoundation

private final class Lane {
    let rec: SFSpeechRecognizer
    var request: SFSpeechAudioBufferRecognitionRequest?
    var task: SFSpeechRecognitionTask?
    var committed = ""          // words from earlier recognitions in this listen
    var latest = ""             // committed + the current recognition's words
    var taskWords = ""          // the current recognition's words, to spot iOS starting over after a pause
    var confSum: Float = 0      // iOS's confidence for each final word, summed
    var confN = 0
    var done = false            // this lane gave its last words
    init(_ rec: SFSpeechRecognizer) { self.rec = rec }
    var score: Float { confN > 0 ? confSum / Float(confN) : 0 }
}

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
    private var lanes: [Lane] = []
    private var silence: Timer?
    private var pause: Double = 1.5
    private var manual = false
    private var interim = true
    private var ending = false
    private var running = false

    // Words people say to Muhammad and when logging food or training. Latin for English (India), Hindi letters for
    // the Hindi lane (the app turns those back into Roman Urdu).
    private static let hintsLatin = ["yaar", "yar", "Muhammad", "QK", "bhai", "nahi", "kiya", "kya", "khaya", "khayi", "piya", "maine",
        "aaj", "kal", "abhi", "theek", "acha", "shukriya", "inshallah", "mashallah", "roti", "paratha", "parathe", "chai", "daal", "karahi",
        "qeema", "keema", "biryani", "pulao", "nihari", "haleem", "kebab", "tikka", "lassi", "anda", "omelette", "sabzi", "chawal",
        "squat", "deadlift", "bench press", "workout", "reps", "sets",
        // Training talk (QK, 2026-11-30: "I'm an athlete, I need to increase my speed" came out as "arm T").
        "athlete", "I'm an athlete", "speed", "increase my speed", "sprint", "agility", "stamina", "endurance", "strength",
        "power", "explosive", "conditioning", "mobility", "flexibility", "cardio", "running", "football", "cricket",
        "boxing", "MMA", "fat loss", "lose weight", "gain weight", "muscle", "bulk", "cut", "protein", "calories",
        "macros", "carbs", "injury", "knee", "shoulder", "back pain", "recovery", "sleep", "steps", "diet plan"]
    private static let hintsHindi = ["यार", "मुहम्मद", "नहीं", "किया", "खाया", "पिया", "मैंने", "आज", "अभी", "रोटी", "पराठा", "चाय", "दाल",
        "कड़ाही", "कीमा", "बिरयानी", "वर्कआउट", "एथलीट", "स्पीड", "स्टैमिना", "डाइट", "प्रोटीन", "कैलोरी", "जिम"]

    @objc func locales(_ call: CAPPluginCall) {
        call.resolve(["locales": SFSpeechRecognizer.supportedLocales().map { $0.identifier }])
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { if self.running { self.sendFinal() }; self.finish(error: nil) }
        call.resolve()
    }

    /// { lang: "en-IN", interim: true, pauseMs, dual } → resolves { lang, langs } once listening has started.
    @objc func listen(_ call: CAPPluginCall) {
        let want = call.getString("lang") ?? "en-US"
        let dual = call.getBool("dual") ?? true
        // pauseMs <= 0: the person stops it with a tap (QK, 2026-11-30: a pause mid-list switched the mic off). Still
        // closes after 3 minutes of silence so it can't stay on by mistake.
        let pm = call.getDouble("pauseMs") ?? 1500
        manual = pm <= 0
        pause = manual ? 180 : max(0.8, min(8, pm / 1000))
        interim = call.getBool("interim") ?? true
        SFSpeechRecognizer.requestAuthorization { status in
            guard status == .authorized else { call.reject("not-allowed"); return }
            let go: (Bool) -> Void = { ok in
                guard ok else { call.reject("not-allowed"); return }
                DispatchQueue.main.async { self.start(call, want: want, dual: dual) }
            }
            if #available(iOS 17.0, *) { AVAudioApplication.requestRecordPermission(completionHandler: go) }
            else { AVAudioSession.sharedInstance().requestRecordPermission(go) }
        }
    }

    private func make(_ id: String) -> SFSpeechRecognizer? {
        if let r = SFSpeechRecognizer(locale: Locale(identifier: id)), r.isAvailable { return r }
        return nil
    }
    // The languages to listen in. Urdu, Punjabi, Hindi and Indian English → Hindi + English (India), the asked-for one
    // first (its words show while speaking). Anything else → that language alone (or the nearest one).
    private func recognizers(for want: String, dual: Bool) -> [SFSpeechRecognizer] {
        let south = ["ur-PK", "pa-IN", "hi-IN", "hi-IN-translit", "en-IN", "en-PK"]
        if south.contains(want) {
            let first = want.hasPrefix("en") ? "en-IN" : "hi-IN", second = first == "en-IN" ? "hi-IN" : "en-IN"
            return ([first] + (dual ? [second] : [])).compactMap { make($0) }
        }
        for id in [want, "en-IN", "en-US"] { if let r = make(id) { return [r] } }
        return SFSpeechRecognizer().map { [$0] } ?? []
    }

    private func start(_ call: CAPPluginCall, want: String, dual: Bool) {
        finish(error: nil, silent: true)
        let recs = recognizers(for: want, dual: dual)
        guard !recs.isEmpty else { call.reject("language-not-supported"); return }
        lanes = recs.map { Lane($0) }; ending = false
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playAndRecord, mode: .measurement, options: [.duckOthers, .defaultToSpeaker, .allowBluetoothHFP])
            try session.setActive(true, options: .notifyOthersOnDeactivation)
            let input = engine.inputNode
            input.removeTap(onBus: 0)
            // One microphone feeds every lane's current recognition, so a lane can restart without stopping the mic.
            input.installTap(onBus: 0, bufferSize: 1024, format: input.outputFormat(forBus: 0)) { [weak self] buf, _ in
                self?.lanes.forEach { $0.request?.append(buf) }
            }
            engine.prepare()
            try engine.start()
            running = true
            lanes.forEach { newTask($0) }
            armSilence(manual ? 180 : 10) // nothing said at all: stop after 10 s (3 min when stopped by tap)
            call.resolve(["lang": recs[0].locale.identifier, "langs": recs.map { $0.locale.identifier }])
        } catch {
            finish(error: error.localizedDescription, silent: true)
            call.reject("audio-capture")
        }
    }

    /// iOS dropped the earlier words: the new guess is shorter and its first word isn't the old first word.
    static func startedOver(_ prev: String, _ now: String) -> Bool {
        let p = prev.lowercased().split(separator: " "), n = now.lowercased().split(separator: " ")
        guard p.count >= 2, !n.isEmpty, n.count < p.count else { return false }
        guard n[0] != p[0] else { return false }
        // The same words heard again and rewritten ("pie pie" → "pai"; QK's phone, 2026-12-06: "pai pai, pai, pai") are
        // a correction, not a new sentence: keeping both wrote the food twice. Most new words already in the old = revision.
        let old = Set(p), same = n.filter { old.contains($0) }.count
        return same * 2 < n.count
    }

    private func newTask(_ lane: Lane) {
        lane.taskWords = ""
        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = interim
        if lane.rec.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = false } // allow the server when it's better
        req.contextualStrings = lane.rec.locale.identifier.hasPrefix("hi") ? Self.hintsHindi + Self.hintsLatin : Self.hintsLatin
        if #available(iOS 16.0, *) { req.addsPunctuation = false }
        lane.request = req
        lane.task = lane.rec.recognitionTask(with: req) { [weak self] result, error in
            DispatchQueue.main.async { self?.handle(lane, result, error, from: req) }
        }
    }

    private func handle(_ lane: Lane, _ result: SFSpeechRecognitionResult?, _ error: Error?, from req: SFSpeechAudioBufferRecognitionRequest) {
        guard running, req === lane.request else { return } // an older recognition finishing late
        if let r = result {
            let words = r.bestTranscription.formattedString
            // Newer iOS starts the text over after a pause without saying the first part was final (QK's phone,
            // 2026-11-30: "it understands two sentences and then it disappears"). When the new text no longer starts
            // like the old one and is shorter, the old words were a finished sentence: keep them.
            if Self.startedOver(lane.taskWords, words) {
                if !lane.committed.lowercased().hasSuffix(lane.taskWords.lowercased()) {
                    lane.committed = [lane.committed, lane.taskWords].filter { !$0.isEmpty }.joined(separator: " ")
                }
            }
            lane.taskWords = words
            lane.latest = [lane.committed, words].filter { !$0.isEmpty }.joined(separator: " ")
            if r.isFinal {
                for s in r.bestTranscription.segments where s.confidence > 0 { lane.confSum += s.confidence; lane.confN += 1 }
                if ending { lane.done = true; lane.request = nil; lane.task = nil; if lanes.allSatisfy({ $0.done }) { sendFinal(); finish(error: nil) }; return }
                // iOS ended it early: keep the words and carry on listening in this language.
                lane.committed = lane.latest
                newTask(lane)
                return
            }
            if lane === lanes.first { notifyListeners("partial", data: ["text": lane.latest]) }
            armSilence(pause) // quiet for `pause` seconds from the last word (in any language) = done
            return
        }
        if let e = error { NSLog("[voice-native] %@ error: %@", lane.rec.locale.identifier, (e as NSError).localizedDescription) }
        if error != nil {
            if ending { lane.done = true; if lanes.allSatisfy({ $0.done }) { sendFinal(); finish(error: nil) }; return }
            if !lane.latest.isEmpty { lane.committed = lane.latest; newTask(lane); return } // a hiccup mid-speech: carry on
            // This lane can't listen (e.g. language unavailable): drop it, keep the others.
            lane.done = true; lane.request = nil; lane.task = nil
            if lanes.allSatisfy({ $0.done && $0.latest.isEmpty }) { finish(error: (error! as NSError).localizedDescription) }
        }
    }

    private func armSilence(_ seconds: Double) {
        silence?.invalidate()
        silence = Timer.scheduledTimer(withTimeInterval: seconds, repeats: false) { [weak self] _ in self?.wrapUp() }
    }

    // Done listening: ask every lane for its last words, and finish even if iOS never answers.
    private func wrapUp() {
        guard running, !ending else { return }
        ending = true
        for l in lanes { if l.request == nil { l.done = true } else { l.request?.endAudio() } }
        if lanes.allSatisfy({ $0.done }) { sendFinal(); finish(error: nil); return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
            guard let self = self, self.running, self.ending else { return }
            self.sendFinal(); self.finish(error: nil)
        }
    }

    // The winner: the lane iOS was most confident about (ties → the first, the language asked for). Text in both.
    private func sendFinal() {
        for l in lanes { NSLog("[voice-native] %@ score %.2f: %@", l.rec.locale.identifier, l.score, l.latest) }
        let heard = lanes.filter { !$0.latest.isEmpty }
        guard let best = heard.max(by: { a, b in a.score == b.score ? lanes.firstIndex { $0 === a }! > lanes.firstIndex { $0 === b }! : a.score < b.score }) else { return }
        let alts = [best.latest] + heard.filter { $0 !== best }.map { $0.latest }
        notifyListeners("final", data: ["text": best.latest, "alts": alts, "lang": best.rec.locale.identifier])
    }

    private func finish(error: String?, silent: Bool = false) {
        silence?.invalidate(); silence = nil
        if engine.isRunning { engine.stop() }
        engine.inputNode.removeTap(onBus: 0)
        let had = running
        running = false; ending = false
        for l in lanes { l.request?.endAudio(); l.task?.cancel(); l.request = nil; l.task = nil }
        lanes = []
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        if silent || !had { return }
        if let e = error { notifyListeners("error", data: ["code": e]) }
        notifyListeners("end", data: [:])
    }
}
