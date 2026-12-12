// Shred by QK · Apple 3D body pose on a recorded or uploaded clip (Capacitor plugin "Body3D").
// Research: RESEARCH-3D-BIOMECH-2026-12-10 "Tier A". Not live: a clip is read frame by frame after it is recorded.
//  - Uploaded clip: JS copies the picked file over in pieces (beginFile / appendFile), then analyse({ id }).
//  - Recorded here: record() films with the LiDAR camera when the phone has one (video + depth, kept in step), and
//    reads the gravity sensor while filming (camera tilt). Then analyse({ id }) uses the depth for each frame.
// Apple Vision's VNDetectHumanBodyPose3DRequest needs iOS 17; on older iOS isAvailable() says so and nothing runs.
// Nothing leaves the phone. Temporary files are deleted after analysis (or discard()).
// JS: Body3D.isAvailable() → { available, lidar, reason }
//     Body3D.beginFile({ ext }) → { id };  Body3D.appendFile({ id, data: base64 }) → { bytes }
//     Body3D.record({ maxSeconds }) → { id, depth, lidar, seconds, tiltDeg, rollDeg } | rejects "cancelled"
//     Body3D.analyse({ id, maxFrames }) → { engine, frames: [{ t, c, j: { joint: [x,y,z] metres, camera-relative } }],
//        fps, depthFrames, lidar, fromCamera, heightMeasured, bodyHeight, gravity?: [x,y,z] (phone frame, g), tiltDeg?, rollDeg? }
//     analyse({ id, keep: true }) keeps the file afterwards (for the optional server analysis);
//     Body3D.readFile({ id, offset, length }) → { data: base64, size } reads it back; discard({ id }) deletes it.
//     Body3D.addListener('progress', { done, of })
import Capacitor
import AVFoundation
import Vision
import CoreMotion
import UIKit

@objc(Body3DPlugin)
public class Body3DPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "Body3DPlugin"
    public let jsName = "Body3D"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "beginFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "appendFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "record", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "analyse", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "discard", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readFile", returnType: CAPPluginReturnPromise),
    ]

    struct DepthFrame { let t: Double; let depth: AVDepthData }
    final class Clip {
        let url: URL
        var handle: FileHandle?
        var bytes = 0
        var depth: [DepthFrame] = []
        var gravity: SIMD3<Double>?
        var lidar = false
        var fromCamera = false
        init(url: URL) { self.url = url }
        /// The depth frame closest in time (within 1/40 s), when the clip was recorded here with depth.
        func nearestDepth(_ t: Double) -> AVDepthData? {
            guard !depth.isEmpty else { return nil }
            var lo = 0, hi = depth.count - 1
            while lo < hi { let m = (lo + hi) / 2; if depth[m].t < t { lo = m + 1 } else { hi = m } }
            var best = lo
            if lo > 0 && abs(depth[lo - 1].t - t) < abs(depth[lo].t - t) { best = lo - 1 }
            return abs(depth[best].t - t) <= 1.0 / 40.0 ? depth[best].depth : nil
        }
    }

    private var clips: [String: Clip] = [:]
    private let lock = NSLock()
    private let work = DispatchQueue(label: "shred.body3d.work", qos: .userInitiated)
    private func clip(_ id: String) -> Clip? { lock.lock(); defer { lock.unlock() }; return clips[id] }
    private func store(_ id: String, _ c: Clip) { lock.lock(); clips[id] = c; lock.unlock() }
    private func remove(_ id: String) {
        lock.lock(); let c = clips.removeValue(forKey: id); lock.unlock()
        if let c = c { try? c.handle?.close(); try? FileManager.default.removeItem(at: c.url) }
    }
    private static func tempURL(_ id: String, _ ext: String) -> URL {
        FileManager.default.temporaryDirectory.appendingPathComponent("body3d-\(id).\(ext)")
    }

    // MARK: Availability
    @objc func isAvailable(_ call: CAPPluginCall) {
        var ok = false
        if #available(iOS 17.0, *) { ok = true }
        call.resolve(["available": ok, "lidar": Body3DPlugin.hasLiDAR(), "reason": ok ? "" : "needs-ios-17"])
    }
    static func hasLiDAR() -> Bool {
        if #available(iOS 15.4, *) { return AVCaptureDevice.default(.builtInLiDARDepthCamera, for: .video, position: .back) != nil }
        return false
    }

    // MARK: Uploaded clip, copied over in pieces
    @objc func beginFile(_ call: CAPPluginCall) {
        let raw = (call.getString("ext") ?? "mov").lowercased().filter { $0.isLetter || $0.isNumber }
        let ext = raw.isEmpty ? "mov" : String(raw.prefix(5))
        let id = UUID().uuidString, url = Body3DPlugin.tempURL(id, ext)
        FileManager.default.createFile(atPath: url.path, contents: nil)
        guard let h = try? FileHandle(forWritingTo: url) else { call.reject("file"); return }
        let c = Clip(url: url); c.handle = h; store(id, c)
        call.resolve(["id": id])
    }
    @objc func appendFile(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let c = clip(id), let h = c.handle,
              let b64 = call.getString("data"), let d = Data(base64Encoded: b64) else { call.reject("bad-chunk"); return }
        do { try h.write(contentsOf: d); c.bytes += d.count; call.resolve(["bytes": c.bytes]) } catch { call.reject("write") }
    }
    /// A piece of a kept clip, for the optional server analysis (the person switched it on and agreed).
    @objc func readFile(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let c = clip(id) else { call.reject("no-clip"); return }
        let offset = max(0, call.getInt("offset") ?? 0), length = max(1, min(8 * 1024 * 1024, call.getInt("length") ?? 3 * 1024 * 1024))
        work.async {
            guard let h = try? FileHandle(forReadingFrom: c.url) else { call.reject("read"); return }
            defer { try? h.close() }
            let size = (try? FileManager.default.attributesOfItem(atPath: c.url.path)[.size] as? NSNumber)?.intValue ?? 0
            do {
                try h.seek(toOffset: UInt64(min(offset, size)))
                let d = try h.read(upToCount: length) ?? Data()
                call.resolve(["data": d.base64EncodedString(), "size": size])
            } catch { call.reject("read") }
        }
    }
    @objc func discard(_ call: CAPPluginCall) {
        if let id = call.getString("id") { remove(id) }
        call.resolve()
    }

    // MARK: Record in the app (LiDAR depth + gravity)
    @objc func record(_ call: CAPPluginCall) {
        guard #available(iOS 17.0, *) else { call.reject("needs-ios-17"); return }
        let maxSeconds = min(20.0, max(3.0, call.getDouble("maxSeconds") ?? 10.0))
        AVCaptureDevice.requestAccess(for: .video) { granted in
            guard granted else { call.reject("camera-denied"); return }
            DispatchQueue.main.async {
                guard let vc = self.bridge?.viewController else { call.reject("no-view"); return }
                let id = UUID().uuidString, url = Body3DPlugin.tempURL(id, "mov")
                let rec = Body3DRecorderController(url: url, maxSeconds: maxSeconds)
                rec.modalPresentationStyle = .fullScreen
                rec.onFinish = { [weak self] outcome in
                    switch outcome {
                    case .cancelled: try? FileManager.default.removeItem(at: url); call.reject("cancelled")
                    case .failed(let msg): try? FileManager.default.removeItem(at: url); call.reject(msg)
                    case .done(let depth, let gravity, let lidar, let seconds):
                        let c = Clip(url: url); c.depth = depth; c.gravity = gravity; c.lidar = lidar; c.fromCamera = true
                        self?.store(id, c)
                        var res: [String: Any] = ["id": id, "depth": !depth.isEmpty, "lidar": lidar, "seconds": seconds]
                        if let g = gravity { let tr = Body3DPlugin.tilt(g); res["tiltDeg"] = tr.0; res["rollDeg"] = tr.1 }
                        call.resolve(res)
                    }
                }
                vc.present(rec, animated: true)
            }
        }
    }
    /// Camera tilt from gravity (phone frame, portrait): pitch of the back camera above level, and roll.
    static func tilt(_ g: SIMD3<Double>) -> (Double, Double) {
        let n = max(1e-9, sqrt(g.x * g.x + g.y * g.y + g.z * g.z))
        let pitch = asin(max(-1, min(1, g.z / n))) * 180 / .pi
        let roll = atan2(g.x, -g.y) * 180 / .pi
        return ((pitch * 10).rounded() / 10, (roll * 10).rounded() / 10)
    }

    // MARK: Analyse
    @objc func analyse(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let c = clip(id) else { call.reject("no-clip"); return }
        try? c.handle?.close(); c.handle = nil
        let maxFrames = max(30, min(1500, call.getInt("maxFrames") ?? 600))
        let keep = call.getBool("keep") ?? false
        work.async {
            if #available(iOS 17.0, *) {
                do { call.resolve(try self.run(c, maxFrames: maxFrames)) } catch { call.reject(error.localizedDescription) }
            } else {
                call.reject("needs-ios-17")
            }
            if !keep { self.remove(id) }
        }
    }

    @available(iOS 17.0, *)
    static func jointMap() -> [(VNHumanBodyPose3DObservation.JointName, String)] {
        [(.root, "root"), (.spine, "spine"), (.centerShoulder, "centerShoulder"), (.centerHead, "centerHead"), (.topHead, "topHead"),
         (.leftShoulder, "leftShoulder"), (.leftElbow, "leftElbow"), (.leftWrist, "leftWrist"),
         (.rightShoulder, "rightShoulder"), (.rightElbow, "rightElbow"), (.rightWrist, "rightWrist"),
         (.leftHip, "leftHip"), (.leftKnee, "leftKnee"), (.leftAnkle, "leftAnkle"),
         (.rightHip, "rightHip"), (.rightKnee, "rightKnee"), (.rightAnkle, "rightAnkle")]
    }

    private static func fail(_ m: String) -> NSError { NSError(domain: "Body3D", code: 1, userInfo: [NSLocalizedDescriptionKey: m]) }

    /// Image orientation from the track's transform (phones store portrait video as landscape + a 90° turn).
    static func orientation(_ t: CGAffineTransform) -> CGImagePropertyOrientation {
        if t.a == 0 && t.b == 1 && t.c == -1 && t.d == 0 { return .right }
        if t.a == 0 && t.b == -1 && t.c == 1 && t.d == 0 { return .left }
        if t.a == -1 && t.d == -1 { return .down }
        return .up
    }

    @available(iOS 17.0, *)
    private func run(_ c: Clip, maxFrames: Int) throws -> [String: Any] {
        let asset = AVURLAsset(url: c.url)
        guard let track = asset.tracks(withMediaType: .video).first else { throw Body3DPlugin.fail("This video can't be read here. Try MP4 or MOV.") }
        let orient = Body3DPlugin.orientation(track.preferredTransform)
        let fps = track.nominalFrameRate > 0 ? Double(track.nominalFrameRate) : 30
        let dur = CMTimeGetSeconds(asset.duration)
        let total = max(1, Int((dur.isFinite ? dur : 10) * fps))
        let every = max(1, Int(ceil(Double(total) / Double(maxFrames))))
        let reader = try AVAssetReader(asset: asset)
        let out = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
        out.alwaysCopiesSampleData = false
        guard reader.canAdd(out) else { throw Body3DPlugin.fail("This video can't be read here.") }
        reader.add(out)
        guard reader.startReading() else { throw Body3DPlugin.fail("This video can't be read here.") }

        let joints = Body3DPlugin.jointMap()
        var frames: [[String: Any]] = []
        var k = 0, depthUsed = 0, heightMeasured = false, heights: [Double] = []
        var t0: Double? = nil
        let of = (total + every - 1) / every
        while let sb = out.copyNextSampleBuffer() {
            defer { k += 1 }
            if k % every != 0 { continue }
            autoreleasepool {
                guard let pb = CMSampleBufferGetImageBuffer(sb) else { return }
                let t = CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sb))
                if t0 == nil { t0 = t }
                let rel = t - (t0 ?? t)
                let req = VNDetectHumanBodyPose3DRequest()
                let depth = c.nearestDepth(rel)
                let handler = depth != nil
                    ? VNImageRequestHandler(cvPixelBuffer: pb, depthData: depth!, orientation: orient, options: [:])
                    : VNImageRequestHandler(cvPixelBuffer: pb, orientation: orient, options: [:])
                do { try handler.perform([req]) } catch { return }
                guard let obs = req.results?.first else { return }
                var j: [String: [Double]] = [:]
                for (name, key) in joints {
                    if let m = try? obs.cameraRelativePosition(name) {
                        let p = m.columns.3
                        j[key] = [Double(p.x), Double(p.y), Double(p.z)]
                    }
                }
                if j.isEmpty { return }
                if depth != nil { depthUsed += 1 }
                if obs.heightEstimation == .measured { heightMeasured = true }
                heights.append(Double(obs.bodyHeight))
                frames.append(["t": rel, "c": Double(obs.confidence), "j": j])
            }
            let done = k / every + 1
            if done % 10 == 0 { notifyListeners("progress", data: ["done": done, "of": of]) }
        }
        if reader.status == .failed { throw Body3DPlugin.fail("The video stopped part way through reading.") }
        heights.sort()
        var res: [String: Any] = [
            "engine": "apple-vision-3d", "frames": frames, "fps": fps / Double(every), "every": every,
            "depthFrames": depthUsed, "lidar": c.lidar, "fromCamera": c.fromCamera, "heightMeasured": heightMeasured,
            "bodyHeight": heights.isEmpty ? 0 : heights[heights.count / 2],
        ]
        if let g = c.gravity {
            res["gravity"] = [g.x, g.y, g.z]
            let tr = Body3DPlugin.tilt(g); res["tiltDeg"] = tr.0; res["rollDeg"] = tr.1
        }
        return res
    }
}

// MARK: - The recorder: back camera (LiDAR depth when present), gravity sensor, a big record button.
final class Body3DRecorderController: UIViewController, AVCaptureDataOutputSynchronizerDelegate, AVCaptureVideoDataOutputSampleBufferDelegate {
    enum Outcome { case done([Body3DPlugin.DepthFrame], SIMD3<Double>?, Bool, Double); case cancelled; case failed(String) }
    var onFinish: ((Outcome) -> Void)?

    private let url: URL, maxSeconds: Double
    private let session = AVCaptureSession()
    private let videoOut = AVCaptureVideoDataOutput()
    private let depthOut = AVCaptureDepthDataOutput()
    private var sync: AVCaptureDataOutputSynchronizer?
    private let q = DispatchQueue(label: "shred.body3d.rec")
    private let motion = CMMotionManager()
    private var writer: AVAssetWriter?
    private var input: AVAssetWriterInput?
    private var firstPTS: CMTime?
    private var recording = false, stopping = false, finished = false
    private var lidar = false
    private var depth: [Body3DPlugin.DepthFrame] = []
    private var gravitySum = SIMD3<Double>(0, 0, 0), gravityN = 0
    private var lastRel = 0.0
    private var preview: AVCaptureVideoPreviewLayer?
    private let button = UIButton(type: .custom), cancel = UIButton(type: .system), label = UILabel()

    init(url: URL, maxSeconds: Double) { self.url = url; self.maxSeconds = maxSeconds; super.init(nibName: nil, bundle: nil) }
    required init?(coder: NSCoder) { fatalError("not used") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let pl = AVCaptureVideoPreviewLayer(session: session); pl.videoGravity = .resizeAspect
        view.layer.addSublayer(pl); preview = pl
        button.backgroundColor = .systemRed; button.layer.cornerRadius = 36; button.layer.borderWidth = 5; button.layer.borderColor = UIColor.white.cgColor
        button.accessibilityLabel = "Start recording"
        button.addTarget(self, action: #selector(tapRecord), for: .touchUpInside)
        cancel.setTitle("Cancel", for: .normal); cancel.setTitleColor(.white, for: .normal); cancel.titleLabel?.font = .systemFont(ofSize: 18, weight: .semibold)
        cancel.addTarget(self, action: #selector(tapCancel), for: .touchUpInside)
        label.textColor = .white; label.numberOfLines = 0; label.textAlignment = .center; label.font = .systemFont(ofSize: 15, weight: .medium)
        label.text = "Film side-on, whole body in view, phone steady at hip height, 3–5 m away. Up to \(Int(maxSeconds)) seconds."
        [button, cancel, label].forEach { view.addSubview($0) }
        q.async {
            do { try self.configure(); self.session.startRunning() }
            catch { DispatchQueue.main.async { self.finish(.failed(error.localizedDescription)) } }
        }
    }
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        preview?.frame = view.bounds
        let b = view.bounds, safe = view.safeAreaInsets
        button.frame = CGRect(x: b.midX - 36, y: b.maxY - safe.bottom - 100, width: 72, height: 72)
        cancel.frame = CGRect(x: 16, y: b.maxY - safe.bottom - 86, width: 90, height: 44)
        label.frame = CGRect(x: 20, y: safe.top + 12, width: b.width - 40, height: 64)
    }
    override var prefersStatusBarHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .portrait }

    private func configure() throws {
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        session.sessionPreset = .inputPriority
        var device: AVCaptureDevice? = nil
        if #available(iOS 15.4, *) { device = AVCaptureDevice.default(.builtInLiDARDepthCamera, for: .video, position: .back) }
        lidar = device != nil
        if device == nil { device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) }
        guard let dev = device else { throw NSError(domain: "Body3D", code: 2, userInfo: [NSLocalizedDescriptionKey: "No back camera"]) }
        let inp = try AVCaptureDeviceInput(device: dev)
        guard session.canAddInput(inp) else { throw NSError(domain: "Body3D", code: 3, userInfo: [NSLocalizedDescriptionKey: "Can't use the camera"]) }
        session.addInput(inp)
        videoOut.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
        videoOut.alwaysDiscardsLateVideoFrames = false
        guard session.canAddOutput(videoOut) else { throw NSError(domain: "Body3D", code: 4, userInfo: [NSLocalizedDescriptionKey: "Can't read camera frames"]) }
        session.addOutput(videoOut)
        if lidar, session.canAddOutput(depthOut) {
            session.addOutput(depthOut)
            depthOut.isFilteringEnabled = true
            depthOut.alwaysDiscardsLateDepthData = false
            try dev.lockForConfiguration()
            let width = { (f: AVCaptureDevice.Format) in CMVideoFormatDescriptionGetDimensions(f.formatDescription).width }
            let formats = dev.formats.filter { f in
                !f.supportedDepthDataFormats.isEmpty && width(f) <= 1920 && f.videoSupportedFrameRateRanges.contains { $0.maxFrameRate >= 30 }
            }
            if let f = formats.max(by: { width($0) < width($1) }) {
                dev.activeFormat = f
                let dfs = f.supportedDepthDataFormats.filter {
                    let t = CMFormatDescriptionGetMediaSubType($0.formatDescription)
                    return t == kCVPixelFormatType_DepthFloat32 || t == kCVPixelFormatType_DepthFloat16
                }
                if let df = dfs.max(by: { CMVideoFormatDescriptionGetDimensions($0.formatDescription).width < CMVideoFormatDescriptionGetDimensions($1.formatDescription).width }) {
                    dev.activeDepthDataFormat = df
                }
            }
            dev.unlockForConfiguration()
            let s = AVCaptureDataOutputSynchronizer(dataOutputs: [videoOut, depthOut])
            s.setDelegate(self, queue: q)
            sync = s
        } else {
            lidar = false
            videoOut.setSampleBufferDelegate(self, queue: q)
        }
    }

    // MARK: Frames
    func dataOutputSynchronizer(_ synchronizer: AVCaptureDataOutputSynchronizer, didOutput collection: AVCaptureSynchronizedDataCollection) {
        guard let sv = collection.synchronizedData(for: videoOut) as? AVCaptureSynchronizedSampleBufferData, !sv.sampleBufferWasDropped else { return }
        var d: AVDepthData? = nil
        if let sd = collection.synchronizedData(for: depthOut) as? AVCaptureSynchronizedDepthData, !sd.depthDataWasDropped { d = sd.depthData }
        handle(sv.sampleBuffer, depth: d)
    }
    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        handle(sampleBuffer, depth: nil)
    }
    private func handle(_ sb: CMSampleBuffer, depth d: AVDepthData?) {
        guard recording, !stopping else { return }
        let pts = CMSampleBufferGetPresentationTimeStamp(sb)
        if writer == nil {
            guard let fd = CMSampleBufferGetFormatDescription(sb) else { return }
            let dim = CMVideoFormatDescriptionGetDimensions(fd)
            do {
                let w = try AVAssetWriter(outputURL: url, fileType: .mov)
                let i = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: Int(dim.width), AVVideoHeightKey: Int(dim.height)])
                i.expectsMediaDataInRealTime = true
                i.transform = CGAffineTransform(rotationAngle: .pi / 2) // filmed in portrait
                guard w.canAdd(i) else { return }
                w.add(i)
                guard w.startWriting() else { return }
                w.startSession(atSourceTime: pts)
                writer = w; input = i; firstPTS = pts
            } catch { return }
        }
        guard let i = input, let f0 = firstPTS, i.isReadyForMoreMediaData, i.append(sb) else { return }
        let rel = CMTimeGetSeconds(CMTimeSubtract(pts, f0))
        lastRel = rel
        if let d = d {
            // Copy out of the camera's buffer pool (holding pool buffers would stall the camera), and halve the memory.
            let copy = d.depthDataType == kCVPixelFormatType_DepthFloat16 ? d.converting(toDepthDataType: kCVPixelFormatType_DepthFloat32) : d.converting(toDepthDataType: kCVPixelFormatType_DepthFloat16)
            depth.append(Body3DPlugin.DepthFrame(t: rel, depth: copy))
        }
        if rel >= maxSeconds { DispatchQueue.main.async { self.stopRecording() } }
        else { let left = Int(ceil(maxSeconds - rel)); DispatchQueue.main.async { self.label.text = "Recording… \(left) s left. Tap the button to stop." } }
    }

    // MARK: Buttons
    @objc private func tapRecord() { recording ? stopRecording() : startRecording() }
    @objc private func tapCancel() {
        q.async { self.recording = false; self.writer?.cancelWriting() }
        finish(.cancelled)
    }
    private func startRecording() {
        button.layer.cornerRadius = 12; button.accessibilityLabel = "Stop recording"
        cancel.isHidden = true
        if motion.isDeviceMotionAvailable {
            let oq = OperationQueue(); oq.underlyingQueue = q
            motion.deviceMotionUpdateInterval = 1.0 / 30.0
            motion.startDeviceMotionUpdates(to: oq) { [weak self] m, _ in
                guard let self = self, let g = m?.gravity, self.recording else { return }
                self.gravitySum += SIMD3<Double>(g.x, g.y, g.z); self.gravityN += 1
            }
        }
        q.async { self.recording = true }
    }
    private func stopRecording() {
        button.isEnabled = false
        label.text = "Saving…"
        q.async {
            guard self.recording, !self.stopping else { return }
            self.stopping = true; self.recording = false
            guard let w = self.writer, let i = self.input else { DispatchQueue.main.async { self.finish(.failed("Nothing was recorded.")) }; return }
            i.markAsFinished()
            w.finishWriting {
                let g: SIMD3<Double>? = self.gravityN > 0 ? self.gravitySum / Double(self.gravityN) : nil
                let ok = w.status == .completed
                DispatchQueue.main.async { self.finish(ok ? .done(self.depth, g, self.lidar, self.lastRel) : .failed("The video couldn't be saved.")) }
            }
        }
    }
    private func finish(_ o: Outcome) {
        guard !finished else { return }
        finished = true
        motion.stopDeviceMotionUpdates()
        q.async { if self.session.isRunning { self.session.stopRunning() } }
        dismiss(animated: true) { self.onFinish?(o) }
    }
}
