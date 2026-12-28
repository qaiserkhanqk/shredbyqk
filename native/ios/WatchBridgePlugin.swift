// Phone side of the watch link (master brief, 13 Dec 2026, phase 1). The web app sends today's plan; operations from
// the watch arrive as "watchOps" events in the shape js/workoutsync.js merges, and the app acknowledges them.
// NOT yet in the Xcode build: it needs the watch target added and signed (see native/watchos/README.md).
import Foundation
import Capacitor
import WatchConnectivity

@objc(WatchBridgePlugin)
public class WatchBridgePlugin: CAPPlugin, CAPBridgedPlugin, WCSessionDelegate {
    public let identifier = "WatchBridgePlugin"
    public let jsName = "WatchBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sendPlan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sendOps", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ack", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "revoke", returnType: CAPPluginReturnPromise),
    ]

    public override func load() { if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() } }

    /// What the watch link can do right now, stated plainly; never "connected" unless the watch app is installed and paired.
    @objc func status(_ call: CAPPluginCall) {
        guard WCSession.isSupported() else { call.resolve(["supported": false]); return }
        let s = WCSession.default
        call.resolve(["supported": true, "paired": s.isPaired, "installed": s.isWatchAppInstalled, "reachable": s.isReachable, "activated": s.activationState == .activated])
    }
    @objc func sendPlan(_ call: CAPPluginCall) {
        guard let json = call.getString("plan"), let data = json.data(using: .utf8), ready() else { call.reject("watch-unavailable"); return }
        WCSession.default.transferUserInfo(["plan": data]); call.resolve(["queued": true])
    }
    @objc func sendOps(_ call: CAPPluginCall) {
        guard let json = call.getString("ops"), let data = json.data(using: .utf8), ready() else { call.reject("watch-unavailable"); return }
        if WCSession.default.isReachable { WCSession.default.sendMessage(["ops": data], replyHandler: nil) { _ in WCSession.default.transferUserInfo(["ops": data]) } }
        else { WCSession.default.transferUserInfo(["ops": data]) }
        call.resolve(["queued": true])
    }
    @objc func ack(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        guard ready() else { call.reject("watch-unavailable"); return }
        WCSession.default.transferUserInfo(["ack": ids]); call.resolve(["queued": true])
    }
    @objc func revoke(_ call: CAPPluginCall) {
        guard ready() else { call.resolve(["queued": false]); return }
        WCSession.default.transferUserInfo(["revoke": true]); call.resolve(["queued": true])
    }
    private func ready() -> Bool { WCSession.isSupported() && WCSession.default.activationState == .activated && WCSession.default.isPaired && WCSession.default.isWatchAppInstalled }

    // MARK: WCSessionDelegate
    public func session(_ s: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {}
    public func sessionDidBecomeInactive(_ s: WCSession) {}
    public func sessionDidDeactivate(_ s: WCSession) { WCSession.default.activate() }
    public func session(_ s: WCSession, didReceiveUserInfo info: [String: Any] = [:]) { forward(info) }
    public func session(_ s: WCSession, didReceiveMessage message: [String: Any]) { forward(message) }
    private func forward(_ info: [String: Any]) {
        guard let d = info["ops"] as? Data, let text = String(data: d, encoding: .utf8) else { return }
        notifyListeners("watchOps", data: ["ops": text], retainUntilConsumed: true)
    }
}
