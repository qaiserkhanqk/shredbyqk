// Shred by QK · 3D Lab with two iPhones (Capacitor plugin "TwoPhone").
// The main phone shows a QR code; the second phone (also running Shred) scans it, and the two connect directly with
// Apple's Multipeer Connectivity (Wi-Fi and Bluetooth between the phones; no internet, no server, encrypted).
// Each phone shows its camera, labelled with where it stands (Side / Back / Front), with a tick when the whole body
// is in view. The main phone shows "Ready" once the athlete has stood still for 2 seconds (the calibration pose).
// One record button on the main phone starts and stops both. The start is clock-synced: the phones measure the
// difference between their clocks (round-trip pings, best of many) and both start at the same instant, so no clap is
// needed. Each phone also records its tilt (gravity sensor) for the Lab's calibration. When recording stops the
// second phone sends its video straight to the main phone, then deletes it. Video never leaves the two phones.
//
// JS: TwoPhone.isAvailable() → { available }
//     TwoPhone.host({ myPos: 'side', helperPos: 'back' | 'front', maxSeconds }) → {
//        main: { id, tiltDeg, rollDeg, seconds, pos }, helper: { id, tiltDeg, rollDeg, seconds, pos },
//        lag (seconds to add to the helper video's times to match the main one), syncMs (clock uncertainty) }
//        | rejects "cancelled", "camera-denied", or a plain message
//     TwoPhone.join() → { sent: true } | rejects "cancelled", "camera-denied", or a plain message
//     TwoPhone.readFile({ id, offset, length }) → { data: base64, size };  TwoPhone.discard({ id })
import Foundation
import Capacitor
import AVFoundation
import MultipeerConnectivity
import Vision
import CoreMotion
import CoreImage
import UIKit

/// A Double that may be missing, as JavaScript null when it is.
func jsOptional(_ d: Double?) -> Any { if let d = d { return d }; return NSNull() }

@objc(TwoPhonePlugin)
public class TwoPhonePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TwoPhonePlugin"
    public let jsName = "TwoPhone"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "host", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "join", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "discard", returnType: CAPPluginReturnPromise),
    ]
    private var clips: [String: URL] = [:]
    private let lock = NSLock()
    private let work = DispatchQueue(label: "shred.twophone.read")
    static func tempURL(_ id: String) -> URL { FileManager.default.temporaryDirectory.appendingPathComponent("twophone-\(id).mov") }

    func keep(_ url: URL) -> String {
        let id = UUID().uuidString, dest = TwoPhonePlugin.tempURL(id)
        try? FileManager.default.removeItem(at: dest)
        if (try? FileManager.default.moveItem(at: url, to: dest)) == nil { try? FileManager.default.copyItem(at: url, to: dest) }
        lock.lock(); clips[id] = dest; lock.unlock()
        return id
    }

    @objc func isAvailable(_ call: CAPPluginCall) { call.resolve(["available": true]) }

    @objc func host(_ call: CAPPluginCall) {
        let myPos = call.getString("myPos") ?? "side", helperPos = call.getString("helperPos") ?? "back"
        let maxSeconds = min(30.0, max(5.0, call.getDouble("maxSeconds") ?? 20.0))
        present(call, role: .host(myPos: myPos, helperPos: helperPos), maxSeconds: maxSeconds)
    }
    @objc func join(_ call: CAPPluginCall) { present(call, role: .helper, maxSeconds: 30) }

    private func present(_ call: CAPPluginCall, role: PairRole, maxSeconds: Double) {
        AVCaptureDevice.requestAccess(for: .video) { granted in
            guard granted else { call.reject("camera-denied"); return }
            AVCaptureDevice.requestAccess(for: .audio) { mic in // sound is only a back-up for syncing (a clap); fine without
                DispatchQueue.main.async {
                    guard let vc = self.bridge?.viewController else { call.reject("no-view"); return }
                    let c = PairController(role: role, maxSeconds: maxSeconds, audio: mic)
                    c.modalPresentationStyle = .fullScreen
                    c.onFinish = { [weak self] outcome in
                        guard let self = self else { return }
                        switch outcome {
                        case .cancelled: call.reject("cancelled")
                        case .failed(let m): call.reject(m)
                        case .sent: call.resolve(["sent": true])
                        case .hosted(let main, let helper, let lag, let syncMs):
                            let mid = self.keep(main.url), hid = self.keep(helper.url)
                            call.resolve([
                                "main": ["id": mid, "tiltDeg": jsOptional(main.tiltDeg), "rollDeg": jsOptional(main.rollDeg), "seconds": main.seconds, "pos": main.pos] as [String: Any],
                                "helper": ["id": hid, "tiltDeg": jsOptional(helper.tiltDeg), "rollDeg": jsOptional(helper.rollDeg), "seconds": helper.seconds, "pos": helper.pos] as [String: Any],
                                "lag": lag, "syncMs": syncMs,
                            ])
                        }
                    }
                    vc.present(c, animated: true)
                }
            }
        }
    }

    @objc func readFile(_ call: CAPPluginCall) {
        lock.lock(); let url = call.getString("id").flatMap { clips[$0] }; lock.unlock()
        guard let u = url else { call.reject("no-clip"); return }
        let offset = max(0, call.getInt("offset") ?? 0), length = max(1, min(8 * 1024 * 1024, call.getInt("length") ?? 3 * 1024 * 1024))
        work.async {
            guard let h = try? FileHandle(forReadingFrom: u) else { call.reject("read"); return }
            defer { try? h.close() }
            let size = (try? FileManager.default.attributesOfItem(atPath: u.path)[.size] as? NSNumber)?.intValue ?? 0
            do {
                try h.seek(toOffset: UInt64(min(offset, size)))
                let d = try h.read(upToCount: length) ?? Data()
                call.resolve(["data": d.base64EncodedString(), "size": size])
            } catch { call.reject("read") }
        }
    }
    @objc func discard(_ call: CAPPluginCall) {
        if let id = call.getString("id") { lock.lock(); let u = clips.removeValue(forKey: id); lock.unlock(); if let u = u { try? FileManager.default.removeItem(at: u) } }
        call.resolve()
    }
}

enum PairRole { case host(myPos: String, helperPos: String), helper }
struct PairClip { let url: URL; let tiltDeg: Double?; let rollDeg: Double?; let seconds: Double; let pos: String }
enum PairOutcome { case cancelled, failed(String), sent, hosted(PairClip, PairClip, Double, Double) }

// MARK: - The link between the phones
/// Multipeer session. Host advertises with a pairing code; the helper (after scanning the code) browses for that code
/// and invites the host. Only that one phone is accepted. Messages are small JSON dictionaries.
final class PairLink: NSObject, MCSessionDelegate, MCNearbyServiceAdvertiserDelegate, MCNearbyServiceBrowserDelegate {
    static let service = "shred-lab"
    let me = MCPeerID(displayName: String(UIDevice.current.name.prefix(40)))
    let session: MCSession
    let code: String
    private var advertiser: MCNearbyServiceAdvertiser?
    private var browser: MCNearbyServiceBrowser?
    var peer: MCPeerID?
    var onMessage: (([String: Any]) -> Void)?
    var onState: ((Bool) -> Void)?
    var onFile: ((URL?, String?) -> Void)?
    var onProgress: ((Progress) -> Void)?

    init(code: String) {
        self.code = code
        session = MCSession(peer: me, securityIdentity: nil, encryptionPreference: .required)
        super.init()
        session.delegate = self
    }
    func advertise() {
        let a = MCNearbyServiceAdvertiser(peer: me, discoveryInfo: ["code": code], serviceType: PairLink.service)
        a.delegate = self; a.startAdvertisingPeer(); advertiser = a
    }
    func browse() {
        browser?.stopBrowsingForPeers()
        let b = MCNearbyServiceBrowser(peer: me, serviceType: PairLink.service)
        b.delegate = self; b.startBrowsingForPeers(); browser = b
    }
    func stop() { advertiser?.stopAdvertisingPeer(); browser?.stopBrowsingForPeers(); session.disconnect() }
    var connected: Bool { !session.connectedPeers.isEmpty }

    func send(_ msg: [String: Any]) {
        guard let p = peer, session.connectedPeers.contains(p), let d = try? JSONSerialization.data(withJSONObject: msg) else { return }
        try? session.send(d, toPeers: [p], with: .reliable)
    }
    func sendFile(_ url: URL, completion: @escaping (Error?) -> Void) -> Progress? {
        guard let p = peer, session.connectedPeers.contains(p) else { completion(NSError(domain: "TwoPhone", code: 1)); return nil }
        return session.sendResource(at: url, withName: "clip-\(UUID().uuidString).mov", toPeer: p, withCompletionHandler: completion)
    }

    // Host: accept only the phone that scanned this code, and only one.
    func advertiser(_ advertiser: MCNearbyServiceAdvertiser, didReceiveInvitationFromPeer peerID: MCPeerID, withContext context: Data?, invitationHandler: @escaping (Bool, MCSession?) -> Void) {
        let ok = context.flatMap { String(data: $0, encoding: .utf8) } == code && (peer == nil || peer == peerID || !connected)
        if ok { peer = peerID }
        invitationHandler(ok, ok ? session : nil)
    }
    // Helper: invite the host whose code matches the scanned one.
    func browser(_ browser: MCNearbyServiceBrowser, foundPeer peerID: MCPeerID, withDiscoveryInfo info: [String: String]?) {
        guard info?["code"] == code, !connected else { return }
        peer = peerID
        browser.invitePeer(peerID, to: session, withContext: code.data(using: .utf8), timeout: 20)
    }
    func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) {}

    func session(_ session: MCSession, peer peerID: MCPeerID, didChange state: MCSessionState) {
        guard peerID == peer else { return }
        if state == .connected || state == .notConnected { DispatchQueue.main.async { self.onState?(state == .connected) } }
    }
    func session(_ session: MCSession, didReceive data: Data, fromPeer peerID: MCPeerID) {
        guard let m = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return }
        let at = CACurrentMediaTime() // receive time, before hopping threads (clock sync)
        var msg = m; msg["_rx"] = at
        DispatchQueue.main.async { self.onMessage?(msg) }
    }
    func session(_ session: MCSession, didReceive stream: InputStream, withName streamName: String, fromPeer peerID: MCPeerID) {}
    func session(_ session: MCSession, didStartReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, with progress: Progress) {
        DispatchQueue.main.async { self.onProgress?(progress) }
    }
    func session(_ session: MCSession, didFinishReceivingResourceWithName resourceName: String, fromPeer peerID: MCPeerID, at localURL: URL?, withError error: Error?) {
        // The received file is deleted when this returns: move it now.
        var kept: URL? = nil
        if error == nil, let u = localURL {
            let dest = FileManager.default.temporaryDirectory.appendingPathComponent("twophone-rx-\(UUID().uuidString).mov")
            if (try? FileManager.default.moveItem(at: u, to: dest)) != nil { kept = dest }
        }
        let err = error?.localizedDescription
        DispatchQueue.main.async { self.onFile?(kept, err) }
    }
}

// MARK: - Camera: preview, body check, clock-synced recording
final class PairCamera: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate, AVCaptureAudioDataOutputSampleBufferDelegate, AVCaptureMetadataOutputObjectsDelegate {
    let session = AVCaptureSession()
    private let q = DispatchQueue(label: "shred.twophone.cam")
    private let videoOut = AVCaptureVideoDataOutput(), audioOut = AVCaptureAudioDataOutput(), metaOut = AVCaptureMetadataOutput()
    private let motion = CMMotionManager()
    private var writer: AVAssetWriter?, vIn: AVAssetWriterInput?, aIn: AVAssetWriterInput?
    private var startAt: Double? // host clock seconds: frames before this are not recorded
    private(set) var firstHost: Double?
    private var lastHost = 0.0, stopping = false, frameN = 0
    private var gSum = SIMD3<Double>(0, 0, 0), gN = 0
    private var url: URL?
    private var samples: [(t: Double, p: [CGPoint])] = []
    var onCheck: ((Bool, Bool) -> Void)?        // whole body in view, standing still for 2 s
    var onQR: ((String) -> Void)?
    var onTick: ((Double) -> Void)?             // seconds recorded
    var scanning = false
    let audio: Bool
    init(audio: Bool) { self.audio = audio; super.init() }

    func start(_ done: @escaping (String?) -> Void) {
        q.async {
            do { try self.configure(); self.session.startRunning(); DispatchQueue.main.async { done(nil) } }
            catch { DispatchQueue.main.async { done(error.localizedDescription) } }
        }
    }
    func shutdown() { motion.stopDeviceMotionUpdates(); q.async { if self.session.isRunning { self.session.stopRunning() } } }

    private func configure() throws {
        session.beginConfiguration(); defer { session.commitConfiguration() }
        session.sessionPreset = .inputPriority
        guard let dev = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) else { throw err("This phone has no back camera.") }
        let inp = try AVCaptureDeviceInput(device: dev)
        guard session.canAddInput(inp) else { throw err("The camera is busy.") }
        session.addInput(inp)
        // 1080p, 60 frames a second where the phone can (finer timing for fast movements); else what it offers.
        try? dev.lockForConfiguration()
        let dims = { (f: AVCaptureDevice.Format) in CMVideoFormatDescriptionGetDimensions(f.formatDescription) }
        if let f = dev.formats.first(where: { dims($0).width == 1920 && dims($0).height == 1080 && $0.videoSupportedFrameRateRanges.contains { $0.maxFrameRate >= 60 } })
            ?? dev.formats.first(where: { dims($0).width == 1920 && dims($0).height == 1080 }) {
            dev.activeFormat = f
            let fps = f.videoSupportedFrameRateRanges.contains { $0.maxFrameRate >= 60 } ? 60 : 30
            dev.activeVideoMinFrameDuration = CMTime(value: 1, timescale: CMTimeScale(fps)); dev.activeVideoMaxFrameDuration = CMTime(value: 1, timescale: CMTimeScale(fps))
        }
        dev.unlockForConfiguration()
        videoOut.alwaysDiscardsLateVideoFrames = false
        videoOut.setSampleBufferDelegate(self, queue: q)
        guard session.canAddOutput(videoOut) else { throw err("Can't read the camera.") }
        session.addOutput(videoOut)
        if audio, let mic = AVCaptureDevice.default(for: .audio), let ai = try? AVCaptureDeviceInput(device: mic), session.canAddInput(ai), session.canAddOutput(audioOut) {
            session.addInput(ai); session.addOutput(audioOut); audioOut.setSampleBufferDelegate(self, queue: q)
        }
        if session.canAddOutput(metaOut) {
            session.addOutput(metaOut); metaOut.setMetadataObjectsDelegate(self, queue: DispatchQueue.main)
            if metaOut.availableMetadataObjectTypes.contains(.qr) { metaOut.metadataObjectTypes = [.qr] }
        }
    }
    private func err(_ m: String) -> NSError { NSError(domain: "TwoPhone", code: 1, userInfo: [NSLocalizedDescriptionKey: m]) }

    /// Capture times on the host clock (the clock both CACurrentMediaTime and the phones' pings use).
    private func hostSeconds(_ pts: CMTime) -> Double {
        if #available(iOS 15.4, *), let c = session.synchronizationClock { return CMTimeGetSeconds(CMSyncConvertTime(pts, from: c, to: CMClockGetHostTimeClock())) }
        return CMTimeGetSeconds(pts)
    }

    func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput metadataObjects: [AVMetadataObject], from connection: AVCaptureConnection) {
        guard scanning, let s = (metadataObjects.first as? AVMetadataMachineReadableCodeObject)?.stringValue else { return }
        onQR?(s)
    }

    func captureOutput(_ output: AVCaptureOutput, didOutput sb: CMSampleBuffer, from connection: AVCaptureConnection) {
        let host = hostSeconds(CMSampleBufferGetPresentationTimeStamp(sb))
        if output === audioOut { appendAudio(sb, host); return }
        frameN += 1
        if frameN % 6 == 0, let px = CMSampleBufferGetImageBuffer(sb) { check(px, host) }
        guard let start = startAt, !stopping, host >= start else { return }
        if writer == nil { makeWriter(sb) }
        guard let w = writer, let v = vIn, w.status == .writing else { return }
        if firstHost == nil { w.startSession(atSourceTime: CMSampleBufferGetPresentationTimeStamp(sb)); firstHost = host }
        if v.isReadyForMoreMediaData { v.append(sb) }
        lastHost = host
        let secs = host - (firstHost ?? host)
        if frameN % 10 == 0 { DispatchQueue.main.async { self.onTick?(secs) } }
    }
    private func appendAudio(_ sb: CMSampleBuffer, _ host: Double) {
        guard let a = aIn, firstHost != nil, !stopping, host >= (firstHost ?? .infinity), writer?.status == .writing, a.isReadyForMoreMediaData else { return }
        a.append(sb)
    }
    private func makeWriter(_ sb: CMSampleBuffer) {
        guard let fd = CMSampleBufferGetFormatDescription(sb), let u = url else { return }
        let dim = CMVideoFormatDescriptionGetDimensions(fd)
        guard let w = try? AVAssetWriter(outputURL: u, fileType: .mov) else { return }
        let v = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: Int(dim.width), AVVideoHeightKey: Int(dim.height),
                                                                        AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 12_000_000]])
        v.expectsMediaDataInRealTime = true
        v.transform = CGAffineTransform(rotationAngle: .pi / 2) // the phone is upright: the video plays upright
        guard w.canAdd(v) else { return }
        w.add(v)
        if audio, session.outputs.contains(audioOut) {
            let a = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVNumberOfChannelsKey: 1, AVSampleRateKey: 44_100, AVEncoderBitRateKey: 64_000])
            a.expectsMediaDataInRealTime = true
            if w.canAdd(a) { w.add(a); aIn = a }
        }
        guard w.startWriting() else { return }
        writer = w; vIn = v
    }

    /// Whole body in view (head and both ankles found, not at the edges), and standing still over the last 2 seconds.
    private func check(_ px: CVPixelBuffer, _ host: Double) {
        let req = VNDetectHumanBodyPoseRequest()
        let h = VNImageRequestHandler(cvPixelBuffer: px, orientation: .right, options: [:])
        try? h.perform([req])
        var inView = false, still = false
        if let o = req.results?.first, let pts = try? o.recognizedPoints(.all) {
            let need: [VNHumanBodyPoseObservation.JointName] = [.nose, .leftAnkle, .rightAnkle, .leftHip, .rightHip]
            let got = need.compactMap { n -> CGPoint? in guard let p = pts[n], p.confidence > 0.3 else { return nil }; return p.location }
            inView = got.count == need.count && got.allSatisfy { $0.x > 0.02 && $0.x < 0.98 && $0.y > 0.02 && $0.y < 0.98 }
            if inView {
                samples.append((host, got)); samples.removeAll { host - $0.t > 2.0 }
                let span = (got.map { $0.y }.max() ?? 1) - (got.map { $0.y }.min() ?? 0)
                if samples.count >= 8, let first = samples.first, host - first.t >= 1.6, span > 0.1 {
                    var worst = 0.0
                    for j in 0..<got.count {
                        let xs = samples.map { Double($0.p[j].x) }, ys = samples.map { Double($0.p[j].y) }
                        worst = max(worst, (xs.max()! - xs.min()!), (ys.max()! - ys.min()!))
                    }
                    still = worst / Double(span) < 0.04
                }
            } else { samples.removeAll() }
        }
        DispatchQueue.main.async { self.onCheck?(inView, still) }
    }

    /// Record from host-clock time `at` (both phones are given the same instant, each in its own clock).
    func record(to url: URL, at: Double) {
        self.url = url
        if motion.isDeviceMotionAvailable {
            let oq = OperationQueue(); oq.underlyingQueue = q
            motion.deviceMotionUpdateInterval = 1.0 / 30.0
            motion.startDeviceMotionUpdates(to: oq) { [weak self] m, _ in
                guard let self = self, let g = m?.gravity, self.firstHost != nil, !self.stopping else { return }
                self.gSum += SIMD3<Double>(g.x, g.y, g.z); self.gN += 1
            }
        }
        q.async { self.stopping = false; self.firstHost = nil; self.writer = nil; self.startAt = at }
    }
    /// Stop and save. Gives the first frame's host time, the tilt (pitch of the back camera above level, roll) and length.
    func stop(_ done: @escaping (URL?, Double?, Double?, Double?, Double) -> Void) {
        q.async {
            self.stopping = true
            self.motion.stopDeviceMotionUpdates()
            guard let w = self.writer, w.status == .writing, let first = self.firstHost else { DispatchQueue.main.async { done(nil, nil, nil, nil, 0) }; return }
            self.vIn?.markAsFinished(); self.aIn?.markAsFinished()
            let secs = self.lastHost - first
            var tilt: Double? = nil, roll: Double? = nil
            if self.gN > 0 {
                let g = self.gSum / Double(self.gN), n = max(1e-9, sqrt(g.x * g.x + g.y * g.y + g.z * g.z))
                tilt = (asin(max(-1, min(1, g.z / n))) * 180 / .pi * 10).rounded() / 10
                roll = (atan2(g.x, -g.y) * 180 / .pi * 10).rounded() / 10
            }
            w.finishWriting {
                let ok = w.status == .completed
                DispatchQueue.main.async { done(ok ? self.url : nil, first, tilt, roll, secs) }
            }
        }
    }
}

// MARK: - The screen on each phone
final class PairController: UIViewController {
    let role: PairRole, maxSeconds: Double
    var onFinish: ((PairOutcome) -> Void)?
    private let cam: PairCamera
    private var link: PairLink?
    private var preview: AVCaptureVideoPreviewLayer?
    private let posLabel = PaddedLabel(), status = UILabel(), detail = UILabel(), qrCard = UIView(), qrImage = UIImageView(), qrText = UILabel()
    private let recordBtn = UIButton(type: .custom), closeBtn = UIButton(type: .system), actionBtn = UIButton(type: .system)
    private var finished = false, recording = false, myInView = false, myStill = false
    private var peerInView = false, peerBattery: Double = -1, peerCharging = false
    private var bestRTT = Double.infinity, offset = 0.0           // helper clock − host clock
    private var pingTimer: Timer?, connectTimer: Timer?, tickTimer: Timer?
    private var myClip: PairClip?, peerClip: PairClip?, peerFirstHost: Double?
    private var helperPos = "back", myPos = "side"
    private var pendingFile: URL?, pendingMeta: [String: Any]?  // helper: kept until the host says it arrived
    private var waitingForFile = false
    private let speech = AVSpeechSynthesizer()

    init(role: PairRole, maxSeconds: Double, audio: Bool) {
        self.role = role; self.maxSeconds = maxSeconds; self.cam = PairCamera(audio: audio)
        super.init(nibName: nil, bundle: nil)
        if case .host(let m, let h) = role { myPos = m; helperPos = h }
    }
    required init?(coder: NSCoder) { fatalError("not used") }
    override var prefersStatusBarHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .portrait }
    private var isHost: Bool { if case .host = role { return true }; return false }
    private func name(_ pos: String) -> String { ["side": "Side", "sideR": "Side", "sideL": "Side", "back": "Back", "front": "Front"][pos] ?? pos.capitalized }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let pl = AVCaptureVideoPreviewLayer(session: cam.session); pl.videoGravity = .resizeAspect
        view.layer.addSublayer(pl); preview = pl
        posLabel.font = .systemFont(ofSize: 20, weight: .heavy); posLabel.textColor = .black; posLabel.backgroundColor = .systemYellow
        posLabel.layer.cornerRadius = 8; posLabel.clipsToBounds = true; posLabel.textAlignment = .center
        for l in [status, detail] { l.textColor = .white; l.numberOfLines = 0; l.textAlignment = .center; l.shadowColor = .black; l.shadowOffset = CGSize(width: 0, height: 1) }
        status.font = .systemFont(ofSize: 17, weight: .semibold); detail.font = .systemFont(ofSize: 14, weight: .medium)
        qrCard.backgroundColor = .white; qrCard.layer.cornerRadius = 18
        qrImage.contentMode = .scaleAspectFit; qrImage.layer.magnificationFilter = .nearest
        qrText.numberOfLines = 0; qrText.textAlignment = .center; qrText.font = .systemFont(ofSize: 15, weight: .medium); qrText.textColor = .black
        qrCard.addSubview(qrImage); qrCard.addSubview(qrText)
        recordBtn.backgroundColor = .systemRed; recordBtn.layer.cornerRadius = 36; recordBtn.layer.borderWidth = 5; recordBtn.layer.borderColor = UIColor.white.cgColor
        recordBtn.accessibilityLabel = "Start recording on both phones"
        recordBtn.addTarget(self, action: #selector(tapRecord), for: .touchUpInside)
        closeBtn.setTitle("Cancel", for: .normal); closeBtn.setTitleColor(.white, for: .normal); closeBtn.titleLabel?.font = .systemFont(ofSize: 18, weight: .semibold)
        closeBtn.addTarget(self, action: #selector(tapClose), for: .touchUpInside)
        actionBtn.setTitleColor(.black, for: .normal); actionBtn.backgroundColor = .white; actionBtn.layer.cornerRadius = 12; actionBtn.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        actionBtn.addTarget(self, action: #selector(tapAction), for: .touchUpInside); actionBtn.isHidden = true
        [posLabel, status, detail, qrCard, recordBtn, closeBtn, actionBtn].forEach { view.addSubview($0) }
        UIDevice.current.isBatteryMonitoringEnabled = true
        cam.onCheck = { [weak self] inView, still in self?.checked(inView, still) }
        cam.onTick = { [weak self] s in guard let self = self, self.recording else { return }; self.detail.text = "Recording… \(Int(s)) s. Tap the button to stop." ; if s >= self.maxSeconds, self.isHost { self.stopBoth() } }
        cam.start { [weak self] e in if let e = e { self?.finish(.failed(e)) } }
        if isHost { startHost() } else { startHelper() }
        refresh()
    }
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        preview?.frame = view.bounds
        let b = view.bounds, s = view.safeAreaInsets
        posLabel.sizeToFit(); posLabel.frame = CGRect(x: 16, y: s.top + 12, width: max(90, posLabel.bounds.width + 24), height: 36)
        status.frame = CGRect(x: 16, y: s.top + 56, width: b.width - 32, height: 50)
        detail.frame = CGRect(x: 16, y: s.top + 106, width: b.width - 32, height: 80)
        let w = min(300, b.width - 60)
        qrCard.frame = CGRect(x: b.midX - w / 2, y: b.midY - w / 2 - 20, width: w, height: w + 110)
        qrImage.frame = CGRect(x: 20, y: 20, width: w - 40, height: w - 40)
        qrText.frame = CGRect(x: 14, y: w - 14, width: w - 28, height: 118)
        recordBtn.frame = CGRect(x: b.midX - 36, y: b.maxY - s.bottom - 100, width: 72, height: 72)
        closeBtn.frame = CGRect(x: 16, y: b.maxY - s.bottom - 86, width: 90, height: 44)
        actionBtn.frame = CGRect(x: b.midX - 110, y: b.maxY - s.bottom - 170, width: 220, height: 50)
    }

    // MARK: Host
    private func startHost() {
        let code = String((0..<8).map { _ in "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".randomElement()! })
        let l = PairLink(code: code); link = l; wire(l); l.advertise()
        qrImage.image = PairController.qr("shred-lab:1:\(code)")
        qrText.text = "On the second iPhone: open Shred → 3D Lab → Two phones → Join, and scan this code. Keep both phones close, with Wi-Fi and Bluetooth on."
        recordBtn.isHidden = true
    }
    @objc private func tapRecord() { recording ? stopBoth() : startBoth() }
    private func startBoth() {
        guard let l = link, l.connected else { detail.text = "The second phone isn't connected."; return }
        let at = CACurrentMediaTime() + 0.8
        l.send(["t": "start", "at": at + offset])
        cam.record(to: FileManager.default.temporaryDirectory.appendingPathComponent("twophone-main-\(UUID().uuidString).mov"), at: at)
        recording = true; recordBtn.layer.cornerRadius = 12; recordBtn.accessibilityLabel = "Stop recording on both phones"; closeBtn.isHidden = true
        say("Stand still, arms slightly out.")
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.8) { [weak self] in if self?.recording == true { self?.say("Go.") } }
        refresh()
    }
    private func stopBoth() {
        guard recording else { return }
        recording = false; recordBtn.isEnabled = false
        link?.send(["t": "stop"])
        waitingForFile = true
        status.text = "Saving…"
        cam.stop { [weak self] url, first, tilt, roll, secs in
            guard let self = self else { return }
            guard let u = url, let f = first else { self.finish(.failed("This phone's video couldn't be saved. Try again.")); return }
            self.myClip = PairClip(url: u, tiltDeg: tilt, rollDeg: roll, seconds: secs, pos: self.myPos)
            self.mainFirst = f
            self.status.text = "Getting the \(self.name(self.helperPos).lowercased()) video from the second phone…"
            self.tryFinishHost()
        }
    }
    private var mainFirst: Double?
    private func tryFinishHost() {
        guard let a = myClip, let b = peerClip, let mf = mainFirst, let hf = peerFirstHost else { return }
        // The helper's first frame on the host's clock, minus the host's first frame: what to add to the helper's times.
        let lag = (hf - offset) - mf
        finish(.hosted(a, b, lag, bestRTT.isFinite ? bestRTT / 2 * 1000 : -1))
    }
    private func ping() { link?.send(["t": "ping", "t0": CACurrentMediaTime()]) }

    // MARK: Helper
    private func startHelper() {
        posLabel.text = "  Second phone  "
        qrCard.isHidden = true; recordBtn.isHidden = true
        cam.scanning = true
        cam.onQR = { [weak self] s in self?.scanned(s) }
    }
    private func scanned(_ s: String) {
        let parts = s.split(separator: ":")
        guard parts.count == 3, parts[0] == "shred-lab", parts[1] == "1" else { detail.text = "That isn't a Shred 3D Lab code. Scan the code on the main phone."; return }
        guard link == nil else { return }
        cam.scanning = false
        let l = PairLink(code: String(parts[2])); link = l; wire(l); l.browse()
        status.text = "Connecting to the main phone…"
        connectTimer?.invalidate()
        connectTimer = Timer.scheduledTimer(withTimeInterval: 20, repeats: false) { [weak self] _ in
            guard let self = self, self.link?.connected != true else { return }
            self.detail.text = "Can't reach the main phone. On both phones: Wi-Fi and Bluetooth on, and Settings → Shred → Local Network on. Keep them within a few metres."
        }
    }
    private func helperStatus() {
        let d = UIDevice.current
        link?.send(["t": "status", "inView": myInView, "battery": Double(d.batteryLevel), "charging": d.batteryState == .charging || d.batteryState == .full])
    }
    private func sendClip() {
        guard let u = pendingFile, let meta = pendingMeta, let l = link, l.connected else { return }
        l.send(meta)
        status.text = "Sending the video to the main phone…"
        let p = l.sendFile(u) { [weak self] e in
            DispatchQueue.main.async {
                guard let self = self else { return }
                if e != nil { self.status.text = "Sending stopped. It will try again when the phones reconnect."; self.tickTimer?.invalidate() }
            }
        }
        tickTimer?.invalidate()
        if let p = p { tickTimer = Timer.scheduledTimer(withTimeInterval: 0.3, repeats: true) { [weak self] _ in self?.detail.text = "\(Int(p.fractionCompleted * 100))% sent" } }
    }

    // MARK: Messages
    private func wire(_ l: PairLink) {
        l.onState = { [weak self] up in self?.linkChanged(up) }
        l.onMessage = { [weak self] m in self?.message(m) }
        l.onProgress = { [weak self] p in
            guard let self = self else { return }
            self.tickTimer?.invalidate()
            self.tickTimer = Timer.scheduledTimer(withTimeInterval: 0.3, repeats: true) { [weak self] _ in self?.detail.text = "\(Int(p.fractionCompleted * 100))% received" }
        }
        l.onFile = { [weak self] url, e in
            guard let self = self else { return }
            self.tickTimer?.invalidate()
            guard let u = url else { self.detail.text = "The video didn't arrive (\(e ?? "unknown")). Asking again…"; self.link?.send(["t": "resend"]); return }
            self.received = u; self.assemblePeer()
        }
    }
    private var received: URL?, peerMeta: [String: Any]?
    private func assemblePeer() {
        guard let u = received, let m = peerMeta else { return }
        peerFirstHost = m["first"] as? Double
        peerClip = PairClip(url: u, tiltDeg: m["tilt"] as? Double, rollDeg: m["roll"] as? Double, seconds: m["seconds"] as? Double ?? 0, pos: helperPos)
        link?.send(["t": "got"])
        tryFinishHost()
    }
    private func linkChanged(_ up: Bool) {
        if up {
            connectTimer?.invalidate()
            if isHost {
                qrCard.isHidden = true; recordBtn.isHidden = false
                link?.send(["t": "role", "pos": helperPos])
                bestRTT = .infinity
                pingTimer?.invalidate(); pingTimer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in self?.ping() }
                if waitingForFile && peerClip == nil { link?.send(["t": "resend"]) }
            } else {
                status.text = "Connected to the main phone."
                pingTimer?.invalidate(); pingTimer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in self?.helperStatus() }
            }
        } else {
            pingTimer?.invalidate()
            if recording && isHost { detail.text = "The second phone disconnected. Stop and try again with the phones closer together." }
            else if isHost && waitingForFile { status.text = "The second phone disconnected while sending. Keep it close: it will try again when it reconnects." }
            else if isHost { qrCard.isHidden = false; recordBtn.isHidden = true; status.text = "The second phone disconnected. Scan the code again on it." }
            else { status.text = "Lost the main phone. Reconnecting…"; link?.browse() }
            peerInView = false
        }
        refresh()
    }
    private func message(_ m: [String: Any]) {
        guard let t = m["t"] as? String else { return }
        let rx = m["_rx"] as? Double ?? CACurrentMediaTime()
        switch t {
        case "ping": link?.send(["t": "pong", "t0": m["t0"] as Any, "th": rx])
        case "pong":
            // Round trip: offset = helper clock − host clock at the moment the helper replied (best of many).
            if let t0 = m["t0"] as? Double, let th = m["th"] as? Double { let rtt = rx - t0; if rtt < bestRTT { bestRTT = rtt; offset = th - (t0 + rx) / 2 } }
        case "status":
            peerInView = m["inView"] as? Bool ?? false; peerBattery = m["battery"] as? Double ?? -1; peerCharging = m["charging"] as? Bool ?? false
        case "role":
            posLabel.text = "  \(name(m["pos"] as? String ?? "back"))  "; myPos = m["pos"] as? String ?? "back"
            view.setNeedsLayout()
        case "start":
            guard let at = m["at"] as? Double else { break }
            recording = true
            cam.record(to: FileManager.default.temporaryDirectory.appendingPathComponent("twophone-helper-\(UUID().uuidString).mov"), at: at)
            status.text = "Recording, started by the main phone."
        case "stop":
            recording = false
            status.text = "Saving…"
            cam.stop { [weak self] url, first, tilt, roll, secs in
                guard let self = self else { return }
                guard let u = url, let f = first else { self.link?.send(["t": "error", "msg": "The second phone's video couldn't be saved."]); self.status.text = "This video couldn't be saved."; return }
                self.pendingFile = u
                var meta: [String: Any] = ["t": "meta", "first": f, "seconds": secs]
                if let tilt = tilt { meta["tilt"] = tilt }; if let roll = roll { meta["roll"] = roll }
                self.pendingMeta = meta
                self.sendClip()
            }
        case "meta": peerMeta = m; assemblePeer()
        case "resend": sendClip()
        case "got":
            if let u = pendingFile { try? FileManager.default.removeItem(at: u) }
            pendingFile = nil; pendingMeta = nil; tickTimer?.invalidate()
            status.text = "Sent. The video was deleted from this phone."; detail.text = "You can close this now."
            actionBtn.setTitle("Done", for: .normal); actionBtn.isHidden = false; closeBtn.isHidden = true
        case "error": finish(.failed(m["msg"] as? String ?? "The second phone had a problem."))
        case "bye": if !isHost { status.text = "The main phone stopped the session."; actionBtn.setTitle("Close", for: .normal); actionBtn.isHidden = false }
        default: break
        }
        refresh()
    }
    private func checked(_ inView: Bool, _ still: Bool) { myInView = inView; myStill = still; refresh() }

    // MARK: Status lines
    private func refresh() {
        if isHost { posLabel.text = "  \(name(myPos))  " }
        view.setNeedsLayout()
        guard !recording, link?.connected == true || !isHost else {
            if isHost && !recording && link?.connected != true && myClip == nil { status.text = "Waiting for the second phone…"; detail.text = myInView ? "This phone: whole body in view ✓" : "This phone: get the whole body in view, head to feet." }
            return
        }
        if !isHost {
            if link?.connected == true && pendingFile == nil && actionBtn.isHidden { detail.text = myInView ? "Whole body in view ✓. The main phone starts the recording." : "Move this phone until the whole body is in view, head to feet." }
            return
        }
        guard myClip == nil else { return }
        let me = myInView ? "✓" : "✗", other = peerInView ? "✓" : "✗"
        var lines = ["This phone (\(name(myPos))): whole body \(me)", "Second phone (\(name(helperPos))): whole body \(other)"]
        if peerBattery >= 0 && peerBattery < 0.15 && !peerCharging { lines.append("The second phone's battery is low (\(Int(peerBattery * 100))%). Plug it in, or it may stop part-way.") }
        detail.text = lines.joined(separator: "\n")
        let ready = myInView && peerInView && myStill
        status.text = ready ? "Ready ✓  Press record. The athlete keeps still 2 more seconds, then moves."
            : (myInView && peerInView ? "Athlete: stand still for 2 seconds, arms slightly out." : "Get the whole body in view on both phones.")
        recordBtn.layer.borderColor = (ready ? UIColor.systemGreen : UIColor.white).cgColor
    }
    private func say(_ s: String) { let u = AVSpeechUtterance(string: s); u.voice = AVSpeechSynthesisVoice(language: "en-GB"); speech.speak(u) }

    @objc private func tapClose() {
        if recording { return }
        link?.send(["t": "bye"])
        finish(.cancelled)
    }
    @objc private func tapAction() { finish(isHost ? .cancelled : .sent) }
    private func finish(_ o: PairOutcome) {
        guard !finished else { return }
        finished = true
        pingTimer?.invalidate(); connectTimer?.invalidate(); tickTimer?.invalidate()
        if let u = pendingFile { try? FileManager.default.removeItem(at: u) } // never leave a video behind on the helper
        cam.shutdown()
        let l = link
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { l?.stop() }
        dismiss(animated: true) { self.onFinish?(o) }
    }

    static func qr(_ s: String) -> UIImage? {
        guard let f = CIFilter(name: "CIQRCodeGenerator") else { return nil }
        f.setValue(s.data(using: .utf8), forKey: "inputMessage"); f.setValue("M", forKey: "inputCorrectionLevel")
        guard let img = f.outputImage?.transformed(by: CGAffineTransform(scaleX: 12, y: 12)), let cg = CIContext().createCGImage(img, from: img.extent) else { return nil }
        return UIImage(cgImage: cg)
    }
}

final class PaddedLabel: UILabel {
    override var intrinsicContentSize: CGSize { let s = super.intrinsicContentSize; return CGSize(width: s.width + 16, height: s.height + 8) }
}
