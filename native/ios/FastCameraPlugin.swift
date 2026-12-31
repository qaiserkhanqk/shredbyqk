// Slow-motion without asking (QK, 15 Dec 2026: "The app should be able to switch it slow mo. App shouldn't rely on me
// to switch it"). The web camera inside the app gives at most about 60 fps, and an uploaded slow-motion clip from Photos
// arrives slowed down, so the app used to ask which speed it was. This plugin removes both questions:
//  - record(): a full-screen camera that picks, by itself, the fastest mode the phone's camera has (240 fps on an
//    iPhone 12, 120 on older ones; at least 720p, 1080p when it can), films for a few seconds and saves a file that
//    plays at REAL speed with every frame in it. The app then reads it frame by frame like an upload.
//  - pickVideo(): chooses a video from Photos and copies the ORIGINAL file. For a slow-motion video that is the
//    high-frame-rate original at real speed, not the slowed-down edit, so no speed question is needed.
// All on the phone; nothing is uploaded. Pure choice logic is mirrored in js/fastcam.js (bestFormat) and unit tested.
// JS: FastCamera.capabilities() → { maxFps, width, height }
//     FastCamera.record({ seconds, facing: 'environment'|'user', title, liveSkeleton?, label? }) → { webPath, path, fps, width, height }
//     FastCamera.pickVideo() → { webPath, path, fps, width, height, original }
//     Each rejects "cancelled", "camera-denied" or with a short reason.
import Capacitor
import AVFoundation
import Photos
import PhotosUI
import UIKit
import UniformTypeIdentifiers

/// The fastest format (up to 240 fps) at 720p or more; on a tie, the one closest to 1080p.
func fastestFormat(_ device: AVCaptureDevice) -> (AVCaptureDevice.Format, Double)? {
    var best: (AVCaptureDevice.Format, Double, Int32)? = nil
    for f in device.formats where CMFormatDescriptionGetMediaType(f.formatDescription) == kCMMediaType_Video {
        let d = CMVideoFormatDescriptionGetDimensions(f.formatDescription)
        let w = max(d.width, d.height), h = min(d.width, d.height)
        guard h >= 720 else { continue }
        let fps = min(240, f.videoSupportedFrameRateRanges.map { $0.maxFrameRate }.max() ?? 0)
        guard fps >= 30 else { continue }
        let dist = abs(w - 1920)
        if let b = best {
            if fps > b.1 + 0.5 || (abs(fps - b.1) <= 0.5 && dist < b.2) { best = (f, fps, dist) }
        } else { best = (f, fps, dist) }
    }
    return best.map { ($0.0, $0.1) }
}

func videoInfo(_ url: URL) -> (Double, Int, Int) {
    let asset = AVURLAsset(url: url)
    guard let t = asset.tracks(withMediaType: .video).first else { return (0, 0, 0) }
    let s = t.naturalSize.applying(t.preferredTransform)
    return (Double(t.nominalFrameRate), Int(abs(s.width)), Int(abs(s.height)))
}

@objc(FastCameraPlugin)
public class FastCameraPlugin: CAPPlugin, CAPBridgedPlugin, PHPickerViewControllerDelegate {
    public let identifier = "FastCameraPlugin"
    public let jsName = "FastCamera"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "capabilities", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "record", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pickVideo", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "discard", returnType: CAPPluginReturnPromise),
    ]
    private var pickCall: CAPPluginCall?

    // Videos this plugin made or copied are read once by the app, then deleted (31 Dec 2026). Anything a closed or crashed
    // app left behind goes at the next start.
    private static func ours(_ u: URL) -> Bool { u.lastPathComponent.hasPrefix("shred-pick-") || u.lastPathComponent.hasPrefix("shred-fast-") }
    public override func load() {
        let fm = FileManager.default
        for u in (try? fm.contentsOfDirectory(at: fm.temporaryDirectory, includingPropertiesForKeys: nil)) ?? [] where Self.ours(u) { try? fm.removeItem(at: u) }
    }
    /// discard({ path }): deletes one of this plugin's own temporary videos, and nothing else.
    @objc func discard(_ call: CAPPluginCall) {
        if let p = call.getString("path") {
            let u = FileManager.default.temporaryDirectory.appendingPathComponent(URL(fileURLWithPath: p).lastPathComponent)
            if Self.ours(u) { try? FileManager.default.removeItem(at: u) }
        }
        call.resolve()
    }

    private func result(_ url: URL, fps: Double, w: Int, h: Int, extra: [String: Any] = [:]) -> [String: Any] {
        var r: [String: Any] = ["path": url.path, "fps": fps, "width": w, "height": h]
        if let p = bridge?.portablePath(fromLocalURL: url) { r["webPath"] = p.absoluteString }
        extra.forEach { r[$0.key] = $0.value }
        return r
    }

    @objc func capabilities(_ call: CAPPluginCall) {
        guard let dev = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back), let (f, fps) = fastestFormat(dev) else {
            call.resolve(["maxFps": 0, "width": 0, "height": 0]); return
        }
        let d = CMVideoFormatDescriptionGetDimensions(f.formatDescription)
        call.resolve(["maxFps": fps, "width": Int(d.width), "height": Int(d.height)])
    }

    @objc func record(_ call: CAPPluginCall) {
        let seconds = min(30, max(3, call.getDouble("seconds") ?? 10))
        let front = call.getString("facing") == "user"
        let title = call.getString("title") ?? ""
        let live = call.getBool("liveSkeleton") ?? false, label = call.getString("label") ?? ""
        let go = {
            DispatchQueue.main.async {
                let vc = FastRecordViewController()
                vc.seconds = seconds; vc.position = front ? .front : .back; vc.titleText = title
                vc.liveSkeleton = live; vc.liveLabel = label
                vc.done = { url, fps, w, h, err in
                    vc.dismiss(animated: true)
                    if let u = url { call.resolve(self.result(u, fps: fps, w: w, h: h)) } else { call.reject(err ?? "cancelled") }
                }
                vc.modalPresentationStyle = .fullScreen
                self.bridge?.viewController?.present(vc, animated: true)
            }
        }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: go()
        case .notDetermined: AVCaptureDevice.requestAccess(for: .video) { ok in ok ? go() : call.reject("camera-denied") }
        default: call.reject("camera-denied")
        }
    }

    @objc func pickVideo(_ call: CAPPluginCall) {
        pickCall = call
        DispatchQueue.main.async {
            var cfg = PHPickerConfiguration(photoLibrary: .shared())
            cfg.filter = .videos
            cfg.selectionLimit = 1
            cfg.preferredAssetRepresentationMode = .current // no transcoding: keep every frame
            let p = PHPickerViewController(configuration: cfg)
            p.delegate = self
            self.bridge?.viewController?.present(p, animated: true)
        }
    }

    public func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let call = pickCall else { return }
        pickCall = nil
        guard let r = results.first else { call.reject("cancelled"); return }
        let dest = FileManager.default.temporaryDirectory.appendingPathComponent("shred-pick-\(Int(Date().timeIntervalSince1970 * 1000)).mov")
        // 1) The original file from the photo library (slow-motion: the real-speed, high-frame-rate original).
        //    Needs read access; with "limited" access it works for the videos the person allowed.
        let viaLibrary: (@escaping (Bool) -> Void) -> Void = { next in
            guard let id = r.assetIdentifier else { next(false); return }
            let fetch = {
                guard let asset = PHAsset.fetchAssets(withLocalIdentifiers: [id], options: nil).firstObject,
                      let res = PHAssetResource.assetResources(for: asset).first(where: { $0.type == .video }) else { next(false); return }
                let opt = PHAssetResourceRequestOptions(); opt.isNetworkAccessAllowed = true
                PHAssetResourceManager.default().writeData(for: res, toFile: dest, options: opt) { err in next(err == nil) }
            }
            let st = PHPhotoLibrary.authorizationStatus(for: .readWrite)
            if st == .authorized || st == .limited { fetch() }
            else if st == .notDetermined { PHPhotoLibrary.requestAuthorization(for: .readWrite) { s in (s == .authorized || s == .limited) ? fetch() : next(false) } }
            else { next(false) }
        }
        viaLibrary { ok in
            if ok {
                let (fps, w, h) = videoInfo(dest)
                call.resolve(self.result(dest, fps: fps, w: w, h: h, extra: ["original": true])); return
            }
            // 2) Fallback: the picker's own copy (may be the slowed-down edit; the app then works the speed out itself).
            r.itemProvider.loadFileRepresentation(forTypeIdentifier: UTType.movie.identifier) { url, err in
                guard let url = url else { call.reject(err?.localizedDescription ?? "Couldn't read that video."); return }
                do {
                    try? FileManager.default.removeItem(at: dest)
                    try FileManager.default.copyItem(at: url, to: dest)
                    let (fps, w, h) = videoInfo(dest)
                    call.resolve(self.result(dest, fps: fps, w: w, h: h, extra: ["original": false]))
                } catch { call.reject("Couldn't copy that video.") }
            }
        }
    }
}

/// Full-screen camera in its fastest mode: Start → 3-2-1 → films `seconds` (or until Stop) → returns the file.
final class FastRecordViewController: UIViewController, AVCaptureFileOutputRecordingDelegate {
    var seconds: Double = 10
    var position: AVCaptureDevice.Position = .back
    var titleText = ""
    var liveSkeleton = false, liveLabel = "" // the skeleton over the preview (LiveSkeletonOverlay.swift); the recording is the same either way
    var done: ((URL?, Double, Int, Int, String?) -> Void)?

    private let session = AVCaptureSession()
    private let output = AVCaptureMovieFileOutput()
    private let queue = DispatchQueue(label: "shred.fastcam")
    private var preview: AVCaptureVideoPreviewLayer?
    private var overlayStop: (() -> Void)?, overlayView: UIView?
    private let info = UILabel(), big = UILabel(), startBtn = UIButton(type: .system), closeBtn = UIButton(type: .system)
    private var fps: Double = 0, dims = (0, 0)
    private var timer: Timer?
    private var finished = false, cancelled = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let pl = AVCaptureVideoPreviewLayer(session: session); pl.videoGravity = .resizeAspect
        view.layer.addSublayer(pl); preview = pl
        info.textColor = .white; info.numberOfLines = 0; info.textAlignment = .center; info.font = .systemFont(ofSize: 15, weight: .semibold)
        info.text = titleText.isEmpty ? "Setting up the camera…" : "\(titleText)\nSetting up the camera…"
        big.textColor = .white; big.font = .systemFont(ofSize: 96, weight: .bold); big.textAlignment = .center
        startBtn.setTitle("Start", for: .normal); startBtn.titleLabel?.font = .systemFont(ofSize: 22, weight: .bold)
        startBtn.backgroundColor = UIColor(red: 0.85, green: 0.2, blue: 0.2, alpha: 1); startBtn.tintColor = .white; startBtn.layer.cornerRadius = 36
        startBtn.isEnabled = false; startBtn.accessibilityLabel = "Start recording"
        startBtn.addTarget(self, action: #selector(tapStart), for: .touchUpInside)
        closeBtn.setTitle("Cancel", for: .normal); closeBtn.tintColor = .white; closeBtn.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        closeBtn.addTarget(self, action: #selector(tapClose), for: .touchUpInside)
        for v in [info, big, startBtn, closeBtn] as [UIView] { v.translatesAutoresizingMaskIntoConstraints = false; view.addSubview(v) }
        let g = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            info.topAnchor.constraint(equalTo: g.topAnchor, constant: 12), info.leadingAnchor.constraint(equalTo: g.leadingAnchor, constant: 16), info.trailingAnchor.constraint(equalTo: g.trailingAnchor, constant: -16),
            big.centerXAnchor.constraint(equalTo: view.centerXAnchor), big.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            startBtn.centerXAnchor.constraint(equalTo: view.centerXAnchor), startBtn.bottomAnchor.constraint(equalTo: g.bottomAnchor, constant: -24),
            startBtn.widthAnchor.constraint(equalToConstant: 160), startBtn.heightAnchor.constraint(equalToConstant: 72),
            closeBtn.leadingAnchor.constraint(equalTo: g.leadingAnchor, constant: 20), closeBtn.centerYAnchor.constraint(equalTo: startBtn.centerYAnchor),
        ])
        queue.async { self.configure() }
    }

    override func viewDidLayoutSubviews() { super.viewDidLayoutSubviews(); preview?.frame = view.bounds; placeOverlay() }
    /// Exactly over the picture inside the preview (portrait, so the camera's width and height swap).
    private func placeOverlay() {
        guard let o = overlayView, dims.0 > 0, dims.1 > 0 else { return }
        o.frame = AVMakeRect(aspectRatio: CGSize(width: dims.1, height: dims.0), insideRect: view.bounds)
    }
    @available(iOS 17.0, *)
    private func addOverlay(_ dev: AVCaptureDevice) {
        DispatchQueue.main.async {
            let o = LiveSkeletonOverlay(front: self.position == .front, label: self.liveLabel)
            self.queue.async {
                guard !self.finished, !self.output.isRecording, o.attach(to: self.session, device: dev) else { return o.stop() }
                DispatchQueue.main.async {
                    guard !self.finished else { return o.stop() }
                    self.view.insertSubview(o.view, at: 0); self.overlayView = o.view; self.overlayStop = { o.stop() }; self.placeOverlay()
                }
            }
        }
    }

    private func configure() {
        guard let dev = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: position),
              let input = try? AVCaptureDeviceInput(device: dev) else { return fail("The camera couldn't be opened.") }
        session.beginConfiguration()
        session.sessionPreset = .inputPriority
        guard session.canAddInput(input), session.canAddOutput(output) else { session.commitConfiguration(); return fail("The camera couldn't be opened.") }
        session.addInput(input); session.addOutput(output)
        if let (f, rate) = fastestFormat(dev), (try? dev.lockForConfiguration()) != nil {
            dev.activeFormat = f
            let d = CMTime(value: 1, timescale: CMTimeScale(rate.rounded()))
            dev.activeVideoMinFrameDuration = d; dev.activeVideoMaxFrameDuration = d
            dev.unlockForConfiguration()
            fps = rate
            let dd = CMVideoFormatDescriptionGetDimensions(f.formatDescription); dims = (Int(dd.width), Int(dd.height))
        }
        if let c = output.connection(with: .video) {
            if #available(iOS 17.0, *) { if c.isVideoRotationAngleSupported(90) { c.videoRotationAngle = 90 } }
            else if c.isVideoOrientationSupported { c.videoOrientation = .portrait }
            if c.isVideoStabilizationSupported { c.preferredVideoStabilizationMode = .off } // no crop, no added delay
        }
        session.commitConfiguration()
        session.startRunning()
        if liveSkeleton, #available(iOS 17.0, *) { addOverlay(dev) }
        DispatchQueue.main.async {
            let line = self.fps >= 100 ? "Slow-motion: \(Int(self.fps)) frames a second, set by the app." : "This camera films at \(Int(self.fps)) frames a second, its fastest."
            self.info.text = self.titleText.isEmpty ? line : "\(self.titleText)\n\(line)"
            self.startBtn.isEnabled = true
        }
    }

    @objc private func tapStart() {
        startBtn.isEnabled = false
        var n = 3
        big.text = "\(n)"
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { t in
            n -= 1
            if n > 0 { self.big.text = "\(n)"; return }
            t.invalidate(); self.big.text = ""
            self.beginRecording()
        }
    }

    private func beginRecording() {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("shred-fast-\(Int(Date().timeIntervalSince1970 * 1000)).mov")
        startBtn.setTitle("Stop", for: .normal); startBtn.isEnabled = true
        startBtn.removeTarget(self, action: #selector(tapStart), for: .touchUpInside)
        startBtn.addTarget(self, action: #selector(tapStop), for: .touchUpInside)
        queue.async { self.output.startRecording(to: url, recordingDelegate: self) }
        timer = Timer.scheduledTimer(withTimeInterval: seconds, repeats: false) { _ in self.tapStop() }
    }

    @objc private func tapStop() { timer?.invalidate(); queue.async { if self.output.isRecording { self.output.stopRecording() } } }

    @objc private func tapClose() {
        cancelled = true; timer?.invalidate()
        queue.async {
            if self.output.isRecording { self.output.stopRecording() } else { self.session.stopRunning(); self.finish(nil, "cancelled") }
        }
    }

    func fileOutput(_ o: AVCaptureFileOutput, didFinishRecordingTo url: URL, from c: [AVCaptureConnection], error: Error?) {
        session.stopRunning()
        if cancelled { try? FileManager.default.removeItem(at: url); return finish(nil, "cancelled") }
        let ok = error == nil || ((error as NSError?)?.userInfo[AVErrorRecordingSuccessfullyFinishedKey] as? Bool ?? false)
        if !ok { return finish(nil, "The recording couldn't be saved.") }
        let (realFps, w, h) = videoInfo(url)
        if overlayStop != nil, #available(iOS 17.0, *) { LiveSkeletonOverlay.judge(asked: fps, got: realFps) }
        finish(url, realFps > 0 ? realFps : fps, w > 0 ? w : dims.1, h > 0 ? h : dims.0, nil)
    }

    private func fail(_ msg: String) { finish(nil, msg) }
    private func finish(_ url: URL?, _ err: String?) { finish(url, fps, dims.1, dims.0, err) }
    private func finish(_ url: URL?, _ fps: Double, _ w: Int, _ h: Int, _ err: String?) {
        DispatchQueue.main.async {
            guard !self.finished else { return }
            self.finished = true
            self.overlayStop?(); self.overlayStop = nil; self.overlayView = nil
            self.done?(url, fps, w, h, err)
        }
    }
}
