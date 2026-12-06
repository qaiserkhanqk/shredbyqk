// Overnight data from Apple Health: resting heart rate, HRV (SDNN, Apple's measure), breathing rate, sleep and
// Apple Watch's sleeping wrist temperature. Whatever band, ring or watch writes these to Health (Apple Watch, Oura,
// WHOOP, Garmin, Fitbit via their apps) comes along. The JS side (js/health.js) checks, summarises and stores only
// nightly and daily summaries on the phone. This plugin only READS; it never writes to Health.
// Apple never tells an app whether reading was refused: a refused type just returns nothing ("No data" in settings).
// Needs the HealthKit capability (App.entitlements) and NSHealthShareUsageDescription in Info.plist.
// NOT YET RUN ON A PHONE: see docs/health-integration.md for the on-device checks.
import Capacitor
import HealthKit

@objc(HealthPlugin)
public class HealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HealthPlugin"
    public let jsName = "Health"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAuthorization", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveWorkout", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readWorkouts", returnType: CAPPluginReturnPromise),
    ]
    private let store = HKHealthStore()

    /// The app's type names → HealthKit types and units.
    private func quantity(_ name: String) -> (HKQuantityType, HKUnit)? {
        switch name {
        case "resting_hr": return HKQuantityType.quantityType(forIdentifier: .restingHeartRate).map { ($0, HKUnit.count().unitDivided(by: .minute())) }
        case "hrv_sdnn": return HKQuantityType.quantityType(forIdentifier: .heartRateVariabilitySDNN).map { ($0, HKUnit.secondUnit(with: .milli)) }
        case "breathing_rate": return HKQuantityType.quantityType(forIdentifier: .respiratoryRate).map { ($0, HKUnit.count().unitDivided(by: .minute())) }
        // Workout calories (2026-12-04): what a watch or band wrote during the workout.
        case "active_kcal": return HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned).map { ($0, HKUnit.kilocalorie()) }
        case "heart_rate": return HKQuantityType.quantityType(forIdentifier: .heartRate).map { ($0, HKUnit.count().unitDivided(by: .minute())) }
        case "skin_temp":
            if #available(iOS 16.0, *) { return HKQuantityType.quantityType(forIdentifier: .appleSleepingWristTemperature).map { ($0, HKUnit.degreeCelsius()) } }
            return nil
        default: return nil
        }
    }
    private func objectType(_ name: String) -> HKObjectType? {
        if name == "sleep" { return HKObjectType.categoryType(forIdentifier: .sleepAnalysis) }
        // Outside workouts (2026-12-05): reading workouts other apps and watches saved (cricket, football, runs...).
        if name == "workout" { return HKObjectType.workoutType() }
        return quantity(name)?.0
    }
    private func unitName(_ name: String) -> String {
        switch name { case "active_kcal": return "kcal"; case "hrv_sdnn": return "ms"; case "breathing_rate": return "brpm"; case "skin_temp": return "degC"; default: return "bpm" }
    }

    @objc func isAvailable(_ call: CAPPluginCall) { call.resolve(["available": HKHealthStore.isHealthDataAvailable()]) }

    /// { types: ["resting_hr", ...] } → shows Apple's sheet, one switch per type. Apple does not say what was allowed.
    @objc func requestAuthorization(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Health data unavailable"); return }
        let names = call.getArray("types", String.self) ?? []
        let types = Set(names.compactMap { objectType($0) })
        // Writing (2026-12-04): each finished workout is saved as Strength Training, with its calories.
        let writeNames = call.getArray("write", String.self) ?? []
        var share = Set<HKSampleType>()
        for w in writeNames {
            if w == "workout" { share.insert(HKObjectType.workoutType()) }
            else if let q = quantity(w)?.0 { share.insert(q) }
        }
        if types.isEmpty && share.isEmpty { call.resolve(["granted": NSNull()]); return }
        store.requestAuthorization(toShare: share.isEmpty ? nil : share, read: types) { _, error in
            if let error = error { call.reject(error.localizedDescription); return }
            call.resolve(["granted": NSNull()])
        }
    }

    /// { from: "2026-11-01", to: "2026-12-04", types: [...] } → { samples: [{ type, value, unit, start, end, tzOffsetMin, source, stage? }] }
    @objc func read(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Health data unavailable"); return }
        let fmt = DateFormatter(); fmt.dateFormat = "yyyy-MM-dd"; fmt.timeZone = TimeZone.current
        guard let from = fmt.date(from: call.getString("from") ?? ""), let toDay = fmt.date(from: call.getString("to") ?? "") else { call.reject("Bad dates"); return }
        let to = Calendar.current.date(byAdding: .day, value: 1, to: toDay)!
        let names = call.getArray("types", String.self) ?? []
        let predicate = HKQuery.predicateForSamples(withStart: from, end: to, options: [])
        let group = DispatchGroup(), lock = NSLock()
        var out: [[String: Any]] = []

        func base(_ s: HKSample, _ name: String) -> [String: Any] {
            // The device's UTC offset when recorded: Health keeps it in metadata only sometimes, so otherwise the phone's
            // time-zone rules for that moment are used (correct unless the person was in another time zone then).
            var tz = TimeZone.current.secondsFromGMT(for: s.startDate) / 60
            if let id = s.metadata?[HKMetadataKeyTimeZone] as? String, let z = TimeZone(identifier: id) { tz = z.secondsFromGMT(for: s.startDate) / 60 }
            // Built in steps with explicit types: as one literal, Xcode gave up type-checking it ("unable to type-check
            // this expression in reasonable time", first device build on 2026-12-04).
            let src = s.sourceRevision.source
            let model: Any = s.device?.model ?? s.sourceRevision.productType ?? NSNull()
            let firmware: Any = s.device?.firmwareVersion ?? s.device?.softwareVersion ?? NSNull()
            let source: [String: Any] = ["name": src.name, "bundleId": src.bundleIdentifier, "model": model, "firmware": firmware]
            let start: Double = s.startDate.timeIntervalSince1970 * 1000
            let end: Double = s.endDate.timeIntervalSince1970 * 1000
            var row: [String: Any] = ["type": name, "start": start, "end": end]
            row["tzOffsetMin"] = tz
            row["source"] = source
            return row
        }
        for name in names {
            if name == "sleep" {
                guard let t = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else { continue }
                group.enter()
                store.execute(HKSampleQuery(sampleType: t, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, res, _ in
                    var rows: [[String: Any]] = []
                    for case let s as HKCategorySample in res ?? [] {
                        let stage: String
                        if #available(iOS 16.0, *) {
                            switch HKCategoryValueSleepAnalysis(rawValue: s.value) {
                            case .inBed: stage = "inBed"; case .awake: stage = "awake"; case .asleepCore: stage = "core"
                            case .asleepDeep: stage = "deep"; case .asleepREM: stage = "rem"; default: stage = "asleep"
                            }
                        } else { stage = s.value == HKCategoryValueSleepAnalysis.inBed.rawValue ? "inBed" : s.value == HKCategoryValueSleepAnalysis.awake.rawValue ? "awake" : "asleep" }
                        var r = base(s, "sleep"); r["stage"] = stage; rows.append(r)
                    }
                    lock.lock(); out += rows; lock.unlock(); group.leave()
                })
                continue
            }
            guard let (t, unit) = quantity(name) else { continue }
            group.enter()
            store.execute(HKSampleQuery(sampleType: t, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, res, _ in
                var rows: [[String: Any]] = []
                for case let s as HKQuantitySample in res ?? [] {
                    var r = base(s, name); r["value"] = s.quantity.doubleValue(for: unit); r["unit"] = self.unitName(name)
                    if name == "skin_temp" { r["tempKind"] = "absolute" }
                    rows.append(r)
                }
                lock.lock(); out += rows; lock.unlock(); group.leave()
            })
        }
        group.notify(queue: .main) { call.resolve(["samples": out]) }
    }
}

extension HealthPlugin {
    /// { start, end (ms), kcal, activeKcal? } → saves a Strength Training workout. activeKcal is added as an Active
    /// Energy sample only when no watch recorded the session (so Activity rings are not counted twice).
    @objc func saveWorkout(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Health data unavailable"); return }
        guard let s = call.getDouble("start"), let e = call.getDouble("end"), e > s else { call.reject("Bad times"); return }
        let start = Date(timeIntervalSince1970: s / 1000), end = Date(timeIntervalSince1970: e / 1000)
        if store.authorizationStatus(for: HKObjectType.workoutType()) != .sharingAuthorized { call.reject("permission"); return }
        let kcal = call.getDouble("kcal") ?? 0
        let energy: HKQuantity? = kcal > 0 ? HKQuantity(unit: .kilocalorie(), doubleValue: kcal) : nil
        let workout = HKWorkout(activityType: .traditionalStrengthTraining, start: start, end: end, duration: end.timeIntervalSince(start),
                                totalEnergyBurned: energy, totalDistance: nil, metadata: [HKMetadataKeyIndoorWorkout: true])
        store.save(workout) { ok, error in
            if let error = error { call.reject(error.localizedDescription); return }
            let active = call.getDouble("activeKcal") ?? 0
            guard ok, active > 0, let t = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned),
                  self.store.authorizationStatus(for: t) == .sharingAuthorized else { call.resolve(["saved": ok]); return }
            let sample = HKQuantitySample(type: t, quantity: HKQuantity(unit: .kilocalorie(), doubleValue: active), start: start, end: end)
            self.store.add([sample], to: workout) { _, _ in call.resolve(["saved": true]) }
        }
    }
}

extension HealthPlugin {
    /// The app's names for the workout kinds it maps to muscles (js/outside.js). Anything else is "other".
    fileprivate func activityName(_ t: HKWorkoutActivityType) -> String {
        switch t {
        case .cricket: return "cricket"
        case .soccer: return "football"
        case .americanFootball, .australianFootball, .rugby: return "rugby"
        case .basketball, .handball, .volleyball: return "basketball"
        case .tennis, .badminton, .squash, .racquetball, .tableTennis: return "racket"
        case .hockey: return "hockey"
        case .walking: return "walking"
        case .hiking: return "hiking"
        case .running: return "running"
        case .cycling: return "cycling"
        case .swimming: return "swimming"
        case .rowing, .paddleSports: return "rowing"
        case .elliptical: return "elliptical"
        case .stairClimbing, .stairs, .stepTraining: return "stairs"
        case .traditionalStrengthTraining, .functionalStrengthTraining, .coreTraining: return "strength"
        case .crossTraining, .highIntensityIntervalTraining, .mixedCardio, .jumpRope: return "hiit"
        case .yoga, .pilates, .flexibility, .mindAndBody: return "yoga"
        case .cardioDance, .socialDance: return "dance"
        case .boxing, .kickboxing, .martialArts, .wrestling: return "combat"
        case .climbing: return "climbing"
        case .golf: return "golf"
        default: return "other"
        }
    }

    /// { days: 14 } → { workouts: [{ activity, activityRaw, start, end, mins, kcal, sourceName, bundleId, mine }] }.
    /// "mine" marks workouts this app saved itself (same bundle id), so they are not counted twice.
    @objc func readWorkouts(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Health data unavailable"); return }
        let days = max(1, min(60, call.getInt("days") ?? 14))
        let from = Calendar.current.date(byAdding: .day, value: -days, to: Date()) ?? Date()
        let predicate = HKQuery.predicateForSamples(withStart: from, end: Date(), options: [])
        let own = Bundle.main.bundleIdentifier ?? ""
        let sort = [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)]
        store.execute(HKSampleQuery(sampleType: HKObjectType.workoutType(), predicate: predicate, limit: 300, sortDescriptors: sort) { _, res, error in
            if let error = error { call.reject(error.localizedDescription); return }
            var rows: [[String: Any]] = []
            for case let w as HKWorkout in res ?? [] {
                let src = w.sourceRevision.source
                var kcal: Double = 0
                if #available(iOS 16.0, *) {
                    if let t = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned), let q = w.statistics(for: t)?.sumQuantity() { kcal = q.doubleValue(for: .kilocalorie()) }
                } else if let q = w.totalEnergyBurned { kcal = q.doubleValue(for: .kilocalorie()) }
                let start: Double = w.startDate.timeIntervalSince1970 * 1000
                let end: Double = w.endDate.timeIntervalSince1970 * 1000
                var row: [String: Any] = [:]
                row["activity"] = self.activityName(w.workoutActivityType)
                row["activityRaw"] = Int(w.workoutActivityType.rawValue)
                row["start"] = start
                row["end"] = end
                row["mins"] = w.duration / 60
                row["kcal"] = kcal
                row["sourceName"] = src.name
                row["bundleId"] = src.bundleIdentifier
                row["mine"] = src.bundleIdentifier == own
                rows.append(row)
            }
            DispatchQueue.main.async { call.resolve(["workouts": rows]) }
        })
    }
}
