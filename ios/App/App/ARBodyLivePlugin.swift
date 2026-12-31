// Shred by QK · live 3D body tracking with Apple ARKit (Capacitor plugin "ARBodyLive").
// ARBodyTrackingConfiguration: rear camera, A12 chip or newer. The camera picture is drawn by a native ARSCNView placed
// BEHIND the web view at the rectangle JS gives (the live viewport); the web view is made see-through while it runs, so
// the existing coaching UI sits on top. Nothing is recorded and nothing leaves the phone.
// JS (js/arlive.js):
//   ARBodyLive.isSupported() → { supported, lidar, lowPower, thermal }
//   ARBodyLive.start({ x, y, width, height, rate, images }) → { started, depth }
//      rate: joint updates a second (capped at 60; 15 in Low Power Mode). images: also send small portrait JPEGs about
//      8 times a second (testing only: the side-by-side comparison runs the standard tracker on them).
//   ARBodyLive.setRect({ x, y, width, height }); ARBodyLive.stop()
//   ARBodyLive.measureLegs({ frames }) → { thigh, shank, thighL, thighR, shankL, shankR, frames, lidar, depthRatio }
//      metres; with the LiDAR depth map the skeleton's size is checked against the measured distance to the hips.
//   Events: 'frame' { t (ms), j: { name: [x,y,z] metres, camera space: x right, y up, z towards the viewer },
//                     p: { name: [u,v] 0–1 in the viewport rectangle }, tr: { name: tracked }, scale, thermal, lowPower }
//           'lost' { t }  (no tracked body), 'image' { t, data, w, h }, 'state' { thermal, lowPower, interrupted? },
//           'error' { message }
import Capacitor
import ARKit
import SceneKit
import UIKit
import AVFoundation
import CoreImage

@objc(ARBodyLivePlugin)
public class ARBodyLivePlugin: CAPPlugin, CAPBridgedPlugin, ARSessionDelegate {
    public let identifier = "ARBodyLivePlugin"
    public let jsName = "ARBodyLive"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isSupported", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setRect", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "measureLegs", returnType: CAPPluginReturnPromise),
    ]

    /// The joints sent to JS: our name → ARKit's skeleton joint name (ARSkeletonDefinition.defaultBody3D).
    static let JOINTS: [(String, String)] = [
        ("hips", "hips_joint"), ("spine", "spine_4_joint"), ("neck", "neck_1_joint"), ("head", "head_joint"),
        ("lShoulder", "left_arm_joint"), ("rShoulder", "right_arm_joint"),
        ("lElbow", "left_forearm_joint"), ("rElbow", "right_forearm_joint"),
        ("lWrist", "left_hand_joint"), ("rWrist", "right_hand_joint"),
        ("lHip", "left_upLeg_joint"), ("rHip", "right_upLeg_joint"),
        ("lKnee", "left_leg_joint"), ("rKnee", "right_leg_joint"),
        ("lAnkle", "left_foot_joint"), ("rAnkle", "right_foot_joint"),
        ("lToe", "left_toes_joint"), ("rToe", "right_toes_joint"),
    ]

    private var arView: ARSCNView?
    private var rect = CGRect.zero
    private var baseInterval: TimeInterval = 1.0 / 30.0
    private var lastSent: TimeInterval = 0
    private var wasTracked = false
    private var sendImages = false
    private var imageGap: TimeInterval = 0.125 // seconds between pictures: 8 a second, or imageRate (31 Dec 2026)
    private var lastImage: TimeInterval = 0
    private var imageBusy = false
    private let imageQueue = DispatchQueue(label: "shred.arlive.image", qos: .utility)
    private lazy var ciContext = CIContext()
    private var observers: [NSObjectProtocol] = []
    private var saved: (opaque: Bool, bg: UIColor?, scrollBg: UIColor?)?
    // One-off leg measurement
    private var legCall: CAPPluginCall?
    private var legWant = 45
    private var legThigh: [Float] = [], legShank: [Float] = [], legThighL: [Float] = [], legThighR: [Float] = []
    private var legShankL: [Float] = [], legShankR: [Float] = [], legRatio: [Float] = []

    // MARK: Support
    @objc func isSupported(_ call: CAPPluginCall) {
        call.resolve(["supported": ARBodyTrackingConfiguration.isSupported, "lidar": Body3DPlugin.hasLiDAR(),
                      "lowPower": ProcessInfo.processInfo.isLowPowerModeEnabled, "thermal": ARBodyLivePlugin.thermalName()])
    }
    static func thermalName() -> String {
        switch ProcessInfo.processInfo.thermalState {
        case .nominal: return "nominal"
        case .fair: return "fair"
        case .serious: return "serious"
        case .critical: return "critical"
        @unknown default: return "nominal"
        }
    }
    private var interval: TimeInterval { ProcessInfo.processInfo.isLowPowerModeEnabled ? max(baseInterval, 1.0 / 15.0) : baseInterval }

    // MARK: Start / stop
    @objc func start(_ call: CAPPluginCall) {
        guard ARBodyTrackingConfiguration.isSupported else { call.reject("unsupported"); return }
        let r = ARBodyLivePlugin.rectFrom(call)
        let rate = min(60.0, max(5.0, call.getDouble("rate") ?? 30.0))
        let images = call.getBool("images") ?? false
        // Tracker test only: the rep counter needs about 20 pictures a second to count at all, 8 was too few to compare.
        imageGap = 1.0 / min(30.0, max(1.0, call.getDouble("imageRate") ?? 8.0))
        AVCaptureDevice.requestAccess(for: .video) { granted in
            DispatchQueue.main.async {
                guard granted else { call.reject("camera-denied"); return }
                self.startOnMain(call, rect: r, rate: rate, images: images)
            }
        }
    }
    private func startOnMain(_ call: CAPPluginCall, rect r: CGRect, rate: Double, images: Bool) {
        stopOnMain()
        guard let web = bridge?.webView else { call.reject("no-webview"); return }
        rect = r; baseInterval = 1.0 / rate; sendImages = images; lastSent = 0; lastImage = 0; wasTracked = false
        let v = ARSCNView(frame: convert(r, in: web))
        v.scene = SCNScene()
        v.automaticallyUpdatesLighting = false
        v.rendersCameraGrain = false
        v.isUserInteractionEnabled = false
        v.backgroundColor = .black
        v.session.delegate = self
        if let sup = web.superview { sup.insertSubview(v, belowSubview: web) } else { web.insertSubview(v, at: 0) }
        saved = (web.isOpaque, web.backgroundColor, web.scrollView.backgroundColor)
        web.isOpaque = false; web.backgroundColor = .clear; web.scrollView.backgroundColor = .clear
        let cfg = ARBodyTrackingConfiguration()
        cfg.automaticSkeletonScaleEstimationEnabled = true
        if Body3DPlugin.hasLiDAR() && ARBodyTrackingConfiguration.supportsFrameSemantics(.sceneDepth) { cfg.frameSemantics.insert(.sceneDepth) }
        v.session.run(cfg, options: [.resetTracking, .removeExistingAnchors])
        arView = v
        watchState()
        call.resolve(["started": true, "depth": cfg.frameSemantics.contains(.sceneDepth)])
    }
    @objc func setRect(_ call: CAPPluginCall) {
        let r = ARBodyLivePlugin.rectFrom(call)
        DispatchQueue.main.async {
            self.rect = r
            if let v = self.arView, let web = self.bridge?.webView { v.frame = self.convert(r, in: web) }
            call.resolve()
        }
    }
    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.stopOnMain(); call.resolve() }
    }
    private func stopOnMain() {
        observers.forEach { NotificationCenter.default.removeObserver($0) }; observers = []
        if let v = arView { v.session.pause(); v.session.delegate = nil; v.removeFromSuperview() }
        arView = nil
        if let s = saved, let web = bridge?.webView { web.isOpaque = s.opaque; web.backgroundColor = s.bg; web.scrollView.backgroundColor = s.scrollBg }
        saved = nil
        if let c = legCall { legCall = nil; c.reject("stopped") }
    }
    deinit { observers.forEach { NotificationCenter.default.removeObserver($0) } }

    static func rectFrom(_ call: CAPPluginCall) -> CGRect {
        CGRect(x: call.getDouble("x") ?? 0, y: call.getDouble("y") ?? 0, width: max(1, call.getDouble("width") ?? 1), height: max(1, call.getDouble("height") ?? 1))
    }
    /// CSS pixels of the page (getBoundingClientRect) → the web view's superview coordinates.
    private func convert(_ r: CGRect, in web: WKWebView) -> CGRect {
        let inset = web.scrollView.adjustedContentInset
        let o = web.frame.origin
        return CGRect(x: o.x + inset.left + r.minX, y: o.y + inset.top + r.minY, width: r.width, height: r.height)
    }
    private func watchState() {
        let nc = NotificationCenter.default
        let send: (Notification) -> Void = { [weak self] _ in
            DispatchQueue.main.async { self?.notifyListeners("state", data: ["thermal": ARBodyLivePlugin.thermalName(), "lowPower": ProcessInfo.processInfo.isLowPowerModeEnabled]) }
        }
        observers.append(nc.addObserver(forName: ProcessInfo.thermalStateDidChangeNotification, object: nil, queue: nil, using: send))
        observers.append(nc.addObserver(forName: Notification.Name.NSProcessInfoPowerStateDidChange, object: nil, queue: nil, using: send))
    }

    // MARK: Frames
    public func session(_ session: ARSession, didUpdate frame: ARFrame) {
        let now = frame.timestamp
        guard let body = frame.anchors.lazy.compactMap({ $0 as? ARBodyAnchor }).first(where: { $0.isTracked }) else {
            if wasTracked { wasTracked = false; notifyListeners("lost", data: ["t": now * 1000]) }
            return
        }
        wasTracked = true
        if legCall != nil { collectLegs(frame, body) }
        if sendImages { maybeImage(frame) }
        guard now - lastSent >= interval - 0.002, let v = arView else { return }
        lastSent = now
        let size = v.bounds.size
        guard size.width > 1, size.height > 1 else { return }
        let orient = v.window?.windowScene?.interfaceOrientation ?? .portrait
        let camInv = frame.camera.transform.inverse
        let sk = body.skeleton, def = sk.definition
        var j: [String: [Double]] = [:], p: [String: [Double]] = [:], tr: [String: Bool] = [:]
        for (name, ark) in ARBodyLivePlugin.JOINTS {
            let jn = ARSkeleton.JointName(rawValue: ark)
            guard let m = sk.modelTransform(for: jn) else { continue }
            let w = body.transform * m
            let world = SIMD3<Float>(w.columns.3.x, w.columns.3.y, w.columns.3.z)
            let c = camInv * SIMD4<Float>(world, 1)
            j[name] = [Double(c.x), Double(c.y), Double(c.z)]
            let pt = frame.camera.projectPoint(world, orientation: orient, viewportSize: size)
            p[name] = [Double(pt.x / size.width), Double(pt.y / size.height)]
            let idx = def.index(for: jn)
            tr[name] = idx >= 0 && idx < def.jointCount ? sk.isJointTracked(idx) : false
        }
        notifyListeners("frame", data: ["t": now * 1000, "j": j, "p": p, "tr": tr, "scale": Double(body.estimatedScaleFactor),
                                        "thermal": ARBodyLivePlugin.thermalName(), "lowPower": ProcessInfo.processInfo.isLowPowerModeEnabled])
    }
    public func session(_ session: ARSession, didFailWithError error: Error) {
        notifyListeners("error", data: ["message": error.localizedDescription])
    }
    public func sessionWasInterrupted(_ session: ARSession) {
        notifyListeners("state", data: ["thermal": ARBodyLivePlugin.thermalName(), "lowPower": ProcessInfo.processInfo.isLowPowerModeEnabled, "interrupted": true])
    }
    public func sessionInterruptionEnded(_ session: ARSession) {
        guard let cfg = session.configuration else { return }
        session.run(cfg, options: [.resetTracking, .removeExistingAnchors])
        notifyListeners("state", data: ["thermal": ARBodyLivePlugin.thermalName(), "lowPower": ProcessInfo.processInfo.isLowPowerModeEnabled, "interrupted": false])
    }

    /// Testing only: a small upright JPEG of the camera picture, so JS can run the standard tracker on the same moment.
    private func maybeImage(_ frame: ARFrame) {
        guard !imageBusy, frame.timestamp - lastImage >= imageGap - 0.005 else { return }
        imageBusy = true; lastImage = frame.timestamp
        let pb = frame.capturedImage, t = frame.timestamp * 1000
        imageQueue.async { [weak self] in
            guard let self = self else { return }
            var img = CIImage(cvPixelBuffer: pb).oriented(.right)
            let k = 360.0 / max(1, img.extent.width)
            img = img.transformed(by: CGAffineTransform(scaleX: k, y: k))
            var out: [String: Any]? = nil
            if let cg = self.ciContext.createCGImage(img, from: img.extent), let d = UIImage(cgImage: cg).jpegData(compressionQuality: 0.6) {
                out = ["t": t, "data": d.base64EncodedString(), "w": cg.width, "h": cg.height]
            }
            DispatchQueue.main.async {
                self.imageBusy = false
                if let o = out { self.notifyListeners("image", data: o) }
            }
        }
    }

    // MARK: Leg length (once per person; LiDAR depth checks the skeleton's size)
    @objc func measureLegs(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [self] in
            guard self.arView != nil else { call.reject("not-running"); return }
            if let old = self.legCall { old.reject("replaced") }
            self.legWant = min(120, max(15, call.getInt("frames") ?? 45))
            self.legThigh = []; self.legShank = []; self.legThighL = []; self.legThighR = []
            self.legShankL = []; self.legShankR = []; self.legRatio = []
            self.legCall = call
            DispatchQueue.main.asyncAfter(deadline: .now() + 12) { [weak self] in
                guard let self = self, let c = self.legCall, c.callbackId == call.callbackId else { return }
                self.legCall = nil; c.reject("timeout")
            }
        }
    }
    private func worldPos(_ body: ARBodyAnchor, _ ark: String) -> SIMD3<Float>? {
        guard let m = body.skeleton.modelTransform(for: ARSkeleton.JointName(rawValue: ark)) else { return nil }
        let w = body.transform * m
        return SIMD3<Float>(w.columns.3.x, w.columns.3.y, w.columns.3.z)
    }
    private func collectLegs(_ frame: ARFrame, _ body: ARBodyAnchor) {
        guard let lh = worldPos(body, "left_upLeg_joint"), let lk = worldPos(body, "left_leg_joint"), let la = worldPos(body, "left_foot_joint"),
              let rh = worldPos(body, "right_upLeg_joint"), let rk = worldPos(body, "right_leg_joint"), let ra = worldPos(body, "right_foot_joint"),
              let hips = worldPos(body, "hips_joint") else { return }
        let tl = simd_distance(lh, lk), tr = simd_distance(rh, rk), sl = simd_distance(lk, la), sr = simd_distance(rk, ra)
        legThighL.append(tl); legThighR.append(tr); legShankL.append(sl); legShankR.append(sr)
        legThigh.append((tl + tr) / 2); legShank.append((sl + sr) / 2)
        if let r = depthRatio(frame, hips) { legRatio.append(r) }
        guard legThigh.count >= legWant, let call = legCall else { return }
        legCall = nil
        let med: ([Float]) -> Float = { a in let s = a.sorted(); return s.isEmpty ? 0 : s[s.count / 2] }
        // The ratio is only trusted when enough depth readings agree and it is a modest correction.
        var ratio: Float = 1
        let rm = med(legRatio)
        let lidar = legRatio.count >= legWant / 2 && rm > 0.8 && rm < 1.25
        if lidar { ratio = rm }
        call.resolve(["thigh": Double(med(legThigh) * ratio), "shank": Double(med(legShank) * ratio),
                      "thighL": Double(med(legThighL) * ratio), "thighR": Double(med(legThighR) * ratio),
                      "shankL": Double(med(legShankL) * ratio), "shankR": Double(med(legShankR) * ratio),
                      "frames": legThigh.count, "lidar": lidar, "depthRatio": Double(rm), "depthFrames": legRatio.count])
    }
    /// LiDAR distance to the front of the hips (plus about 10 cm to the joint centre) ÷ the skeleton's own distance.
    private func depthRatio(_ frame: ARFrame, _ hips: SIMD3<Float>) -> Float? {
        guard let depth = frame.sceneDepth?.depthMap else { return nil }
        let c = frame.camera.transform.inverse * SIMD4<Float>(hips, 1)
        let skel = -c.z
        guard skel > 0.3 else { return nil }
        let res = frame.camera.imageResolution
        let pt = frame.camera.projectPoint(hips, orientation: .landscapeRight, viewportSize: res)
        let dw = CVPixelBufferGetWidth(depth), dh = CVPixelBufferGetHeight(depth)
        let x = Int(pt.x / res.width * CGFloat(dw)), y = Int(pt.y / res.height * CGFloat(dh))
        guard x >= 0, y >= 0, x < dw, y < dh else { return nil }
        CVPixelBufferLockBaseAddress(depth, .readOnly); defer { CVPixelBufferUnlockBaseAddress(depth, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(depth) else { return nil }
        let row = base.advanced(by: y * CVPixelBufferGetBytesPerRow(depth)).assumingMemoryBound(to: Float32.self)
        let d = row[x]
        guard d.isFinite, d > 0.3 else { return nil }
        return (d + 0.10) / skel
    }
}
