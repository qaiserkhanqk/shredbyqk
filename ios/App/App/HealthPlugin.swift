// Overnight data from Apple Health: resting heart rate, HRV (SDNN, Apple's measure), breathing rate, sleep and
// Apple Watch's sleeping wrist temperature. Whatever band, ring or watch writes these to Health (Apple Watch, Oura,
// WHOOP, Garmin, Fitbit via their apps) comes along. The JS side (js/health.js) checks, summarises and stores only
// nightly and daily summaries on the phone. Writes (each only after the person turns it on and Apple's sheet allows it):
// finished workouts, body weight the person types in, and each logged meal's calories, protein, carbs and fat.
// Apple never tells an app whether reading was refused: a refused type just returns nothing ("No data" in settings).
// Needs the HealthKit capability (App.entitlements) and NSHealthShareUsageDescription / NSHealthUpdateUsageDescription in Info.plist.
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
        CAPPluginMethod(name: "writeStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveWeight", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveMeals", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "deleteMeals", returnType: CAPPluginReturnPromise),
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
        // Step samples (2026-12-10): the brisk walking plan works out steps a minute from them (js/walking.js).
        case "steps": return HKQuantityType.quantityType(forIdentifier: .stepCount).map { ($0, HKUnit.count()) }
        // Body weight (2026-12-09): read from smart scales, and written when the person types a weigh-in.
        case "body_mass": return HKQuantityType.quantityType(forIdentifier: .bodyMass).map { ($0, HKUnit.gramUnit(with: .kilo)) }
        // Body composition (2026-12-11): body fat and lean mass from smart scales, read only. Body fat comes as a fraction (0.18 = 18%).
        case "body_fat_pct": return HKQuantityType.quantityType(forIdentifier: .bodyFatPercentage).map { ($0, HKUnit.percent()) }
        case "lean_mass": return HKQuantityType.quantityType(forIdentifier: .leanBodyMass).map { ($0, HKUnit.gramUnit(with: .kilo)) }
        // Food (2026-12-09): written only, one sample per logged meal.
        case "diet_kcal": return HKQuantityType.quantityType(forIdentifier: .dietaryEnergyConsumed).map { ($0, HKUnit.kilocalorie()) }
        case "diet_protein": return HKQuantityType.quantityType(forIdentifier: .dietaryProtein).map { ($0, HKUnit.gram()) }
        case "diet_carbs": return HKQuantityType.quantityType(forIdentifier: .dietaryCarbohydrates).map { ($0, HKUnit.gram()) }
        case "diet_fat": return HKQuantityType.quantityType(forIdentifier: .dietaryFatTotal).map { ($0, HKUnit.gram()) }
        // Hormone tracking (2026-12-10): basal body temperature a person or a thermometer app logged. Read only.
        case "basal_temp": return HKQuantityType.quantityType(forIdentifier: .basalBodyTemperature).map { ($0, HKUnit.degreeCelsius()) }
        case "skin_temp":
            if #available(iOS 16.0, *) { return HKQuantityType.quantityType(forIdentifier: .appleSleepingWristTemperature).map { ($0, HKUnit.degreeCelsius()) } }
            return nil
        // 23 Dec 2026: blood oxygen and the watch's VO2 max estimate, read only and shown only (js/health.js TYPES).
        // Blood oxygen comes as a fraction (0.97); the query below turns it into a percentage.
        case "spo2": return HKQuantityType.quantityType(forIdentifier: .oxygenSaturation).map { ($0, HKUnit.percent()) }
        case "vo2max": return HKQuantityType.quantityType(forIdentifier: .vo2Max).map { ($0, HKUnit(from: "ml/kg*min")) }
        default: return nil
        }
    }
    /// Hormone tracking (2026-12-10), read only: home test strips logged in Health. The pregnancy test result is read
    /// only to pause cycle-phase advice. The progesterone test needs iOS 15.4, the pregnancy test iOS 15.
    private func categoryType(_ name: String) -> HKCategoryType? {
        switch name {
        case "ovulation_test": return HKObjectType.categoryType(forIdentifier: .ovulationTestResult)
        case "progesterone_test":
            if #available(iOS 15.4, *) { return HKObjectType.categoryType(forIdentifier: .progesteroneTestResult) }
            return nil
        case "pregnancy_test":
            if #available(iOS 15.0, *) { return HKObjectType.categoryType(forIdentifier: .pregnancyTestResult) }
            return nil
        default: return nil
        }
    }
    private func objectType(_ name: String) -> HKObjectType? {
        if name == "sleep" { return HKObjectType.categoryType(forIdentifier: .sleepAnalysis) }
        if let c = categoryType(name) { return c }
        // Outside workouts (2026-12-05): reading workouts other apps and watches saved (cricket, football, runs...).
        if name == "workout" { return HKObjectType.workoutType() }
        return quantity(name)?.0
    }
    private func unitName(_ name: String) -> String {
        switch name { case "active_kcal", "diet_kcal": return "kcal"; case "body_mass", "lean_mass": return "kg"; case "body_fat_pct": return "fraction"; case "diet_protein", "diet_carbs", "diet_fat": return "g"; case "steps": return "count"; case "hrv_sdnn": return "ms"; case "breathing_rate": return "brpm"; case "skin_temp", "basal_temp": return "degC"; case "spo2": return "%"; case "vo2max": return "ml/kg/min"; default: return "bpm" }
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
            // Saved by this app itself (a weigh-in typed in Shred): the JS side skips these so nothing is counted twice.
            row["mine"] = src.bundleIdentifier == (Bundle.main.bundleIdentifier ?? "")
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
            // Test strips: the raw HealthKit value (js/hormones.js maps it: 1 negative, 2 LH surge / positive, 3 indeterminate,
            // 4 oestrogen surge), so the mapping can be tested without a phone.
            if let t = categoryType(name) {
                group.enter()
                store.execute(HKSampleQuery(sampleType: t, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, res, _ in
                    var rows: [[String: Any]] = []
                    for case let c as HKCategorySample in res ?? [] { var r = base(c, name); r["valueRaw"] = c.value; rows.append(r) }
                    lock.lock(); out += rows; lock.unlock(); group.leave()
                })
                continue
            }
            guard let (t, unit) = quantity(name) else { continue }
            group.enter()
            store.execute(HKSampleQuery(sampleType: t, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, res, _ in
                var rows: [[String: Any]] = []
                for case let s as HKQuantitySample in res ?? [] {
                    var r = base(s, name); r["value"] = s.quantity.doubleValue(for: unit) * (name == "spo2" ? 100 : 1); r["unit"] = self.unitName(name)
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
                if let d = w.totalDistance { row["km"] = d.doubleValue(for: .meter()) / 1000 } // runs: imported into the hybrid run log
                row["sourceName"] = src.name
                row["bundleId"] = src.bundleIdentifier
                row["mine"] = src.bundleIdentifier == own
                rows.append(row)
            }
            DispatchQueue.main.async { call.resolve(["workouts": rows]) }
        })
    }
}

extension HealthPlugin {
    /// Metadata key on every food sample this app saves: the meal's id in the app ("2026-12-09-lunch"), so a meal's
    /// samples can be found and deleted together.
    fileprivate static let mealKey = "ShredMealId"
    fileprivate static let foodTypes = ["diet_kcal", "diet_protein", "diet_carbs", "diet_fat"]

    /// { types: ["body_mass", ...] } → { status: { body_mass: "authorized" | "denied" | "notDetermined" } }.
    /// Apple tells an app whether it may WRITE a type (never whether it may read one).
    @objc func writeStatus(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Health data unavailable"); return }
        var out: [String: String] = [:]
        for name in call.getArray("types", String.self) ?? [] {
            guard let t = quantity(name)?.0 else { continue }
            switch store.authorizationStatus(for: t) {
            case .sharingAuthorized: out[name] = "authorized"
            case .sharingDenied: out[name] = "denied"
            default: out[name] = "notDetermined"
            }
        }
        call.resolve(["status": out])
    }

    /// { kg, at (ms) } → saves one body-weight sample. Rejects "permission" unless writing weight is allowed.
    @objc func saveWeight(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Health data unavailable"); return }
        guard let kg = call.getDouble("kg"), kg > 20, kg < 400, let t = quantity("body_mass")?.0 else { call.reject("Bad weight"); return }
        if store.authorizationStatus(for: t) != .sharingAuthorized { call.reject("permission"); return }
        let at = Date(timeIntervalSince1970: (call.getDouble("at") ?? Date().timeIntervalSince1970 * 1000) / 1000)
        // A stable id per weigh-in: saving the same one again replaces it instead of adding a second sample.
        let meta: [String: Any] = [HKMetadataKeySyncIdentifier: "shred-weight-\(Int64(at.timeIntervalSince1970 * 1000))", HKMetadataKeySyncVersion: NSNumber(value: Int64(Date().timeIntervalSince1970 * 1000))]
        let sample = HKQuantitySample(type: t, quantity: HKQuantity(unit: .gramUnit(with: .kilo), doubleValue: kg), start: at, end: at, metadata: meta)
        store.save(sample) { ok, error in
            if let error = error { call.reject(error.localizedDescription); return }
            call.resolve(["saved": ok])
        }
    }

    /// { meals: [{ id, at (ms), version, label, kcal, protein, carbs, fat }] } → one sample per meal for each food type
    /// this app may write. Each sample's sync identifier is "shred-meal-<id>-<type>" with the meal's version, so a
    /// changed meal REPLACES its earlier samples (HealthKit keeps the higher version) instead of adding more.
    @objc func saveMeals(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Health data unavailable"); return }
        let meals = call.getArray("meals", JSObject.self) ?? []
        var samples: [HKQuantitySample] = []
        let fields: [String: String] = ["diet_kcal": "kcal", "diet_protein": "protein", "diet_carbs": "carbs", "diet_fat": "fat"]
        for name in HealthPlugin.foodTypes {
            guard let (t, unit) = quantity(name), store.authorizationStatus(for: t) == .sharingAuthorized, let field = fields[name] else { continue }
            for m in meals {
                guard let id = m["id"] as? String, let atMs = (m["at"] as? NSNumber)?.doubleValue else { continue }
                let value = (m[field] as? NSNumber)?.doubleValue ?? 0
                let version = (m["version"] as? NSNumber)?.int64Value ?? 1
                let at = Date(timeIntervalSince1970: atMs / 1000)
                var meta: [String: Any] = [HKMetadataKeySyncIdentifier: "shred-meal-\(id)-\(name)", HKMetadataKeySyncVersion: NSNumber(value: version), HealthPlugin.mealKey: id]
                if let label = m["label"] as? String { meta[HKMetadataKeyFoodType] = label }
                samples.append(HKQuantitySample(type: t, quantity: HKQuantity(unit: unit, doubleValue: max(0, value)), start: at, end: at, metadata: meta))
            }
        }
        if samples.isEmpty { call.resolve(["saved": 0]); return }
        store.save(samples) { ok, error in
            if let error = error { call.reject(error.localizedDescription); return }
            call.resolve(["saved": ok ? samples.count : 0])
        }
    }

    /// { ids: ["2026-12-09-lunch", ...] } → deletes this app's food samples for those meals (an app can only delete
    /// what it saved itself).
    @objc func deleteMeals(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Health data unavailable"); return }
        let ids = call.getArray("ids", String.self) ?? []
        if ids.isEmpty { call.resolve(["deleted": 0]); return }
        let predicate = HKQuery.predicateForObjects(withMetadataKey: HealthPlugin.mealKey, allowedValues: ids)
        let group = DispatchGroup(), lock = NSLock()
        var total = 0, failed: String? = nil
        for name in HealthPlugin.foodTypes {
            guard let t = quantity(name)?.0, store.authorizationStatus(for: t) == .sharingAuthorized else { continue }
            group.enter()
            store.deleteObjects(of: t, predicate: predicate) { _, n, error in
                lock.lock(); total += n; if let error = error { failed = error.localizedDescription }; lock.unlock(); group.leave()
            }
        }
        group.notify(queue: .main) {
            if let f = failed { call.reject(f); return }
            call.resolve(["deleted": total])
        }
    }
}
