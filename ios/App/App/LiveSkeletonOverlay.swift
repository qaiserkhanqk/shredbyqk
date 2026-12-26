// The live skeleton over the slow-motion camera's preview (live skeleton brief, 26 Dec 2026). Display only: it never
// touches the recording. FastRecordViewController makes one only when JS asks for it (js/live-skeleton-flags.js `native`).
//  - The camera's frames are read by one extra output in the SAME capture session. One picture is worked on at a time and
//    late ones are thrown away, so nothing queues up behind the recording.
//  - Apple Vision finds the joints on the phone. Only joint positions go to a small see-through web view, which runs the
//    same tracker and renderer as the rest of the app (js/live-skeleton-native.js). No picture is stored or sent.
//  - If the camera cannot do both (format or frame rate changed, hardware cost over 1, phone hot, last recording came out
//    slower than asked), the recording goes ahead and the skeleton stays off.
// NOT yet tried on a phone: the direction of Vision's 3D axes, the frame rate held and the delay are to be measured there.
import AVFoundation
import UIKit
import Vision
import WebKit

@available(iOS 17.0, *)
final class LiveSkeletonOverlay: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    static let slowKey = "shred.liveSkeleton.tooSlow"
    static let scheme = "shredlive"
    let view: WKWebView
    private let output = AVCaptureVideoDataOutput()
    private let queue = DispatchQueue(label: "shred.liveskeleton", qos: .userInitiated)
    private var lastT = -1.0, last3D = -1.0
    private let lock = NSLock()
    private var running = true, pageReady = false, pageBusy = false

    /// Vision's joints and the numbers the app's tracker uses for them.
    private static let flat: [(VNHumanBodyPoseObservation.JointName, Int)] = [
        (.nose, 0), (.leftEar, 7), (.rightEar, 8), (.leftShoulder, 11), (.rightShoulder, 12), (.leftElbow, 13), (.rightElbow, 14),
        (.leftWrist, 15), (.rightWrist, 16), (.leftHip, 23), (.rightHip, 24), (.leftKnee, 25), (.rightKnee, 26), (.leftAnkle, 27), (.rightAnkle, 28)]
    private static let deep: [(VNHumanBodyPose3DObservation.JointName, Int)] = [
        (.leftShoulder, 11), (.rightShoulder, 12), (.leftElbow, 13), (.rightElbow, 14), (.leftWrist, 15), (.rightWrist, 16),
        (.leftHip, 23), (.rightHip, 24), (.leftKnee, 25), (.rightKnee, 26), (.leftAnkle, 27), (.rightAnkle, 28)]

    /// The scheme and message handlers must be set before the web view exists, so a small relay stands in for `self`.
    private final class Relay: NSObject, WKURLSchemeHandler, WKScriptMessageHandler {
        weak var to: LiveSkeletonOverlay?
        func webView(_ w: WKWebView, start t: WKURLSchemeTask) { if let o = to { o.serve(t) } else { t.didFailWithError(URLError(.cancelled)) } }
        func webView(_ w: WKWebView, stop t: WKURLSchemeTask) {}
        func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { to?.heard(m.body as? String ?? "") }
    }
    private let front: Bool, label: String

    init(front: Bool, label: String) {
        self.front = front; self.label = label
        let relay = Relay(), cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        cfg.setURLSchemeHandler(relay, forURLScheme: LiveSkeletonOverlay.scheme)
        cfg.userContentController.add(relay, name: "live")
        view = WKWebView(frame: .zero, configuration: cfg)
        super.init()
        relay.to = self
        view.isOpaque = false; view.backgroundColor = .clear; view.scrollView.backgroundColor = .clear
        view.isUserInteractionEnabled = false; view.isAccessibilityElement = false; view.accessibilityElementsHidden = true
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.load(URLRequest(url: URL(string: "\(LiveSkeletonOverlay.scheme)://app/")!))
    }

    /// Adds the reader to a session that is already set up. False (and nothing changed) when this phone cannot do both.
    func attach(to session: AVCaptureSession, device: AVCaptureDevice) -> Bool {
        guard !UserDefaults.standard.bool(forKey: LiveSkeletonOverlay.slowKey), LiveSkeletonOverlay.cool() else { return false }
        let format = device.activeFormat, shortest = device.activeVideoMinFrameDuration, longest = device.activeVideoMaxFrameDuration
        output.alwaysDiscardsLateVideoFrames = true
        guard session.canAddOutput(output) else { return false }
        session.beginConfiguration(); session.addOutput(output); session.commitConfiguration()
        let same = device.activeFormat == format && device.activeVideoMinFrameDuration == shortest && device.activeVideoMaxFrameDuration == longest
        if !same || session.hardwareCost > 1 {
            session.beginConfiguration(); session.removeOutput(output); session.commitConfiguration()
            if !same, (try? device.lockForConfiguration()) != nil {
                device.activeFormat = format; device.activeVideoMinFrameDuration = shortest; device.activeVideoMaxFrameDuration = longest
                device.unlockForConfiguration()
            }
            return false
        }
        output.setSampleBufferDelegate(self, queue: queue)
        return true
    }

    /// After a recording: a file slower than asked means this phone cannot do both, so the next one films without it.
    static func judge(asked: Double, got: Double) { if asked > 0, got > 0, got < asked * 0.95 { UserDefaults.standard.set(true, forKey: slowKey) } }
    private static func cool() -> Bool { let s = ProcessInfo.processInfo.thermalState; return s == .nominal || s == .fair }

    func stop() {
        lock.lock(); running = false; lock.unlock()
        output.setSampleBufferDelegate(nil, queue: nil)
        DispatchQueue.main.async {
            self.view.stopLoading(); self.view.isHidden = true
            self.view.configuration.userContentController.removeScriptMessageHandler(forName: "live")
            self.view.removeFromSuperview()
        }
    }

    // MARK: Camera frames → joints
    func captureOutput(_ o: AVCaptureOutput, didOutput sb: CMSampleBuffer, from c: AVCaptureConnection) {
        lock.lock(); let go = running && pageReady && !pageBusy; lock.unlock()
        let t = CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sb))
        guard go, t - lastT >= 1.0 / 31.0, let pb = CMSampleBufferGetImageBuffer(sb) else { return } // about 30 a second is enough to look at
        if !LiveSkeletonOverlay.cool() { stop(); return }
        lastT = t
        // The sensor's picture lies on its side; `.right` stands it up, so width and height swap.
        let w = Double(CVPixelBufferGetHeight(pb)), h = Double(CVPixelBufferGetWidth(pb))
        let two = VNDetectHumanBodyPoseRequest(), three = VNDetectHumanBodyPose3DRequest(), want3D = t - last3D >= 0.2
        let handler = VNImageRequestHandler(cvPixelBuffer: pb, orientation: .right, options: [:])
        do { try handler.perform(want3D ? [two, three] : [two]) } catch { return }
        // Two people in the picture: no guess about whose skeleton it is.
        guard let found = two.results, found.count == 1, let body = found.first else { return send("null", t, w, h) }
        var px = [String](repeating: "null", count: 33)
        for (name, i) in LiveSkeletonOverlay.flat {
            if let p = try? body.recognizedPoint(name), p.confidence > 0 { px[i] = "{\"x\":\(Double(p.location.x) * w),\"y\":\((1 - Double(p.location.y)) * h),\"v\":\(p.confidence)}" }
        }
        var world = "null"
        if want3D, let b3 = three.results?.first {
            last3D = t
            var ws = [String](repeating: "null", count: 33)
            for (name, i) in LiveSkeletonOverlay.deep { // camera space (y up, further away = more negative z) → the app's (y down, nearer = smaller z)
                if let m = try? b3.cameraRelativePosition(name) { let p = m.columns.3; ws[i] = "{\"x\":\(p.x),\"y\":\(-p.y),\"z\":\(-p.z)}" }
            }
            world = "[" + ws.joined(separator: ",") + "]"
        }
        send("[" + px.joined(separator: ",") + "],\(world)", t, w, h)
    }

    private func send(_ body: String, _ t: Double, _ w: Double, _ h: Double) {
        lock.lock(); pageBusy = true; lock.unlock()
        let js = "window.liveFrame(\(t * 1000),\(w),\(h),\(body))"
        DispatchQueue.main.async {
            self.view.evaluateJavaScript(js) { _, _ in self.lock.lock(); self.pageBusy = false; self.lock.unlock() }
        }
    }

    // MARK: The little page
    fileprivate func heard(_ m: String) {
        if m == "ready" { lock.lock(); pageReady = true; lock.unlock() } else if m == "off" { stop() }
    }
    fileprivate func serve(_ task: WKURLSchemeTask) {
        guard let url = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
        let root = Bundle.main.bundleURL.appendingPathComponent("public").standardizedFileURL
        var data: Data?, type = "text/html"
        if url.path == "/" || url.path.isEmpty {
            let safe = label.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;")
            let turn = front ? "transform:scaleX(-1);" : "" // the front camera's preview is a mirror, so the drawing is mirrored once too
            data = """
            <!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
            <style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}canvas{position:absolute;inset:0;width:100%;height:100%;\(turn)}
            p{position:absolute;left:12px;bottom:12px;margin:0;padding:4px 10px;border-radius:12px;background:rgba(0,0,0,.6);color:#fff;font:500 12px system-ui}</style>
            <canvas id="c"></canvas><p id="l" hidden>\(safe)</p><script type="module" src="/js/live-skeleton-native.js"></script>
            """.data(using: .utf8)
        } else {
            let f = root.appendingPathComponent(url.path).standardizedFileURL // only the app's own files
            let ok = ["js": "text/javascript", "json": "application/json", "glb": "model/gltf-binary"]
            if f.path.hasPrefix(root.path + "/"), let mime = ok[f.pathExtension] { data = try? Data(contentsOf: f); type = mime }
        }
        guard let d = data, let r = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type, "Content-Length": "\(d.count)"]) else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
        task.didReceive(r); task.didReceive(d); task.didFinish()
    }
}
