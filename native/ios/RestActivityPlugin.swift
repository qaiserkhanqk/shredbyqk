// Lock-screen and Dynamic Island rest timer (ActivityKit Live Activity, iOS 16.2+), like Hevy and Strong.
// JS (js/restactivity.js) calls start when a rest starts, update on +15 s, and end when the rest is skipped or over,
// or the workout ends. The countdown itself is drawn by the RestTimer widget extension from the end time, so it keeps
// going with the app asleep. Older iOS, or Live Activities turned off in Settings: every call resolves quietly with
// { started: false } and the app's own timer and the "Rest over" notification carry on as before.
import Capacitor
import Foundation
#if canImport(ActivityKit)
import ActivityKit
#endif

@objc(RestActivityPlugin)
public class RestActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RestActivityPlugin"
    public let jsName = "RestActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise),
    ]

    /// → { available: Bool }: iOS 16.2+ and Live Activities allowed for Shred in Settings.
    @objc func isAvailable(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) { call.resolve(["available": ActivityAuthorizationInfo().areActivitiesEnabled]); return }
        #endif
        call.resolve(["available": false])
    }

    /// { endsAt: ms since 1970, exerciseName, nextSetText } → { started: Bool }. Ends any rest still showing first.
    @objc func start(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            guard ActivityAuthorizationInfo().areActivitiesEnabled, let endsAt = call.getDouble("endsAt") else {
                call.resolve(["started": false]); return
            }
            let name = call.getString("exerciseName") ?? "Rest", next = call.getString("nextSetText") ?? ""
            Task {
                await Self.endAll()
                let now = Date(), end = Date(timeIntervalSince1970: endsAt / 1000)
                let state = RestTimerAttributes.ContentState(startedAt: now, endsAt: end, nextSet: next)
                do {
                    _ = try Activity.request(attributes: RestTimerAttributes(exerciseName: name),
                                             content: ActivityContent(state: state, staleDate: max(end, now)), pushType: nil)
                    call.resolve(["started": true])
                } catch {
                    call.resolve(["started": false, "reason": error.localizedDescription])
                }
            }
            return
        }
        #endif
        call.resolve(["started": false])
    }

    /// { endsAt, nextSetText? } → { updated: Bool }: a new end time (+15 s), same activity.
    @objc func update(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            guard let endsAt = call.getDouble("endsAt") else { call.resolve(["updated": false]); return }
            let next = call.getString("nextSetText")
            Task {
                let end = Date(timeIntervalSince1970: endsAt / 1000), list = Activity<RestTimerAttributes>.activities
                for a in list {
                    let old = a.content.state
                    let state = RestTimerAttributes.ContentState(startedAt: old.startedAt, endsAt: end, nextSet: next ?? old.nextSet)
                    await a.update(ActivityContent(state: state, staleDate: max(end, Date())))
                }
                call.resolve(["updated": !list.isEmpty])
            }
            return
        }
        #endif
        call.resolve(["updated": false])
    }

    /// Removes the rest timer from the lock screen and the Dynamic Island now.
    @objc func end(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) { Task { await Self.endAll(); call.resolve() }; return }
        #endif
        call.resolve()
    }

    #if canImport(ActivityKit)
    @available(iOS 16.2, *)
    private static func endAll() async {
        for a in Activity<RestTimerAttributes>.activities { await a.end(nil, dismissalPolicy: .immediate) }
    }
    #endif
}
