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
// JS: Speech.listen({ lang, interim, pauseMs, dual, english, hints }) → events "partial" { text }, "final" { text,
//     alts: [...], lang, nbest: [...], wordAlts: [[word, other, …]] }, "end" {}, "error" { code }. Speech.stop() keeps
//     the words so far. Speech.locales() → { locales }.
//     english: true → one English lane only (en-IN, or en-US when the phone has no en-IN), no Hindi lane (QK,
//     2026-12-10: Apple's en-IN lane beats the Hindi lane for English, and "keep the lane that names more foods"
//     sometimes kept the worse one). hints: extra words to listen for (dish names), on every iOS version.
//     nbest: iOS's other guesses for the whole sentence; wordAlts: its other guesses per word. Both only feed the
//     app's "Did you mean" choices (js/voicetier.js), never what is logged.
// Speech.prepareVocab({ data }) (iOS 17+): builds a custom language model from the app's dish list (js/voicevocab.js:
//     dish names, aliases, sentences like "I had two plates of nihari", and X-SAMPA pronunciations for the hardest desi
//     words), once, cached on the phone until the list changes (its hash). English lanes then use it. Older iOS: a
//     no-op that answers { ready: false }.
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
    var nbest: [String] = []    // iOS's other guesses for this lane's words (committed + each transcription)
    var wordAlts: [[String]] = [] // per word: [heard, other guesses…]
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
        CAPPluginMethod(name: "prepareVocab", returnType: CAPPluginReturnPromise),
    ]
    private let engine = AVAudioEngine()
    private var lanes: [Lane] = []
    private var silence: Timer?
    private var pause: Double = 1.5
    private var manual = false
    private var interim = true
    private var ending = false
    private var running = false
    private var extraHints: [String] = []
    // The custom language model (iOS 17+), once prepared: its configuration and the locale it was built for.
    private static var lmConfig: AnyObject?
    private static var lmLocale: String?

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
        let english = call.getBool("english") ?? false
        extraHints = ((call.getArray("hints") ?? []).compactMap { $0 as? String }).prefix(100).map { $0 }
        SFSpeechRecognizer.requestAuthorization { status in
            guard status == .authorized else { call.reject("not-allowed"); return }
            let go: (Bool) -> Void = { ok in
                guard ok else { call.reject("not-allowed"); return }
                DispatchQueue.main.async { self.start(call, want: want, dual: dual, english: english) }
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
    private func recognizers(for want: String, dual: Bool, english: Bool = false) -> [SFSpeechRecognizer] {
        if english { for id in ["en-IN", "en-US"] { if let r = make(id) { return [r] } }; return SFSpeechRecognizer().map { [$0] } ?? [] }
        let south = ["ur-PK", "pa-IN", "hi-IN", "hi-IN-translit", "en-IN", "en-PK"]
        if south.contains(want) {
            let first = want.hasPrefix("en") ? "en-IN" : "hi-IN", second = first == "en-IN" ? "hi-IN" : "en-IN"
            return ([first] + (dual ? [second] : [])).compactMap { make($0) }
        }
        for id in [want, "en-IN", "en-US"] { if let r = make(id) { return [r] } }
        return SFSpeechRecognizer().map { [$0] } ?? []
    }

    private func start(_ call: CAPPluginCall, want: String, dual: Bool, english: Bool = false) {
        finish(error: nil, silent: true)
        let recs = recognizers(for: want, dual: dual, english: english)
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
        req.contextualStrings = lane.rec.locale.identifier.hasPrefix("hi") ? Self.hintsHindi + Self.hintsLatin : Self.hintsLatin + extraHints
        if #available(iOS 16.0, *) { req.addsPunctuation = false }
        // iOS 17+: the app's dish list as a custom language model (prepareVocab). It only works on the phone itself.
        if #available(iOS 17.0, *), let cfg = Self.lmConfig as? SFSpeechLanguageModel.Configuration,
           Self.lmLocale == lane.rec.locale.identifier, lane.rec.supportsOnDeviceRecognition {
            req.requiresOnDeviceRecognition = true
            req.customizedLanguageModel = cfg
        }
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
            let before = lane.committed
            lane.nbest = r.transcriptions.prefix(5).map { t in [before, t.formattedString].filter { !$0.isEmpty }.joined(separator: " ") }
            lane.wordAlts = r.bestTranscription.segments.filter { !$0.alternativeSubstrings.isEmpty }.map { [$0.substring] + $0.alternativeSubstrings.prefix(3) }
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
        let nbest = best.nbest.filter { $0 != best.latest }
        notifyListeners("final", data: ["text": best.latest, "alts": alts, "lang": best.rec.locale.identifier, "nbest": nbest, "wordAlts": best.wordAlts])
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

    // ---------- custom vocabulary (iOS 17+) ----------
    private struct Vocab: Decodable {
        struct Phrase: Decodable { let text: String; let count: Int }
        struct Term: Decodable { let text: String; let phonemes: [String] }
        let hash: String
        let locale: String
        let phrases: [Phrase]
        let terms: [Term]
    }

    /// { data: JSON string from js/voicevocab.js } → { ready, cached, locale } once the model can be used.
    @objc func prepareVocab(_ call: CAPPluginCall) {
        guard #available(iOS 17.0, *) else { call.resolve(["ready": false, "reason": "needs-ios-17"]); return }
        guard let json = call.getString("data")?.data(using: .utf8), let v = try? JSONDecoder().decode(Vocab.self, from: json) else {
            call.reject("bad-data"); return
        }
        Task {
            let r = await Self.prepare(v)
            call.resolve(r)
        }
    }

    @available(iOS 17.0, *)
    private static func prepare(_ v: Vocab) async -> [String: Any] {
        // The model is built for the English lane the phone will really use.
        let id = [v.locale, "en-IN", "en-US"].first { SFSpeechRecognizer(locale: Locale(identifier: $0))?.supportsOnDeviceRecognition == true }
        guard let localeId = id else { return ["ready": false, "reason": "no-on-device-english"] }
        let fm = FileManager.default
        guard let base = try? fm.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true) else {
            return ["ready": false, "reason": "no-folder"]
        }
        let dir = base.appendingPathComponent("SpeechVocab", isDirectory: true)
        try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
        let asset = dir.appendingPathComponent("food.bin"), lm = dir.appendingPathComponent("food-lm"), vocab = dir.appendingPathComponent("food-vocab")
        let config = SFSpeechLanguageModel.Configuration(languageModel: lm, vocabulary: vocab)
        let stamp = "\(v.hash)|\(localeId)", key = "shred.speechVocab"
        // Same dish list as last time and the files are there: use them as they are.
        if UserDefaults.standard.string(forKey: key) == stamp, fm.fileExists(atPath: lm.path) {
            lmConfig = config; lmLocale = localeId
            return ["ready": true, "cached": true, "locale": localeId]
        }
        let locale = Locale(identifier: localeId)
        // Only pronunciations written with phonemes this locale knows (an unknown one fails the whole export).
        let known = Set(SFCustomLanguageModelData.supportedPhonemes(locale: locale))
        func build(withTerms: Bool) -> SFCustomLanguageModelData {
            let data = SFCustomLanguageModelData(locale: locale, identifier: "app.shred.food", version: v.hash)
            for p in v.phrases where !p.text.isEmpty { data.insert(phraseCount: SFCustomLanguageModelData.PhraseCount(phrase: p.text, count: max(1, p.count))) }
            if withTerms {
                for t in v.terms {
                    let ok = t.phonemes.filter { pr in pr.split(separator: " ").allSatisfy { known.contains(String($0)) } }
                    if !ok.isEmpty { data.insert(term: SFCustomLanguageModelData.CustomPronunciation(grapheme: t.text, phonemes: ok)) }
                }
            }
            return data
        }
        do {
            do { try await build(withTerms: true).export(to: asset) }
            catch { NSLog("[voice-native] vocab with pronunciations failed (%@); without them", error.localizedDescription); try await build(withTerms: false).export(to: asset) }
            try await SFSpeechLanguageModel.prepareCustomLanguageModel(for: asset, clientIdentifier: "app.shred.food", configuration: config)
            UserDefaults.standard.set(stamp, forKey: key)
            lmConfig = config; lmLocale = localeId
            NSLog("[voice-native] custom vocabulary ready for %@ (%d phrases)", localeId, v.phrases.count)
            return ["ready": true, "cached": false, "locale": localeId]
        } catch {
            NSLog("[voice-native] custom vocabulary failed: %@", error.localizedDescription)
            return ["ready": false, "reason": error.localizedDescription]
        }
    }
}
