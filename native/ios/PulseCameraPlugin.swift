// Shred by QK · native fingertip pulse camera for iPhone (Capacitor plugin "PulseCamera").
// Why native: Safari can't switch the flash on or run the camera above ~30-60 fps. Here the flash is on,
// the frame rate goes up to what the phone supports (120-240 fps on most recent iPhones, which times each
// heartbeat to ~4-8 ms). White balance and focus are fixed from the start; exposure is frozen once the fingertip settles.
// It streams average colours to js/vitals.js, which runs the same tested maths as the web app (js/hr.js).
// Install: native/README.md. Not compiled in CI: build and test it on a real iPhone.
import Foundation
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

    private let session = AVCaptureSession()
    private let queue = DispatchQueue(label: "com.shredbyqk.pulsecamera")
    private var device: AVCaptureDevice?
    // Samples are batched and sent to JavaScript every ~100 ms (sending every frame at 240 fps would flood the bridge).
    private var bt: [Double] = [], br: [Double] = [], bg: [Double] = [], bb: [Double] = []
    private var lastEmit = CACurrentMediaTime()

    @objc func start(_ call: CAPPluginCall) {
        let wanted = call.getDouble("fps") ?? 60
        AVCaptureDevice.requestAccess(for: .video) { granted in
            guard granted else { call.reject("Camera permission denied"); return }
            self.queue.async {
                do {
                    var fps = try self.configure(wanted: wanted)
                    self.session.startRunning()
                    var torch = self.torchOn()
                    // Some phones can't light the torch at their highest frame rates. 60 fps is still enough for HRV
                    // (js/hr.js HRV_MIN_FPS), and without the torch no fingertip can be seen at all.
                    if !torch && fps > 60 {
                        self.session.stopRunning()
                        fps = try self.configure(wanted: 60)
                        self.session.startRunning()
                        torch = self.torchOn()
                    }
                    self.prepareForFinger(torch: torch)
                    var info: [String: Any] = ["fps": fps, "torch": torch]
                    if let dev = self.device {
                        let d = CMVideoFormatDescriptionGetDimensions(dev.activeFormat.formatDescription)
                        info["width"] = Int(d.width); info["height"] = Int(d.height)
                        info["bias"] = Double(dev.exposureTargetBias)
                        info["wbLocked"] = dev.whiteBalanceMode == .locked
                        info["torchLevel"] = Double(dev.torchLevel)
                    }
                    call.resolve(info)
                } catch {
                    call.reject("Camera setup failed: \(error.localizedDescription)")
                }
            }
        }
    }

    // Freeze exposure on the lit fingertip once the app has seen it for 1.5 s: re-adjustments during a reading look
    // like pulse waves. White balance and focus are already fixed (prepareForFinger).
    @objc func lock(_ call: CAPPluginCall) {
        queue.async {
            if let dev = self.device, (try? dev.lockForConfiguration()) != nil {
                if dev.isExposureModeSupported(.locked) { dev.exposureMode = .locked }
                dev.unlockForConfiguration()
            }
            call.resolve()
        }
    }

    // The fingertip came off and the reading starts over: exposure follows the picture again.
    @objc func unlock(_ call: CAPPluginCall) {
        queue.async { self.prepareForFinger(torch: self.device?.torchMode == .on); call.resolve() }
    }

    // Dim the torch a little (js/vitals.js asks only when the lit fingertip is burnt out, red pinned at the top of the
    // scale, where no pulse can be seen). Likely, not proven, cause of failed readings: needs trying on the phone.
    @objc func torchLevel(_ call: CAPPluginCall) {
        let level = min(max(call.getDouble("level") ?? 1, 0.1), 1)
        queue.async {
            guard let dev = self.device, dev.hasTorch, dev.torchMode == .on, (try? dev.lockForConfiguration()) != nil else {
                call.resolve(["torchLevel": 0]); return
            }
            try? dev.setTorchModeOn(level: min(Float(level), AVCaptureDevice.maxAvailableTorchLevel))
            dev.unlockForConfiguration()
            call.resolve(["torchLevel": Double(dev.torchLevel)])
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        queue.async {
            self.setTorch(on: false)
            self.restoreAuto()  // leave the camera as other features (form check, photos) expect it
            if self.session.isRunning { self.session.stopRunning() }
            self.bt = []; self.br = []; self.bg = []; self.bb = []
            call.resolve()
        }
    }

    private func pixels(_ f: AVCaptureDevice.Format) -> Int {
        let d = CMVideoFormatDescriptionGetDimensions(f.formatDescription)
        return Int(d.width) * Int(d.height)
    }

    // The highest frame rate up to `wanted`, then the smallest picture (less work per frame). Ordinary 8-bit formats
    // only: the 10-bit HDR ones change brightness and colour with the scene.
    private func pickFormat(_ dev: AVCaptureDevice, wanted: Double) -> (AVCaptureDevice.Format, Double)? {
        let eightBit = dev.formats.filter {
            let t = CMFormatDescriptionGetMediaSubType($0.formatDescription)
            return t == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange || t == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
        }
        var best: AVCaptureDevice.Format?
        var bestRate = 0.0
        for f in (eightBit.isEmpty ? dev.formats : eightBit) {
            let maxRate = f.videoSupportedFrameRateRanges.map { $0.maxFrameRate }.max() ?? 0
            let rate = min(maxRate, wanted)
            if rate > bestRate || (rate == bestRate && best != nil && pixels(f) < pixels(best!)) { best = f; bestRate = rate }
        }
        guard let f = best, bestRate > 0 else { return nil }
        return (f, bestRate)
    }

    private func configure(wanted: Double) throws -> Double {
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        session.inputs.forEach { session.removeInput($0) }
        session.outputs.forEach { session.removeOutput($0) }
        session.sessionPreset = .inputPriority  // required to choose the camera format ourselves

        // The main (wide) back camera: the one next to the flash. Never the front camera.
        guard let dev = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) else {
            throw NSError(domain: "PulseCamera", code: 1, userInfo: [NSLocalizedDescriptionKey: "No back camera"])
        }
        device = dev
        let input = try AVCaptureDeviceInput(device: dev)
        guard session.canAddInput(input) else { throw NSError(domain: "PulseCamera", code: 2, userInfo: [NSLocalizedDescriptionKey: "Can't use the camera"]) }
        session.addInput(input)

        let output = AVCaptureVideoDataOutput()
        output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
        output.alwaysDiscardsLateVideoFrames = true
        output.setSampleBufferDelegate(self, queue: queue)
        guard session.canAddOutput(output) else { throw NSError(domain: "PulseCamera", code: 3, userInfo: [NSLocalizedDescriptionKey: "Can't read camera frames"]) }
        session.addOutput(output)

        guard let (format, bestRate) = pickFormat(dev, wanted: wanted) else { return 30 }
        try dev.lockForConfiguration()
        dev.activeFormat = format
        // Use the format's own frame durations: a duration outside its supported range is an exception that closes the app.
        if let range = format.videoSupportedFrameRateRanges.first(where: { $0.maxFrameRate >= bestRate }) {
            let frame = bestRate >= range.maxFrameRate ? range.minFrameDuration : CMTime(value: 1, timescale: CMTimeScale(bestRate))
            dev.activeVideoMinFrameDuration = frame
            dev.activeVideoMaxFrameDuration = frame
        }
        if format.isVideoHDRSupported { dev.automaticallyAdjustsVideoHDREnabled = false; dev.isVideoHDREnabled = false }
        dev.unlockForConfiguration()
        return bestRate
    }

    // The torch is sometimes not ready the instant the camera starts: try for about a second.
    private func torchOn() -> Bool {
        for _ in 0..<8 {
            if setTorch(on: true) { return true }
            Thread.sleep(forTimeInterval: 0.15)
        }
        return false
    }

    @discardableResult
    private func setTorch(on: Bool) -> Bool {
        guard let dev = device, dev.hasTorch, dev.isTorchModeSupported(.on) || !on else { return false }
        if on && !dev.isTorchAvailable { return false }
        do {
            try dev.lockForConfiguration()
            if on { try dev.setTorchModeOn(level: min(1.0, AVCaptureDevice.maxAvailableTorchLevel)) } else { dev.torchMode = .off }
            dev.unlockForConfiguration()
        } catch { return false }
        return on && dev.torchMode == .on
    }

    // Ready for a fingertip (QK's iPhone 12, 2026-12-09: the finger was never recognised). With automatic white balance
    // the camera treats the all-red fingertip as a colour cast and pulls green and blue up, and automatic exposure
    // brightens it to a "normal" picture, which pins red at 255. Together the fingertip came out pale orange and failed
    // the finger check, so exposure was never frozen and no reading began. Now: white balance is fixed for the torch's
    // light from the start, focus is fixed, and exposure still adapts but aims 2 stops darker so red stays below the
    // top of the scale (where the pulse can be seen in it).
    private func prepareForFinger(torch: Bool) {
        guard let dev = device, (try? dev.lockForConfiguration()) != nil else { return }
        defer { dev.unlockForConfiguration() }
        if dev.isExposureModeSupported(.continuousAutoExposure) { dev.exposureMode = .continuousAutoExposure }
        let bias = torch ? max(dev.minExposureTargetBias, -2.0) : 0
        dev.setExposureTargetBias(bias, completionHandler: nil)
        if dev.isLockingWhiteBalanceWithCustomDeviceGainsSupported {
            let g = dev.deviceWhiteBalanceGains(for: AVCaptureDevice.WhiteBalanceTemperatureAndTintValues(temperature: 5500, tint: 0))
            let top = dev.maxWhiteBalanceGain, clamp = { (v: Float) -> Float in min(max(v.isFinite ? v : 1, 1), top) }  // out of range closes the app
            dev.setWhiteBalanceModeLocked(with: AVCaptureDevice.WhiteBalanceGains(redGain: clamp(g.redGain), greenGain: clamp(g.greenGain), blueGain: clamp(g.blueGain)), completionHandler: nil)
        } else if dev.isWhiteBalanceModeSupported(.locked) { dev.whiteBalanceMode = .locked }
        if dev.isFocusModeSupported(.locked) { dev.focusMode = .locked }
    }

    private func restoreAuto() {
        guard let dev = device, (try? dev.lockForConfiguration()) != nil else { return }
        defer { dev.unlockForConfiguration() }
        if dev.isExposureModeSupported(.continuousAutoExposure) { dev.exposureMode = .continuousAutoExposure }
        dev.setExposureTargetBias(0, completionHandler: nil)
        if dev.isWhiteBalanceModeSupported(.continuousAutoWhiteBalance) { dev.whiteBalanceMode = .continuousAutoWhiteBalance }
        if dev.isFocusModeSupported(.continuousAutoFocus) { dev.focusMode = .continuousAutoFocus }
    }

    // Average colour of the centre of each frame, timed by when the camera captured it.
    public func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard let pb = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        CVPixelBufferLockBaseAddress(pb, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(pb)?.assumingMemoryBound(to: UInt8.self) else { return }
        let w = CVPixelBufferGetWidth(pb), h = CVPixelBufferGetHeight(pb), row = CVPixelBufferGetBytesPerRow(pb)
        var r = 0.0, g = 0.0, b = 0.0, n = 0.0
        let step = max(1, min(w, h) / 48)
        var y = h / 4
        while y < h * 3 / 4 {
            var x = w / 4
            while x < w * 3 / 4 {
                let p = base + y * row + x * 4  // BGRA
                b += Double(p[0]); g += Double(p[1]); r += Double(p[2]); n += 1
                x += step
            }
            y += step
        }
        guard n > 0 else { return }
        bt.append(CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sampleBuffer)))
        br.append(r / n); bg.append(g / n); bb.append(b / n)
        let now = CACurrentMediaTime()
        if now - lastEmit > 0.1 {
            notifyListeners("samples", data: ["t": bt, "r": br, "g": bg, "b": bb])
            bt = []; br = []; bg = []; bb = []
            lastEmit = now
        }
    }
}
