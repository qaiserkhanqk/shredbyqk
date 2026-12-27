// Records a run's GPS track natively, so it carries on when the phone is locked or another app is in front (27 Dec 2026).
// iOS suspends the web part of the app when the screen locks, so the points are kept here: in memory and, line by line,
// in one private file on this phone. js/hybrid-ui.js reads them when the app is open again. The file also means a run is
// not lost if the app is closed mid-run. Nothing is sent anywhere. The file is deleted when the run is saved or discarded.
// Needs "location" in UIBackgroundModes and NSLocationWhenInUseUsageDescription. "While using the app" permission is
// enough, because recording always starts with the app open; iOS shows its own location sign the whole time.
import Capacitor
import CoreLocation

@objc(RunLocationPlugin)
public class RunLocationPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "RunLocationPlugin"
    public let jsName = "RunLocation"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "mark", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
    ]
    private static let pageSize = 1500
    private var manager: CLLocationManager?
    private var pendingStart: CAPPluginCall?
    private var points: [[String: Any]] = []
    private var loaded = false, running = false, paused = false, seg = 0
    private var handle: FileHandle?

    private var file: URL? {
        guard let dir = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true) else { return nil }
        return dir.appendingPathComponent("run-in-progress.jsonl")
    }

    // MARK: methods called from the app (all state is touched on the main thread only)

    /// Asks for permission if needed, then starts a new track. Rejects with "denied" or "approximate".
    @objc func start(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let m = self.manager ?? CLLocationManager()
            self.manager = m; m.delegate = self
            switch m.authorizationStatus {
            case .notDetermined:
                self.pendingStart?.reject("replaced"); self.pendingStart = call
                m.requestWhenInUseAuthorization()
            case .authorizedWhenInUse, .authorizedAlways: self.begin(call)
            default: call.reject("denied")
            }
        }
    }

    /// { from } → { points, next, total, running }. Points are { t, lat, lng, acc, alt?, seg }, in order, a page at a time.
    @objc func read(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.loadIfNeeded()
            let from = max(0, min(self.points.count, call.getInt("from") ?? 0)), to = min(self.points.count, from + Self.pageSize)
            call.resolve(["points": Array(self.points[from..<to]), "next": to, "total": self.points.count, "running": self.running])
        }
    }

    /// { paused } The person tapped Pause or Resume: nothing is kept while paused, and each stretch gets its own number.
    @objc func mark(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let p = call.getBool("paused") ?? false
            if self.paused && !p { self.seg += 1 }
            self.paused = p
            call.resolve(["seg": self.seg])
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.halt(); call.resolve(["total": self.points.count]) }
    }

    /// Stops and deletes the track from this phone.
    @objc func clear(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.halt(); self.points = []; self.loaded = true
            if let f = self.file { try? FileManager.default.removeItem(at: f) }
            call.resolve()
        }
    }

    // MARK: recording

    private func begin(_ call: CAPPluginCall) {
        guard let m = manager else { call.reject("denied"); return }
        if m.accuracyAuthorization == .reducedAccuracy { call.reject("approximate"); return }
        halt(); points = []; loaded = true; seg = 0; paused = false
        openFile()
        m.desiredAccuracy = kCLLocationAccuracyBest
        m.distanceFilter = kCLDistanceFilterNone
        m.activityType = .fitness
        m.pausesLocationUpdatesAutomatically = false
        // Setting this without the background mode in Info.plist would crash, so ask first.
        let modes = Bundle.main.object(forInfoDictionaryKey: "UIBackgroundModes") as? [String] ?? []
        let locked = modes.contains("location")
        if locked { m.allowsBackgroundLocationUpdates = true; m.showsBackgroundLocationIndicator = true }
        running = true
        m.startUpdatingLocation()
        call.resolve(["locked": locked])
    }

    private func halt() {
        manager?.stopUpdatingLocation()
        if running { manager?.allowsBackgroundLocationUpdates = false }
        running = false
        try? handle?.close(); handle = nil
    }

    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard let call = pendingStart, manager.authorizationStatus != .notDetermined else { return }
        pendingStart = nil
        if manager.authorizationStatus == .authorizedWhenInUse || manager.authorizationStatus == .authorizedAlways { begin(call) } else { call.reject("denied") }
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard running, !paused else { return }
        for l in locations where l.horizontalAccuracy >= 0 && abs(l.timestamp.timeIntervalSinceNow) < 60 {
            var p: [String: Any] = ["t": (l.timestamp.timeIntervalSince1970 * 1000).rounded(), "lat": l.coordinate.latitude, "lng": l.coordinate.longitude, "acc": l.horizontalAccuracy, "seg": seg]
            if l.verticalAccuracy > 0 { p["alt"] = l.altitude }
            points.append(p); write(p)
        }
    }

    // A lost signal (a tunnel, a tall building) is not the end of a run: iOS keeps trying.
    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {}

    // MARK: the file

    private func openFile() {
        guard let f = file else { return }
        // Readable while the phone is locked (after its first unlock), or nothing could be written during a run.
        FileManager.default.createFile(atPath: f.path, contents: nil, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
        var u = f, v = URLResourceValues(); v.isExcludedFromBackup = true; try? u.setResourceValues(v)
        handle = try? FileHandle(forWritingTo: f)
    }

    private func write(_ p: [String: Any]) {
        guard let h = handle, var d = try? JSONSerialization.data(withJSONObject: p) else { return }
        d.append(0x0A); try? h.write(contentsOf: d)
    }

    /// After the app was closed mid-run: the track saved so far. A half-written last line is left out.
    private func loadIfNeeded() {
        if loaded { return }
        loaded = true
        guard let f = file, let s = try? String(contentsOf: f, encoding: .utf8) else { return }
        points = s.split(separator: "\n").compactMap { (try? JSONSerialization.jsonObject(with: Data($0.utf8))) as? [String: Any] }
    }
}
