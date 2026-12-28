// Shred by QK · food depth scan with the LiDAR sensor (Capacitor plugin "FoodDepth"), 18 Dec 2026.
// QK: "when they take the picture, the camera scans the food and tells the calories, the depth of the bowl or food."
// The app keeps this OFF (js/fooddepth.js DEPTH_FLAGS + js/bowl.js BOWL_FLAGS) until the weighed-meal check passes.
//
// What it does: ARKit world tracking with LiDAR scene depth finds the table (horizontal plane). The person taps the
// middle of the dish; scan() collects depth frames and turns them into a height map: a square grid centred on the tap,
// lying flat on the table, each cell holding the height above the table in millimetres (the median over frames) and
// the sensor's confidence (0 low, 1 medium, 2 high). All volume maths is in JS (js/fooddepth.js) so it can be tested.
// Nothing is recorded and nothing leaves the phone, apart from the one photo the person already sends for recognition.
// JS:
//   FoodDepth.isSupported() → { supported, lidar }
//   FoodDepth.start({ x, y, width, height }) → { started }       camera view placed behind the web view at that rect
//   FoodDepth.scan({ u, v, frames = 12, sizeMm = 320, cellMm = 4 }) → { w, h, cellMm, heights[], conf[], distMm, tiltDeg,
//        planeFound, frames, motionMm, tiltSpreadDeg, jpeg }   u, v: the tapped point, 0–1 within the rect
//        motionMm: how far the camera wandered during the frames (largest distance from their mean position);
//        tiltSpreadDeg: max − min tilt over the frames. Added 19 Dec 2026 so the app can refuse a moving capture.
//   FoodDepth.stop()
import Capacitor
import ARKit
import UIKit
import AVFoundation
import CoreImage

@objc(FoodDepthPlugin)
public class FoodDepthPlugin: CAPPlugin, CAPBridgedPlugin, ARSessionDelegate {
    public let identifier = "FoodDepthPlugin"
    public let jsName = "FoodDepth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isSupported", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
    ]

    private var arView: ARSCNView?
    private var saved: (opaque: Bool, bg: UIColor?, scrollBg: UIColor?)?
    private lazy var ciContext = CIContext()
    // One scan in progress
    private var scanCall: CAPPluginCall?
    private var want = 12, got = 0
    private var centre = simd_float3.zero, planeY: Float = 0, planeFound = false
    private var size: Float = 0.32, cell: Float = 0.004, n = 80
    private var samples: [[Float]] = []      // per cell, heights (m) from each frame
    private var best: [UInt8] = []           // per cell, highest confidence seen
    private var dist: [Float] = [], tilt: [Float] = []
    private var camPos: [simd_float3] = []  // camera position per frame, for the motion check
    private var lastFrame: ARFrame?

    static func supported() -> Bool {
        ARWorldTrackingConfiguration.isSupported && ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth)
    }
    @objc func isSupported(_ call: CAPPluginCall) {
        call.resolve(["supported": FoodDepthPlugin.supported(), "lidar": Body3DPlugin.hasLiDAR()])
    }

    // MARK: Start / stop
    @objc func start(_ call: CAPPluginCall) {
        guard FoodDepthPlugin.supported() else { call.reject("unsupported"); return }
        let r = ARBodyLivePlugin.rectFrom(call)
        AVCaptureDevice.requestAccess(for: .video) { granted in
            DispatchQueue.main.async {
                guard granted else { call.reject("camera-denied"); return }
                self.stopOnMain()
                guard let web = self.bridge?.webView else { call.reject("no-webview"); return }
                let v = ARSCNView(frame: web.convert(r, to: web.superview ?? web))
                v.scene = SCNScene(); v.isUserInteractionEnabled = false; v.backgroundColor = .black; v.rendersCameraGrain = false
                v.session.delegate = self
                if let sup = web.superview { sup.insertSubview(v, belowSubview: web) } else { web.insertSubview(v, at: 0) }
                self.saved = (web.isOpaque, web.backgroundColor, web.scrollView.backgroundColor)
                web.isOpaque = false; web.backgroundColor = .clear; web.scrollView.backgroundColor = .clear
                let cfg = ARWorldTrackingConfiguration()
                cfg.planeDetection = [.horizontal]
                cfg.frameSemantics.insert(.smoothedSceneDepth)
                v.session.run(cfg, options: [.resetTracking, .removeExistingAnchors])
                self.arView = v
                call.resolve(["started": true])
            }
        }
    }
    @objc func stop(_ call: CAPPluginCall) { DispatchQueue.main.async { self.stopOnMain(); call.resolve() } }
    private func stopOnMain() {
        if let v = arView { v.session.pause(); v.session.delegate = nil; v.removeFromSuperview() }
        arView = nil; lastFrame = nil
        if let s = saved, let web = bridge?.webView { web.isOpaque = s.opaque; web.backgroundColor = s.bg; web.scrollView.backgroundColor = s.scrollBg }
        saved = nil
        if let c = scanCall { scanCall = nil; c.reject("stopped") }
    }

    // MARK: Scan
    @objc func scan(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let v = self.arView else { call.reject("not-started"); return }
            let u = CGFloat(call.getDouble("u") ?? 0.5), w = CGFloat(call.getDouble("v") ?? 0.5)
            let pt = CGPoint(x: u * v.bounds.width, y: w * v.bounds.height)
            // The tapped point on the table: a ray to a detected (or estimated) horizontal plane.
            var hit: ARRaycastResult?
            if let q = v.raycastQuery(from: pt, allowing: .existingPlaneGeometry, alignment: .horizontal) { hit = v.session.raycast(q).first }
            self.planeFound = hit != nil
            if hit == nil, let q = v.raycastQuery(from: pt, allowing: .estimatedPlane, alignment: .horizontal) { hit = v.session.raycast(q).first }
            guard let h = hit else { call.resolve(["planeFound": false, "w": 0, "h": 0]); return }
            let c = h.worldTransform.columns.3
            // The table is the lowest horizontal plane under the dish, so a plate's top is never mistaken for it.
            var y = c.y
            for a in v.session.currentFrame?.anchors ?? [] { if let p = a as? ARPlaneAnchor, p.alignment == .horizontal { let py = p.transform.columns.3.y; if py < y && y - py < 0.08 { y = py } } }
            self.centre = simd_float3(c.x, y, c.z); self.planeY = y
            self.want = max(3, min(30, call.getInt("frames") ?? 12)); self.got = 0
            self.size = Float(max(120, min(500, call.getDouble("sizeMm") ?? 320))) / 1000
            self.cell = Float(max(2, min(10, call.getDouble("cellMm") ?? 4))) / 1000
            self.n = Int((self.size / self.cell).rounded())
            self.samples = Array(repeating: [], count: self.n * self.n); self.best = Array(repeating: 0, count: self.n * self.n)
            self.dist = []; self.tilt = []; self.camPos = []
            self.scanCall = call
        }
    }

    public func session(_ session: ARSession, didUpdate frame: ARFrame) {
        lastFrame = frame
        guard scanCall != nil, got < want, let depth = frame.smoothedSceneDepth ?? frame.sceneDepth else { return }
        accumulate(frame, depth)
        got += 1
        if got >= want { finish(frame) }
    }

    /// Every depth pixel → a 3D point in the world → its cell on the table grid; keep its height above the table.
    private func accumulate(_ frame: ARFrame, _ depth: ARDepthData) {
        let map = depth.depthMap, confMap = depth.confidenceMap
        CVPixelBufferLockBaseAddress(map, .readOnly); defer { CVPixelBufferUnlockBaseAddress(map, .readOnly) }
        if let cm = confMap { CVPixelBufferLockBaseAddress(cm, .readOnly) }
        defer { if let cm = confMap { CVPixelBufferUnlockBaseAddress(cm, .readOnly) } }
        let dw = CVPixelBufferGetWidth(map), dh = CVPixelBufferGetHeight(map)
        guard let base = CVPixelBufferGetBaseAddress(map) else { return }
        let rowBytes = CVPixelBufferGetBytesPerRow(map)
        let confBase = confMap.flatMap { CVPixelBufferGetBaseAddress($0) }, confRow = confMap.map { CVPixelBufferGetBytesPerRow($0) } ?? 0
        // Camera intrinsics are for the full image; scale them to the depth map.
        let img = frame.camera.imageResolution, K = frame.camera.intrinsics
        let sx = Float(dw) / Float(img.width), sy = Float(dh) / Float(img.height)
        let fx = K[0][0] * sx, fy = K[1][1] * sy, cx = K[2][0] * sx, cy = K[2][1] * sy
        let camToWorld = frame.camera.transform
        let half = size / 2
        var frameHeights = [Float](repeating: .nan, count: n * n), frameConf = [UInt8](repeating: 0, count: n * n)
        for py in stride(from: 0, to: dh, by: 1) {
            let row = base.advanced(by: py * rowBytes).assumingMemoryBound(to: Float32.self)
            let crow = confBase?.advanced(by: py * confRow).assumingMemoryBound(to: UInt8.self)
            for px in stride(from: 0, to: dw, by: 1) {
                let d = row[px]; if !(d > 0.05 && d < 1.5) { continue }
                // ARKit camera space: x right, y up, z towards the viewer, so the point is at -z.
                let xc = (Float(px) - cx) * d / fx, yc = -(Float(py) - cy) * d / fy
                let w4 = camToWorld * simd_float4(xc, yc, -d, 1)
                let gx = w4.x - centre.x + half, gz = w4.z - centre.z + half
                if gx < 0 || gz < 0 || gx >= size || gz >= size { continue }
                let i = min(n - 1, Int(gx / cell)), j = min(n - 1, Int(gz / cell)), k = j * n + i
                let hgt = w4.y - planeY
                // Keep the top surface seen in this frame (the highest point per cell).
                if frameHeights[k].isNaN || hgt > frameHeights[k] { frameHeights[k] = hgt }
                frameConf[k] = max(frameConf[k], crow?[px] ?? 2)
            }
        }
        for k in 0..<(n * n) where !frameHeights[k].isNaN { samples[k].append(frameHeights[k]); best[k] = max(best[k], frameConf[k]) }
        let cam = simd_float3(camToWorld.columns.3.x, camToWorld.columns.3.y, camToWorld.columns.3.z)
        dist.append(simd_length(cam - centre))
        camPos.append(cam)
        // Tilt: angle between the camera's viewing direction and straight down.
        let fwd = -simd_float3(camToWorld.columns.2.x, camToWorld.columns.2.y, camToWorld.columns.2.z)
        tilt.append(acos(max(-1, min(1, simd_dot(simd_normalize(fwd), simd_float3(0, -1, 0))))) * 180 / .pi)
    }

    private func finish(_ frame: ARFrame) {
        guard let call = scanCall else { return }
        scanCall = nil
        func median(_ a: [Float]) -> Float { let s = a.sorted(); if s.isEmpty { return .nan }; let m = s.count / 2; return s.count % 2 == 1 ? s[m] : (s[m - 1] + s[m]) / 2 }
        // Heights in mm, null where fewer than a third of the frames saw the cell.
        let minSeen = max(1, want / 3)
        let heights: [Any] = samples.map { $0.count >= minSeen ? Double(median($0) * 1000) as Any : NSNull() }
        let conf = best.map { Int($0) }
        var out: [String: Any] = ["w": n, "h": n, "cellMm": Double(cell * 1000), "heights": heights, "conf": conf,
                                  "distMm": Double(median(dist) * 1000), "tiltDeg": Double(median(tilt)),
                                  "planeFound": planeFound, "frames": got]
        // Motion during the frames: the largest distance of any camera position from their mean, and the tilt range.
        if !camPos.isEmpty {
            let mean = camPos.reduce(simd_float3(0, 0, 0), +) / Float(camPos.count)
            out["motionMm"] = Double((camPos.map { simd_length($0 - mean) }.max() ?? 0) * 1000)
        }
        if let lo = tilt.min(), let hi = tilt.max() { out["tiltSpreadDeg"] = Double(hi - lo) }
        // One small photo of the same moment, for dish recognition (the existing photo path).
        let ci = CIImage(cvPixelBuffer: frame.capturedImage).oriented(.right)
        let scale = 640 / max(ci.extent.width, ci.extent.height)
        if let cg = ciContext.createCGImage(ci.transformed(by: CGAffineTransform(scaleX: scale, y: scale)), from: ci.transformed(by: CGAffineTransform(scaleX: scale, y: scale)).extent),
           let jpg = UIImage(cgImage: cg).jpegData(compressionQuality: 0.8) { out["jpeg"] = "data:image/jpeg;base64," + jpg.base64EncodedString() }
        call.resolve(out)
    }
}
