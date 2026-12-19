// Shred watch app: today's workout on the wrist. Native SwiftUI, no web view, no phone round trip per set.
import SwiftUI
import Combine
import WatchKit

@main
struct ShredWatchApp: App {
    @StateObject private var session = WatchSession()
    var body: some Scene { WindowGroup { RootView().environmentObject(session) } }
}

struct RootView: View {
    @EnvironmentObject var s: WatchSession
    var body: some View {
        NavigationStack {
            if let p = s.plan {
                if s.state.status == "none" {
                    VStack(spacing: 8) {
                        Text(p.name).font(.headline)
                        Text("\(p.exercises.count) exercises").font(.footnote).foregroundStyle(.secondary)
                        Button("Start") { s.start() }.buttonStyle(.borderedProminent)
                    }
                } else if s.state.status == "finished" {
                    VStack(spacing: 6) { Image(systemName: "checkmark.circle"); Text("Done. \(s.state.sets.count) sets."); Text("Syncs with your phone when it is near.").font(.footnote).foregroundStyle(.secondary) }
                } else {
                    List(p.exercises) { e in NavigationLink(destination: ExerciseView(e: e)) { ExerciseRow(e: e) } }
                        .toolbar {
                            ToolbarItem(placement: .bottomBar) { Button(s.state.status == "paused" ? "Resume" : "Pause") { s.pause() } }
                            ToolbarItem(placement: .bottomBar) { Button("Finish") { s.finish() } }
                        }
                }
            } else {
                VStack(spacing: 6) { Text("No workout yet").font(.headline); Text("Open Shred on your phone and pick today's session. It appears here.").font(.footnote).multilineTextAlignment(.center).foregroundStyle(.secondary) }
            }
        }
    }
}

struct ExerciseRow: View {
    @EnvironmentObject var s: WatchSession
    let e: PlanExercise
    var body: some View {
        VStack(alignment: .leading) {
            Text(s.state.swapped[e.exId] ?? e.name).font(.headline)
            Text("\(s.doneCount(e)) of \(e.sets) sets").font(.footnote).foregroundStyle(.secondary)
        }
    }
}

struct ExerciseView: View {
    @EnvironmentObject var s: WatchSession
    let e: PlanExercise
    @State private var kg: Double = 0
    @State private var reps: Int = 0
    @State private var now = Date()
    private let tick = Timer.publish(every: 1, on: .main, in: .common).autoconnect()
    private var unit: String { s.plan?.unit ?? "kg" }
    private var restLeft: Int { guard let d = s.state.restDeadline else { return 0 }; return max(0, Int((d - now.timeIntervalSince1970 * 1000) / 1000)) }

    var body: some View {
        ScrollView {
            VStack(spacing: 6) {
                Text(s.state.swapped[e.exId] ?? e.name).font(.headline)
                if let lk = e.lastKg, let lr = e.lastReps { Text("Last time: \(Units.shown(lk, unit)) \(unit) × \(lr)").font(.footnote).foregroundStyle(.secondary) }
                Text("Target: \(e.sets) × \(e.reps)").font(.footnote)
                HStack { Button("−") { kg = max(0, kg - (unit == "lb" ? 5 : 2.5)) }; Text("\(Units.shown(kg, "kg")) \(unit)").monospacedDigit(); Button("+") { kg += unit == "lb" ? 5 : 2.5 } }
                HStack { Button("−") { reps = max(0, reps - 1) }; Text("\(reps) reps").monospacedDigit(); Button("+") { reps += 1 } }
                Button("Log set \(s.doneCount(e) + 1)") { s.logSet(e, kgShown: kg, reps: reps) }.buttonStyle(.borderedProminent).disabled(s.state.status != "active")
                if restLeft > 0 { HStack { Text("Rest \(restLeft / 60):\(String(format: "%02d", restLeft % 60))").monospacedDigit(); Button("+30s") { s.addRest(30) } } }
                if let hr = s.heartRate { Text("\(hr) bpm").font(.footnote).foregroundStyle(.secondary) }
                if !s.state.sets.isEmpty { Button("Undo last set", role: .destructive) { s.undoLast() } }
                if let swaps = e.swaps, !swaps.isEmpty { NavigationLink("Swap exercise") { List(swaps, id: \.self) { n in Button(n) { s.swap(e, to: n) } } } }
            }
        }
        .onAppear {
            let last = s.lastFor(e)
            kg = last?.kg.map { unit == "lb" ? $0 / Units.kgPerLb : $0 } ?? e.kg ?? e.lastKg ?? 0
            reps = last?.reps ?? e.reps
        }
        .onReceive(tick) { t in
            let before = restLeft; now = t
            if before > 0 && restLeft == 0 { WKInterfaceDevice.current().play(.notification) }
        }
    }
}
