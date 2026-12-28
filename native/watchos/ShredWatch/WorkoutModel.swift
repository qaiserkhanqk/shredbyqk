// Shred watch app: the same operation contract as js/workoutsync.js, in Swift (master brief, 13 Dec 2026, phase 1).
// Every tap appends an operation with a stable id; the workout is rebuilt from the log, so a repeated or late delivery
// changes nothing. The log is saved to disk on every tap, so a reboot or a crash loses nothing.
import Foundation

struct Op: Codable, Identifiable, Equatable {
    var id: String { opId }
    let opId: String
    let seq: Int
    let at: Double              // ms since 1970, like Date.now() on the phone
    let device: String
    let account: String
    let workoutId: String
    let type: String
    var name: String? = nil
    var unit: String? = nil
    var exId: String? = nil
    var key: String? = nil
    var setId: String? = nil
    var kg: Double? = nil
    var reps: Int? = nil
    var field: String? = nil
    var value: Double? = nil
    var deadline: Double? = nil
    var clear: Bool? = nil
}

/// One planned exercise as the phone sends it: what to do, and the last comparable working set.
struct PlanExercise: Codable, Identifiable, Equatable {
    var id: String { exId }
    let exId: String
    let key: String
    let name: String
    let sets: Int
    let reps: Int
    let kg: Double?
    let lastKg: Double?
    let lastReps: Int?
    let swaps: [String]?
}

struct Plan: Codable, Equatable {
    let account: String
    let workoutId: String
    let name: String
    let unit: String            // "kg" or "lb"
    let restSeconds: Int
    let exercises: [PlanExercise]
}

struct LoggedSet: Identifiable, Equatable { let id: String; let exId: String; var kg: Double?; var reps: Int?; let at: Double }

/// The workout as rebuilt from the log (mirrors replay() in js/workoutsync.js for the fields the watch shows).
struct WorkoutState: Equatable {
    var status = "none"         // none | active | paused | finished
    var sets: [LoggedSet] = []
    var restDeadline: Double? = nil
    var swapped: [String: String] = [:]   // exId → new name
}

enum Replay {
    static func build(_ log: [Op], workoutId: String) -> WorkoutState {
        var st = WorkoutState(), deleted = Set<String>(), stamp: [String: (Int, String)] = [:]
        let ops = log.filter { $0.workoutId == workoutId }.sorted { ($0.seq, $0.device, $0.opId) < ($1.seq, $1.device, $1.opId) }
        for o in ops {
            switch o.type {
            case "start": if st.status == "none" { st.status = "active" }
            case "logSet":
                guard let sid = o.setId, !deleted.contains(sid) else { break }
                if let i = st.sets.firstIndex(where: { $0.id == sid }) {
                    // A second record of the same set (15 Dec 2026 audit): later stamp wins per field, as for an edit.
                    // The phone keeps the losing value as a conflict (js/workoutsync.js); the watch only shows the winner.
                    for f in ["kg", "reps"] {
                        let k = "\(sid):\(f)"
                        if let p = stamp[k], (p.0, p.1) > (o.seq, o.device) { continue }
                        stamp[k] = (o.seq, o.device)
                        if f == "kg" { st.sets[i].kg = o.kg } else { st.sets[i].reps = o.reps }
                    }
                } else {
                    st.sets.append(LoggedSet(id: sid, exId: o.exId ?? "", kg: o.kg, reps: o.reps, at: o.at))
                    stamp["\(sid):kg"] = (o.seq, o.device); stamp["\(sid):reps"] = (o.seq, o.device)
                }
            case "editSet":
                guard let sid = o.setId, let f = o.field, let i = st.sets.firstIndex(where: { $0.id == sid }) else { break }
                let k = "\(sid):\(f)"
                if let p = stamp[k], (p.0, p.1) > (o.seq, o.device) { break }
                stamp[k] = (o.seq, o.device)
                if f == "kg" { st.sets[i].kg = o.value } else if f == "reps" { st.sets[i].reps = o.value.map { Int($0) } }
            case "deleteSet": if let sid = o.setId { deleted.insert(sid); st.sets.removeAll { $0.id == sid } }
            case "swapExercise": if let e = o.exId, let n = o.name { st.swapped[e] = n }
            // A finished workout stays finished: a late rest timer can't restart it (15 Dec 2026 audit, same rule as the phone).
            case "rest": if st.status != "finished" { st.restDeadline = (o.clear ?? false) ? nil : o.deadline }
            case "pause": if st.status == "active" { st.status = "paused" }
            case "resume": if st.status == "paused" { st.status = "active" }
            case "finish": st.status = "finished"; st.restDeadline = nil
            default: break
            }
        }
        st.sets.sort { ($0.at, $0.id) < ($1.at, $1.id) }
        return st
    }
}

enum Units {
    static let kgPerLb = 0.45359237
    static func toKg(_ v: Double, _ unit: String) -> Double { unit == "lb" ? (v * kgPerLb * 100).rounded() / 100 : v }
    static func shown(_ kg: Double?, _ unit: String) -> String {
        guard let kg else { return "–" }
        let v = unit == "lb" ? (kg / kgPerLb * 10).rounded() / 10 : kg
        return v == v.rounded() ? String(Int(v)) : String(format: "%.1f", v)
    }
}

/// The on-disk log and the device's Lamport clock. Saved after every operation.
final class OpStore {
    private let url: URL
    private(set) var log: [Op] = []
    private(set) var seq = 0
    private(set) var acked = Set<String>()
    let device: String

    init(device: String = "watch") {
        self.device = device
        let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        url = dir.appendingPathComponent("shred-ops.json")
        if let d = try? Data(contentsOf: url), let saved = try? JSONDecoder().decode(Saved.self, from: d) { log = saved.log; seq = saved.seq; acked = Set(saved.acked) }
    }
    private struct Saved: Codable { let log: [Op]; let seq: Int; let acked: [String] }
    private func save() { if let d = try? JSONEncoder().encode(Saved(log: log, seq: seq, acked: Array(acked))) { try? d.write(to: url, options: .atomic) } }

    func make(_ account: String, _ workoutId: String, _ type: String, _ fill: (inout Op) -> Void = { _ in }) -> Op {
        seq += 1
        var o = Op(opId: UUID().uuidString, seq: seq, at: Date().timeIntervalSince1970 * 1000, device: device, account: account, workoutId: workoutId, type: type)
        fill(&o); log.append(o); save(); return o
    }
    /// Incoming operations: duplicates and other accounts are dropped; the clock moves past what was seen.
    func receive(_ ops: [Op], account: String) {
        var have = Set(log.map(\.opId))
        for o in ops where o.account == account && !have.contains(o.opId) { log.append(o); have.insert(o.opId); seq = max(seq, o.seq) }
        save()
    }
    func ack(_ ids: [String]) { acked.formUnion(ids); save() }
    var pending: [Op] { log.filter { $0.device == device && !acked.contains($0.opId) } }
    /// Signed out or permission withdrawn: drop what was never confirmed by the phone.
    func revoke() { log = log.filter { acked.contains($0.opId) }; save() }
}
