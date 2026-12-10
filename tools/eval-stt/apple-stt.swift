// Apple speech recognition on a Mac, as an approximation of the iPhone (same Speech framework).
//   swift tools/eval-stt/apple-stt.swift <locale> <file.wav> [<file.wav> ...]   → one JSON line per file
//   ... <locale> --mode app|ondevice <files>   app (default) = as the iPhone app: server allowed + the app's contextual hints
//   swift tools/eval-stt/apple-stt.swift --locales                              → supported locales
// The app listens in hi-IN and en-IN because iOS has no Urdu recogniser (ios/App/App/SpeechPlugin.swift).
// Uses on-device recognition when the locale supports it (requiresOnDeviceRecognition), else the default.
import Foundation
import Speech

let args = Array(CommandLine.arguments.dropFirst())
if args.first == "--locales" {
    print(SFSpeechRecognizer.supportedLocales().map { $0.identifier }.sorted().joined(separator: " "))
    exit(0)
}
var files = Array(args.dropFirst()); var mode = "app"
if files.first == "--mode" { mode = files[1]; files = Array(files.dropFirst(2)) }
// Copied from ios/App/App/SpeechPlugin.swift (hintsLatin, hintsHindi).
let hintsLatin: [String] = ["yaar", "yar", "Muhammad", "QK", "bhai", "nahi", "kiya", "kya", "khaya", "khayi", "piya", "maine", "aaj", "kal", "abhi", "theek", "acha", "shukriya", "inshallah", "mashallah", "roti", "paratha", "parathe", "chai", "daal", "karahi", "qeema", "keema", "biryani", "pulao", "nihari", "haleem", "kebab", "tikka", "lassi", "anda", "omelette", "sabzi", "chawal", "squat", "deadlift", "bench press", "workout", "reps", "sets", "athlete", "I'm an athlete", "speed", "increase my speed", "sprint", "agility", "stamina", "endurance", "strength", "power", "explosive", "conditioning", "mobility", "flexibility", "cardio", "running", "football", "cricket", "boxing", "MMA", "fat loss", "lose weight", "gain weight", "muscle", "bulk", "cut", "protein", "calories", "macros", "carbs", "injury", "knee", "shoulder", "back pain", "recovery", "sleep", "steps", "diet plan"]
let hintsHindi: [String] = ["यार", "मुहम्मद", "नहीं", "किया", "खाया", "पिया", "मैंने", "आज", "अभी", "रोटी", "पराठा", "चाय", "दाल", "कड़ाही", "कीमा", "बिरयानी", "वर्कआउट", "एथलीट", "स्पीड", "स्टैमिना", "डाइट", "प्रोटीन", "कैलोरी", "जिम"]
guard args.count >= 2 else { print("usage: apple-stt.swift <locale> <files...>"); exit(1) }
let sem = DispatchSemaphore(value: 0)
var status = SFSpeechRecognizerAuthorizationStatus.notDetermined
SFSpeechRecognizer.requestAuthorization { s in status = s; sem.signal() }
sem.wait()
guard status == .authorized else { print("{\"error\":\"not-authorized \(status.rawValue)\"}"); exit(2) }
guard let rec = SFSpeechRecognizer(locale: Locale(identifier: args[0])), rec.isAvailable else { print("{\"error\":\"locale unavailable\"}"); exit(3) }
let onDevice = mode == "ondevice" && rec.supportsOnDeviceRecognition
for f in files {
    let req = SFSpeechURLRecognitionRequest(url: URL(fileURLWithPath: f))
    req.requiresOnDeviceRecognition = onDevice
    req.shouldReportPartialResults = false
    req.addsPunctuation = false
    if mode == "app" { req.contextualStrings = args[0].hasPrefix("hi") ? hintsHindi + hintsLatin : hintsLatin }
    let t0 = Date(); var text = ""; var err = ""
    let done = DispatchSemaphore(value: 0)
    rec.recognitionTask(with: req) { r, e in
        if let r = r, r.isFinal { text = r.bestTranscription.formattedString; done.signal() }
        else if let e = e { err = e.localizedDescription; done.signal() }
    }
    while done.wait(timeout: .now() + 0.05) == .timedOut { RunLoop.current.run(until: Date() + 0.05) }
    let o: [String: Any] = ["file": (f as NSString).lastPathComponent, "locale": args[0], "mode": mode, "onDevice": onDevice, "text": text, "error": err, "ms": Int(Date().timeIntervalSince(t0) * 1000)]
    print(String(data: try! JSONSerialization.data(withJSONObject: o), encoding: .utf8)!)
}
