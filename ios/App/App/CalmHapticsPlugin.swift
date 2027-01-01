// Peace: the gentle vibration that goes with each breath (js/sukoon.js FEEL). iPhone web views have no navigator.vibrate.
// A comfort cue only. A device with no vibration part (an iPad) plays nothing and reports nothing.
import Capacitor
import UIKit

@objc(CalmHapticsPlugin)
public class CalmHapticsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CalmHapticsPlugin"
    public let jsName = "CalmHaptics"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise),
                                                   CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)]
    private var waiting: [DispatchWorkItem] = []  // main thread only

    /// { pulses: [{ at: ms from now, soft: 0 to 1 }] }. A new call replaces what is still waiting.
    @objc func play(_ call: CAPPluginCall) {
        let pulses = (call.getArray("pulses") ?? []).compactMap { $0 as? JSObject }.prefix(8).map { p in
            (at: Self.number(p["at"]), soft: Self.number(p["soft"]))
        }
        DispatchQueue.main.async {
            self.clear()
            let tap = UIImpactFeedbackGenerator(style: .soft); tap.prepare()
            for p in pulses {
                let item = DispatchWorkItem { tap.impactOccurred(intensity: CGFloat(min(1, max(0, p.soft)))); tap.prepare() }
                self.waiting.append(item)
                DispatchQueue.main.asyncAfter(deadline: .now() + min(20, max(0, p.at / 1000)), execute: item)
            }
            call.resolve()
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.clear(); call.resolve() }
    }

    private func clear() { waiting.forEach { $0.cancel() }; waiting = [] }
    private static func number(_ v: Any?) -> Double { (v as? NSNumber)?.doubleValue ?? 0 }
}
