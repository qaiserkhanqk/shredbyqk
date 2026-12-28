// Shred by QK · native fingertip pulse camera for iPhone (Capacitor plugin "PulseCamera").
// Why native: Safari can't switch the flash on or run the camera above ~30-60 fps.
// 27 Dec 2026, from the log on QK's iPhone 12 Pro Max: a finger held still for 18 s gave red 40-55 of 255 (green and blue 0),
// because exposure aimed two stops dark and was frozen there, on whichever lens happened to be the "wide" one. A pulse is
// about 1% of the light, less than one step of brightness at that level. So now:
//  1. FINDING: the light is on and every back lens watches. Cover the light; the lens the fingertip lights up most is used.
//  2. SETTING: that lens's brightness is measured and corrected until the red is mid-range, then held fixed.
//  3. READING: every pixel row of the raw picture is averaged (no 8-bit colour conversion, which rounded the pulse away).
// It streams average colours to js/vitals.js, which runs the same tested maths as the web app (js/hr.js). Each batch says
// ready: true only in READING. Install: native/README.md. Not compiled in CI: build and test it on a real iPhone.
import Foundation
import Accelerate
import Capacitor
import AVFoundation
import UIKit

@objc(PulseCameraPlugin)
public class PulseCameraPlugin: CAPPlugin, CAPBridgedPlugin, AVCaptureVideoDataOutputSampleBufferDelegate {
    public let identifier = "PulseCameraPlugin"
    public let jsName = "PulseCamera"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "lock", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlock", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pageEnds", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "retune", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "torchLevel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keepAwake", returnType: CAPPluginReturnPromise)
    ]

    /// { on: Bool }: keep the screen from locking during camera sessions (a set, a test, the one-minute body map).
    /// The web Wake Lock isn't reliable in the app's web view, and iOS auto-lock (30 s on many phones) stopped the
    /// camera mid-map (QK, 2026-12-10). Turned off again when the session ends.
    @objc func keepAwake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? true
        DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = on; call.resolve(["on": on]) }
    }

    // MARK: Lenses and stages

    private final class Lens {
        let device: AVCaptureDevice, name: String
        let output = AVCaptureVideoDataOutput()
        var r = 0.0, g = 0.0, b = 0.0, frames = 0, coveredSince: Double?, covered = false
        init(_ d: AVCaptureDevice) {
            device = d
            name = d.deviceType == .builtInUltraWideCamera ? "ultrawide" : d.deviceType == .builtInTelephotoCamera ? "tele" : "wide"
        }
        /// Light reaching the lens: the red level undone for shutter time and sensitivity, so lenses can be compared.
        var light: Double { PulseCameraPlugin.linear(r) / max(1e-9, device.exposureDuration.seconds * Double(device.iso)) }
    }
    private enum Stage: String { case off, finding, setting, reading }

    // All [J] judgement, from the levels in QK's phone log and the rounding test in tests/pulse-dark.test.mjs.
    /// "iPhone13,4" and the like: JavaScript picks the drawing of the cameras from it.
    private static let model: String = { var u = utsname(); uname(&u); return withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix { $0 != 0 }, as: UTF8.self) } }()
    private static let base = 60.0, near = 40.0...90.0   // where the climb starts: well inside the camera's straight part
    private static let top = 170.0                       // never chosen above this (a harder press can still lift it a little)
    private static let keepFor = 0.6, chooseAfter = 0.4, lostSetting = 0.8, lostReading = 3.0

    static func linear(_ v: Double) -> Double { pow(max(0, v) / 255, 2.2) }
    /// A fingertip lit from inside is red with almost no green or blue. Looser once it is on, so it doesn't flicker.
    static func isCovered(r: Double, g: Double, b: Double, was: Bool) -> Bool {
        let k = was ? 1.6 : 2.2
        return r > (was ? 8 : 12) && r > k * g && r > k * b
    }
    /// The next shutter-time-times-sensitivity to try, given the red level the last one gave.
    static func nextProduct(_ product: Double, red: Double) -> Double {
        let ratio = red >= 250 ? 0.3 : linear(base) / max(linear(red), 1e-5)
        return product * min(6, max(0.2, ratio))
    }

    /// Has the picture settled after a change of brightness? The new level arrives over many frames, not at once. Judged too
    /// early, a reading began at red 48, red fell to 19 by itself, and the brightness was set again and again (QK's log,
    /// 27 Dec 2026, 20:28). So: red within 3% over the last 0.12 s. A hand that never holds still is not waited for. [J]
    struct Steady {
        private var first: Double?, last: [(t: Double, r: Double)] = [], done = false
        mutating func feed(_ t: Double, _ r: Double) -> Bool {
            if done { return true }
            let t0 = first ?? t; first = t0
            last.append((t, r)); last.removeAll { $0.t < t - 0.12 }
            let lo = last.map { $0.r }.min() ?? r, hi = last.map { $0.r }.max() ?? r
            done = t - t0 >= 0.75 || (t - t0 >= 0.2 && hi - lo <= max(1, 0.03 * hi))
            return done
        }
    }

    private let queue = DispatchQueue(label: "com.shredbyqk.pulsecamera")
    private var session: AVCaptureSession?
    private var lenses: [Lens] = []
    private var current: Lens?
    private var torchDevice: AVCaptureDevice?
    private var stage = Stage.off
    private var wantedFps = 60.0, fps = 30.0
    private var scanAt = 0, scanning = false            // looking through the lenses one at a time
    private var run = 0                                // goes up whenever the cameras change, so late timers do nothing
    private var climb: [(light: Double, red: Double)] = [], chosen = false, level = 0.0
    private var product = 0.0, tries = 0, steady = Steady(), busy = false, maxed = false
    private var uncoveredSince: Double?, offLevelSince: Double?
    // Samples are batched and sent to JavaScript every ~100 ms (sending every frame at 120 fps would flood the bridge).
    private var bt: [Double] = [], br: [Double] = [], bg: [Double] = [], bb: [Double] = []
    private var lastEmit = CACurrentMediaTime()

    // MARK: Calls from JavaScript

    // The page that asked for the check is gone (ended by iOS, or loaded again), so nothing would ever call stop: the light and
    // the cameras go off here (27 Dec 2026).
    private var pageGone: NSObjectProtocol?
    public override func load() {
        pageGone = NotificationCenter.default.addObserver(forName: PageWatch.gone, object: nil, queue: nil) { [weak self] _ in
            guard let self = self else { return }
            self.queue.async { if self.stage != .off { self.shutDown() } }
        }
    }
    deinit { if let p = pageGone { NotificationCenter.default.removeObserver(p) } }

    /// When iOS ended the app's page since the last time this was asked: times in ms. For js/cut-off.js.
    @objc func pageEnds(_ call: CAPPluginCall) { call.resolve(["ends": PageWatch.takeEnds().map { ["at": $0] }]) }

    @objc func start(_ call: CAPPluginCall) {
        let wanted = call.getDouble("fps") ?? 60
        AVCaptureDevice.requestAccess(for: .video) { granted in
            guard granted else { call.reject("Camera permission denied"); return }
            self.queue.async {
                self.wantedFps = wanted; self.scanAt = 0
                self.openFinding()
                guard self.stage == .finding else { call.reject("Camera setup failed"); return }
                self.holdScreen(true)
                call.resolve(["fps": wanted, "torch": self.torchDevice?.torchMode == .on, "auto": true, "lenses": Self.backLenses().count, "model": Self.model])
            }
        }
    }
    // The plugin sets and holds the brightness itself now; these stay so older app code keeps working.
    @objc func lock(_ call: CAPPluginCall) { call.resolve() }
    @objc func unlock(_ call: CAPPluginCall) { call.resolve() }
    @objc func torchLevel(_ call: CAPPluginCall) { queue.async { call.resolve(["torchLevel": Double(self.torchDevice?.torchLevel ?? 0)]) } }

    @objc func stop(_ call: CAPPluginCall) { queue.async { self.shutDown(); call.resolve() } }

    // The screen locking itself (30 s on many phones) stops the cameras, so it stays on during a check (27 Dec 2026: it did
    // not before, which could end a one-minute reading). A call or another app also stops them: carry on when they come back.
    private var wasIdleOff: Bool?, comeback: NSObjectProtocol?
    private func holdScreen(_ on: Bool) {
        DispatchQueue.main.async {
            if on {
                if self.wasIdleOff == nil { self.wasIdleOff = UIApplication.shared.isIdleTimerDisabled }
                UIApplication.shared.isIdleTimerDisabled = true
                if self.comeback == nil {
                    self.comeback = NotificationCenter.default.addObserver(forName: .AVCaptureSessionInterruptionEnded, object: nil, queue: nil) { n in
                        self.queue.async { if self.stage != .off, (n.object as? AVCaptureSession) === self.session { self.openFinding() } }
                    }
                }
            } else {
                if let was = self.wasIdleOff { UIApplication.shared.isIdleTimerDisabled = was; self.wasIdleOff = nil }
                if let c = self.comeback { NotificationCenter.default.removeObserver(c); self.comeback = nil }
            }
        }
    }

    private func shutDown() {
        stage = .off
        holdScreen(false)
        close()
        Self.backLenses().forEach(restoreAuto)  // leave the cameras as other features (form check, photos) expect them
    }

    // MARK: Opening the cameras

    private static func backLenses() -> [AVCaptureDevice] {
        AVCaptureDevice.DiscoverySession(deviceTypes: [.builtInWideAngleCamera, .builtInUltraWideCamera, .builtInTelephotoCamera], mediaType: .video, position: .back).devices
    }

    private func close() {
        run += 1
        setTorch(on: false)
        session?.stopRunning()
        session = nil; lenses = []; current = nil; busy = false; steady = Steady()
        uncoveredSince = nil; offLevelSince = nil
    }

    private static func eightBit(_ f: AVCaptureDevice.Format) -> Bool {
        CMFormatDescriptionGetMediaSubType(f.formatDescription) == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange
    }
    private static func pixels(_ f: AVCaptureDevice.Format) -> Int {
        let d = CMVideoFormatDescriptionGetDimensions(f.formatDescription); return Int(d.width) * Int(d.height)
    }
    // The highest frame rate up to `wanted`, then the smallest picture.
    private static func pickFormat(_ dev: AVCaptureDevice, wanted: Double, multi: Bool) -> (AVCaptureDevice.Format, Double)? {
        var best: AVCaptureDevice.Format?, bestRate = 0.0
        for f in dev.formats where eightBit(f) && (!multi || f.isMultiCamSupported) {
            let rate = min(f.videoSupportedFrameRateRanges.map { $0.maxFrameRate }.max() ?? 0, wanted)
            // Three lenses at once cost twice what a 12 Pro Max allows in the ordinary format (2.06 of 1) and 0.75 in a binned
            // one (sensor cells joined), measured on the phone.
            let cost = { (x: AVCaptureDevice.Format) in pixels(x) + (multi && !x.isVideoBinned ? 1 << 30 : 0) }
            if rate > bestRate || (rate == bestRate && best != nil && cost(f) < cost(best!)) { best = f; bestRate = rate }
        }
        guard let f = best, bestRate > 0 else { return nil }
        return (f, bestRate)
    }

    private func setFormat(_ dev: AVCaptureDevice, _ format: AVCaptureDevice.Format, _ rate: Double) throws {
        try dev.lockForConfiguration(); defer { dev.unlockForConfiguration() }
        dev.activeFormat = format
        // The format's own frame duration at its top rate: a duration outside its range is an exception that closes the app.
        if let range = format.videoSupportedFrameRateRanges.first(where: { $0.maxFrameRate >= rate }) {
            let d = rate >= range.maxFrameRate ? range.minFrameDuration : CMTime(value: 1, timescale: CMTimeScale(rate))
            dev.activeVideoMinFrameDuration = d; dev.activeVideoMaxFrameDuration = d
        }
        if format.isVideoHDRSupported { dev.automaticallyAdjustsVideoHDREnabled = false; dev.isVideoHDREnabled = false }
    }

    private func prepareOutput(_ lens: Lens) {
        lens.output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
        lens.output.alwaysDiscardsLateVideoFrames = true
        lens.output.setSampleBufferDelegate(self, queue: queue)
    }

    // One session with all these lenses in it, or nil if this phone can't run them together.
    private func multi(_ devs: [AVCaptureDevice]) -> (AVCaptureSession, [Lens])? {
        guard devs.count > 1, AVCaptureMultiCamSession.isMultiCamSupported else { return nil }
        let s = AVCaptureMultiCamSession(), ls = devs.map(Lens.init)
        s.beginConfiguration()
        var ok = true
        for l in ls {
            guard let (f, rate) = Self.pickFormat(l.device, wanted: 20, multi: true), (try? setFormat(l.device, f, rate)) != nil,
                  let input = try? AVCaptureDeviceInput(device: l.device), s.canAddInput(input) else { ok = false; break }
            s.addInputWithNoConnections(input)
            prepareOutput(l)
            guard s.canAddOutput(l.output) else { ok = false; break }
            s.addOutputWithNoConnections(l.output)
            let c = AVCaptureConnection(inputPorts: input.ports(for: .video, sourceDeviceType: l.device.deviceType, sourceDevicePosition: .back), output: l.output)
            guard s.canAddConnection(c) else { ok = false; break }
            s.addConnection(c)
        }
        s.commitConfiguration()
        if !ok || s.hardwareCost > 1 { return nil }
        return (s, ls)
    }

    private func single(_ dev: AVCaptureDevice, wanted: Double) -> (AVCaptureSession, [Lens])? {
        let s = AVCaptureSession(), l = Lens(dev)
        s.beginConfiguration(); defer { s.commitConfiguration() }
        s.sessionPreset = .inputPriority
        guard let input = try? AVCaptureDeviceInput(device: dev), s.canAddInput(input) else { return nil }
        s.addInput(input); prepareOutput(l)
        guard s.canAddOutput(l.output) else { return nil }
        s.addOutput(l.output)
        guard let (f, rate) = Self.pickFormat(dev, wanted: wanted, multi: false), (try? setFormat(dev, f, rate)) != nil else { return nil }
        fps = rate
        return (s, [l])
    }

    /// Light on, every back lens watching for a fingertip. `skipping`: lenses that sent no picture last time.
    private func openFinding(skipping: Set<String> = []) {
        close()
        let all = Self.backLenses().filter { !skipping.contains(Lens($0).name) }
        let wide = all.first { $0.deviceType == .builtInWideAngleCamera } ?? all.first
        let sets = [all, all.filter { $0.deviceType != .builtInTelephotoCamera }]
        var made: (AVCaptureSession, [Lens])?
        for set in sets where made == nil { made = multi(set) }
        // Phones that can't run them together look through the lenses one after another, main lens first.
        scanning = made == nil && all.count > 1
        if made == nil, let w = wide { made = single(scanning ? ([w] + all.filter { $0 != w })[scanAt % all.count] : w, wanted: 30) }
        guard let (s, ls) = made else { stage = .off; return }
        session = s; lenses = ls; stage = .finding
        ls.forEach { prepareForFinding($0.device) }
        s.startRunning()
        torchDevice = ls.first { $0.device.hasTorch }?.device
        torchOn()
        let mine = run
        if scanning {
            queue.asyncAfter(deadline: .now() + 0.9) {
                guard self.run == mine, self.stage == .finding, self.lenses.first?.covered != true else { return }
                self.scanAt += 1; self.flush(); self.openFinding()
            }
            return
        }
        // A lens that sends nothing (seen by others with the light on) is left out rather than waited for.
        queue.asyncAfter(deadline: .now() + 2) {
            guard self.run == mine, self.stage == .finding, self.lenses.count > 1 else { return }
            let dead = Set(self.lenses.filter { $0.frames == 0 }.map { $0.name })
            if !dead.isEmpty && dead.count < self.lenses.count { self.openFinding(skipping: skipping.union(dead)) }
            else if !dead.isEmpty { self.openFinding(skipping: ["ultrawide", "tele"]) }
        }
    }

    /// The chosen lens on its own, at the speed the reading needs, with the brightness set for this fingertip.
    private func openReading(_ dev: AVCaptureDevice, wanted: Double) {
        close()
        guard let (s, ls) = single(dev, wanted: wanted) else { openFinding(); return }
        session = s; lenses = ls; current = ls[0]; stage = .setting
        product = 0; newLevel()
        prepareForFinding(dev)
        s.startRunning()
        torchDevice = dev.hasTorch ? dev : Self.backLenses().first { $0.hasTorch }
        torchOn()
    }

    // Automatic exposure while looking; white balance fixed for the light (automatic white balance treats an all-red
    // fingertip as a colour cast and pulls green and blue up), focus fixed.
    private func prepareForFinding(_ dev: AVCaptureDevice) {
        guard (try? dev.lockForConfiguration()) != nil else { return }
        defer { dev.unlockForConfiguration() }
        if dev.isExposureModeSupported(.continuousAutoExposure) { dev.exposureMode = .continuousAutoExposure }
        dev.setExposureTargetBias(max(dev.minExposureTargetBias, -1), completionHandler: nil)
        if dev.isLockingWhiteBalanceWithCustomDeviceGainsSupported {
            let g = dev.deviceWhiteBalanceGains(for: AVCaptureDevice.WhiteBalanceTemperatureAndTintValues(temperature: 5500, tint: 0))
            let top = dev.maxWhiteBalanceGain, clamp = { (v: Float) -> Float in min(max(v.isFinite ? v : 1, 1), top) }  // out of range closes the app
            dev.setWhiteBalanceModeLocked(with: AVCaptureDevice.WhiteBalanceGains(redGain: clamp(g.redGain), greenGain: clamp(g.greenGain), blueGain: clamp(g.blueGain)), completionHandler: nil)
        } else if dev.isWhiteBalanceModeSupported(.locked) { dev.whiteBalanceMode = .locked }
        if dev.isFocusModeSupported(.locked) { dev.focusMode = .locked }
    }

    private func restoreAuto(_ dev: AVCaptureDevice) {
        guard (try? dev.lockForConfiguration()) != nil else { return }
        defer { dev.unlockForConfiguration() }
        if dev.isExposureModeSupported(.continuousAutoExposure) { dev.exposureMode = .continuousAutoExposure }
        dev.setExposureTargetBias(0, completionHandler: nil)
        if dev.isWhiteBalanceModeSupported(.continuousAutoWhiteBalance) { dev.whiteBalanceMode = .continuousAutoWhiteBalance }
        if dev.isFocusModeSupported(.continuousAutoFocus) { dev.focusMode = .continuousAutoFocus }
    }

    // The torch is sometimes not ready the instant the camera starts: try for about a second.
    private func torchOn() { for _ in 0..<8 { if setTorch(on: true) { return }; Thread.sleep(forTimeInterval: 0.15) } }

    @discardableResult
    private func setTorch(on: Bool) -> Bool {
        guard let dev = torchDevice, dev.hasTorch, !on || dev.isTorchAvailable, (try? dev.lockForConfiguration()) != nil else { return false }
        defer { dev.unlockForConfiguration() }
        if on { try? dev.setTorchModeOn(level: AVCaptureDevice.maxAvailableTorchLevel) } else { dev.torchMode = .off }
        return on && dev.torchMode == .on
    }

    // MARK: Setting the brightness

    private func applyExposure(_ dev: AVCaptureDevice) {
        guard dev.isExposureModeSupported(.custom), (try? dev.lockForConfiguration()) != nil else { maxed = true; return }
        defer { dev.unlockForConfiguration() }
        let f = dev.activeFormat, longest = min(0.9 / fps, f.maxExposureDuration.seconds), shortest = f.minExposureDuration.seconds
        // A value outside the range closes the app, and just after a change of format the phone still applies the old format's
        // range (seen on the 12 Pro Max): stay inside what every format of this lens allows.
        let lo = Double(dev.formats.map { $0.minISO }.max() ?? f.minISO) * 1.01, hi = Double(dev.formats.map { $0.maxISO }.min() ?? f.maxISO) * 0.98
        let secs = min(longest, max(shortest * 1.01, product / lo)), iso = min(hi, max(lo, product / secs))
        maxed = product > longest * hi
        product = secs * iso
        busy = true
        let mine = run
        dev.setExposureModeCustom(duration: CMTime(seconds: secs, preferredTimescale: 1_000_000_000), iso: Float(iso)) { _ in
            self.queue.async { if self.run == mine { self.busy = false; self.steady = Steady() } }
        }
    }

    // QK's second log, 27 Dec 2026: a bright, still finger (red 204 to 207 for 43 s) and no pulse. Near its top the phone's own
    // picture processing flattens red, and the pulse with it. So the level is found by trying: from a dim start the light is
    // raised in steps, and the brightest step at which red still rises in full with the light is used.
    private func setBrightness(_ l: Lens) {
        guard !busy else { return }
        if product == 0 { product = l.device.exposureDuration.seconds * Double(l.device.iso) }
        if chosen { level = l.r; start(l); return }
        if climb.isEmpty && !Self.near.contains(l.r) && tries < 10 && !(maxed && l.r < Self.base) {
            tries += 1; product = Self.nextProduct(product, red: l.r); applyExposure(l.device); return
        }
        climb.append((product, l.r))
        let rise = Self.rises(climb), best = rise.max() ?? 0
        if climb.count < 8 && l.r < 215 && !maxed && (rise.count < 2 || rise.last! >= 0.6 * best) { product *= 1.4; applyExposure(l.device); return }
        product = climb[Self.pick(climb)].light; chosen = true
        applyExposure(l.device)
    }
    private func start(_ l: Lens) {
        flush(); stage = .reading; offLevelSince = nil
        notifyListeners("light", data: ["lens": l.name, "red": level, "fps": fps, "iso": Double(l.device.iso), "shutter": l.device.exposureDuration.seconds, "climb": climb.map { [$0.light, $0.red] }])
        DispatchQueue.main.async { UIImpactFeedbackGenerator(style: .light).impactOccurred() }  // felt, as the finger is out of sight
    }
    /// How much red rose for each step of light: 1 / 2.2 when the picture is straight, near 0 when it is flattened.
    static func rises(_ c: [(light: Double, red: Double)]) -> [Double] {
        zip(c, c.dropFirst()).map { a, b in b.light > a.light * 1.01 ? log(max(b.red, 1) / max(a.red, 1)) / log(b.light / a.light) : 0 }
    }
    static func pick(_ c: [(light: Double, red: Double)]) -> Int {
        let rise = rises(c), best = rise.max() ?? 0; var at = 0
        for k in rise.indices {
            if c[k + 1].red > top { break }
            if rise[k] < 0.8 * best { return max(0, k - 1) }  // it flattens here: one clear step below the edge
            at = k + 1
        }
        return at
    }
    private func newLevel() { steady = Steady(); tries = 0; maxed = false; climb = []; chosen = false; level = 0 }

    /// No pulse after a while: JavaScript asks for the picture darker or brighter than now (scale 0.5 = half the light).
    @objc func retune(_ call: CAPPluginCall) {
        let k = min(4, max(0.1, call.getDouble("scale") ?? 0.5))
        queue.async {
            if self.stage == .reading, let l = self.lenses.first { self.flush(); self.stage = .setting; self.product *= k; self.chosen = true; self.applyExposure(l.device) }
            call.resolve()
        }
    }

    // MARK: Frames

    // Average red, green and blue of the middle of the picture, from the raw brightness and colour planes. Unlike the usual
    // converted picture nothing is rounded or cut off at 0, so a change of a small part of one step still shows.
    static func average(_ pb: CVPixelBuffer) -> (r: Double, g: Double, b: Double)? {
        CVPixelBufferLockBaseAddress(pb, .readOnly); defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
        guard CVPixelBufferGetPlaneCount(pb) == 2, let yb = CVPixelBufferGetBaseAddressOfPlane(pb, 0), let cb = CVPixelBufferGetBaseAddressOfPlane(pb, 1) else { return nil }
        let w = CVPixelBufferGetWidth(pb) / 2 & ~1, h = CVPixelBufferGetHeight(pb), x0 = CVPixelBufferGetWidth(pb) / 4 & ~1
        let yr = CVPixelBufferGetBytesPerRowOfPlane(pb, 0), cr = CVPixelBufferGetBytesPerRowOfPlane(pb, 1), step = max(2, h / 240 * 2)
        var buf = [Float](repeating: 0, count: w), y = 0.0, u = 0.0, v = 0.0, n = 0.0, m: Float = 0, row = h / 4 & ~1
        guard w >= 8 else { return nil }
        while row < h * 3 / 4 {
            vDSP_vfltu8(yb.assumingMemoryBound(to: UInt8.self) + row * yr + x0, 1, &buf, 1, vDSP_Length(w)); vDSP_meanv(buf, 1, &m, vDSP_Length(w)); y += Double(m)
            let c = cb.assumingMemoryBound(to: UInt8.self) + row / 2 * cr + x0
            vDSP_vfltu8(c, 2, &buf, 1, vDSP_Length(w / 2)); vDSP_meanv(buf, 1, &m, vDSP_Length(w / 2)); u += Double(m)
            vDSP_vfltu8(c + 1, 2, &buf, 1, vDSP_Length(w / 2)); vDSP_meanv(buf, 1, &m, vDSP_Length(w / 2)); v += Double(m)
            n += 1; row += step
        }
        y /= n; u = u / n - 128; v = v / n - 128
        let hd = (CVBufferCopyAttachment(pb, kCVImageBufferYCbCrMatrixKey, nil) as? String) == (kCVImageBufferYCbCrMatrix_ITU_R_709_2 as String)
        return hd ? (y + 1.5748 * v, y - 0.1873 * u - 0.4681 * v, y + 1.8556 * u) : (y + 1.402 * v, y - 0.3441 * u - 0.7141 * v, y + 1.772 * u)
    }

    public func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard stage != .off, let l = lenses.first(where: { $0.output === output }), let pb = CMSampleBufferGetImageBuffer(sampleBuffer), let c = Self.average(pb) else { return }
        let t = CMSampleBufferGetPresentationTimeStamp(sampleBuffer).seconds
        l.r = c.r; l.g = c.g; l.b = c.b; l.frames += 1
        l.covered = Self.isCovered(r: c.r, g: c.g, b: c.b, was: l.covered)
        l.coveredSince = l.covered ? l.coveredSince ?? t : nil
        switch stage {
        case .finding:
            let on = lenses.filter { $0.covered }
            if l === (on.max { $0.light < $1.light } ?? lenses[0]) { push(t, l) }
            if let best = on.filter({ t - ($0.coveredSince ?? t) >= Self.chooseAfter }).max(by: { $0.light < $1.light }) { flush(); openReading(best.device, wanted: wantedFps); return }
        case .setting:
            push(t, l)
            if !busy && !steady.feed(t, l.r) { break }  // the light is still changing
            if !l.covered && l.r < 245 { uncoveredSince = uncoveredSince ?? t } else { uncoveredSince = nil }
            if let u = uncoveredSince { if t - u > Self.lostSetting { flush(); openFinding(); return } } else { setBrightness(l) }
        case .reading:
            push(t, l)
            uncoveredSince = l.covered ? nil : uncoveredSince ?? t
            if let u = uncoveredSince, t - u > Self.lostReading { flush(); openFinding(); return }
            // Pressed much harder or softer than when the level was set: find the level again.
            offLevelSince = !l.covered || (l.r > 0.45 * level && l.r < 1.35 * level) || (maxed && l.r < level) ? nil : offLevelSince ?? t
            if let o = offLevelSince, t - o > Self.keepFor { flush(); stage = .setting; newLevel() }
        case .off: break
        }
        if CACurrentMediaTime() - lastEmit > 0.1 { flush() }
    }

    private func push(_ t: Double, _ l: Lens) { current = l; bt.append(t); br.append(l.r); bg.append(l.g); bb.append(l.b) }
    private func flush() {
        lastEmit = CACurrentMediaTime()
        guard !bt.isEmpty else { return }
        notifyListeners("samples", data: ["t": bt, "r": br, "g": bg, "b": bb, "ready": stage == .reading, "covered": current?.covered ?? false, "lens": current?.name ?? ""])
        bt = []; br = []; bg = []; bb = []
    }
}
