// Phone ↔ watch: the plan comes from the phone; operations go back and are acknowledged. Uses WatchConnectivity's
// queued transferUserInfo, which is delivered in order and survives the phone being away, and sendMessage only for
// live updates while both are reachable. Live heart rate (with permission) from an HKWorkoutSession.
import Foundation
import WatchConnectivity
import HealthKit
import WatchKit

@MainActor
final class WatchSession: NSObject, ObservableObject, WCSessionDelegate {
    @Published var plan: Plan?
    @Published var state = WorkoutState()
    @Published var heartRate: Int? = nil
    @Published var linked = false
    let store = OpStore()
    private let health = HKHealthStore()
    private var hkSession: HKWorkoutSession?
    private var builder: HKLiveWorkoutBuilder?

    override init() {
        super.init()
        if let d = UserDefaults.standard.data(forKey: "plan"), let p = try? JSONDecoder().decode(Plan.self, from: d) { plan = p }
        refresh()
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
    }

    // MARK: actions (each one tap, each one operation)
    func start() {
        guard let p = plan else { return }
        _ = store.make(p.account, p.workoutId, "start") { $0.name = p.name; $0.unit = p.unit }
        for e in p.exercises { _ = store.make(p.account, p.workoutId, "addExercise") { $0.exId = e.exId; $0.key = e.key; $0.name = e.name } }
        startHeartRate(); push()
    }
    func logSet(_ e: PlanExercise, kgShown: Double?, reps: Int) {
        guard let p = plan else { return }
        let kg = kgShown.map { Units.toKg($0, p.unit) }
        _ = store.make(p.account, p.workoutId, "logSet") { $0.exId = e.exId; $0.setId = UUID().uuidString; $0.kg = kg; $0.reps = reps }
        let deadline = Date().addingTimeInterval(TimeInterval(p.restSeconds)).timeIntervalSince1970 * 1000
        _ = store.make(p.account, p.workoutId, "rest") { $0.deadline = deadline }
        WKInterfaceDevice.current().play(.success); push()
    }
    func undoLast() {
        guard let p = plan, let last = state.sets.last else { return }
        _ = store.make(p.account, p.workoutId, "deleteSet") { $0.setId = last.id }; push()
    }
    func addRest(_ seconds: Int) {
        guard let p = plan, let d = state.restDeadline else { return }
        _ = store.make(p.account, p.workoutId, "rest") { $0.deadline = d + Double(seconds) * 1000 }; push()
    }
    func swap(_ e: PlanExercise, to name: String) { guard let p = plan else { return }; _ = store.make(p.account, p.workoutId, "swapExercise") { $0.exId = e.exId; $0.key = name; $0.name = name }; push() }
    func pause() { guard let p = plan else { return }; _ = store.make(p.account, p.workoutId, state.status == "paused" ? "resume" : "pause"); push() }
    func finish() { guard let p = plan else { return }; _ = store.make(p.account, p.workoutId, "finish"); stopHeartRate(); push() }

    func lastFor(_ e: PlanExercise) -> LoggedSet? { state.sets.last { $0.exId == e.exId } }
    func doneCount(_ e: PlanExercise) -> Int { state.sets.filter { $0.exId == e.exId }.count }

    private func refresh() { if let p = plan { state = Replay.build(store.log, workoutId: p.workoutId) } }

    /// Send everything not yet acknowledged. Queued delivery works with the phone away; it arrives on reconnect.
    private func push() {
        refresh()
        let pending = store.pending
        guard !pending.isEmpty, WCSession.isSupported(), WCSession.default.activationState == .activated,
              let data = try? JSONEncoder().encode(pending) else { return }
        WCSession.default.transferUserInfo(["ops": data])
    }

    // MARK: WCSessionDelegate
    nonisolated func session(_ s: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        Task { @MainActor in self.linked = state == .activated; self.push() }
    }
    nonisolated func session(_ s: WCSession, didReceiveUserInfo info: [String: Any] = [:]) { Task { @MainActor in self.handle(info) } }
    nonisolated func session(_ s: WCSession, didReceiveMessage message: [String: Any]) { Task { @MainActor in self.handle(message) } }

    private func handle(_ info: [String: Any]) {
        if let d = info["plan"] as? Data, let p = try? JSONDecoder().decode(Plan.self, from: d) {
            // A new plan never wipes a workout in progress: it is used once the current one is finished.
            if state.status == "none" || state.status == "finished" { plan = p; UserDefaults.standard.set(d, forKey: "plan") }
        }
        if let d = info["ops"] as? Data, let ops = try? JSONDecoder().decode([Op].self, from: d), let p = plan { store.receive(ops, account: p.account) }
        if let ids = info["ack"] as? [String] { store.ack(ids) }
        if info["revoke"] as? Bool == true { store.revoke(); plan = nil; UserDefaults.standard.removeObject(forKey: "plan") }
        refresh()
    }

    // MARK: heart rate, only with permission; manual logging never depends on it
    private func startHeartRate() {
        guard HKHealthStore.isHealthDataAvailable(), let hr = HKQuantityType.quantityType(forIdentifier: .heartRate) else { return }
        health.requestAuthorization(toShare: [HKObjectType.workoutType()], read: [hr]) { [weak self] ok, _ in
            guard ok else { return }
            Task { @MainActor in self?.beginHK() }
        }
    }
    private func beginHK() {
        let cfg = HKWorkoutConfiguration(); cfg.activityType = .traditionalStrengthTraining; cfg.locationType = .indoor
        guard let s = try? HKWorkoutSession(healthStore: health, configuration: cfg) else { return }
        let b = s.associatedWorkoutBuilder(); b.dataSource = HKLiveWorkoutDataSource(healthStore: health, workoutConfiguration: cfg)
        hkSession = s; builder = b
        s.startActivity(with: Date()); b.beginCollection(withStart: Date()) { _, _ in }
        Task { [weak self] in
            while let self, self.hkSession != nil {
                if let hr = HKQuantityType.quantityType(forIdentifier: .heartRate), let q = self.builder?.statistics(for: hr)?.mostRecentQuantity() {
                    self.heartRate = Int(q.doubleValue(for: HKUnit.count().unitDivided(by: .minute())))
                }
                try? await Task.sleep(nanoseconds: 2_000_000_000)
            }
        }
    }
    private func stopHeartRate() {
        hkSession?.end(); builder?.endCollection(withEnd: Date()) { _, _ in }
        // The phone saves the workout to Apple Health with its workoutId, so it is not imported back as a second one.
        builder?.discardWorkout(); hkSession = nil; builder = nil; heartRate = nil
    }
}
