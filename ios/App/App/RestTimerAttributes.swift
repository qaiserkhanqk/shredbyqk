// The rest timer's Live Activity data, shared by the app (RestActivityPlugin starts, updates and ends it) and the
// RestTimer widget extension (draws it on the lock screen and in the Dynamic Island). This file is in BOTH targets:
// the two must agree on the type, field for field, or the lock screen shows nothing.
import Foundation
#if canImport(ActivityKit)
import ActivityKit

@available(iOS 16.1, *)
public struct RestTimerAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        /// When the rest started and ends. The countdown is drawn by the system from these two dates, so it keeps
        /// ticking with the phone locked and the app asleep.
        public var startedAt: Date
        public var endsAt: Date
        /// "Next: set 3 · 60 kg × 8" (built by the app's JS).
        public var nextSet: String
        public init(startedAt: Date, endsAt: Date, nextSet: String) {
            self.startedAt = startedAt; self.endsAt = max(endsAt, startedAt); self.nextSet = nextSet
        }
    }
    /// The exercise just finished, e.g. "Bench press".
    public var exerciseName: String
    public init(exerciseName: String) { self.exerciseName = exerciseName }
}
#endif
