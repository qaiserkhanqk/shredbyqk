// The RestTimer widget extension: draws the rest timer Live Activity that RestActivityPlugin starts.
// Lock screen: the exercise, a big countdown and the next set. Dynamic Island: a timer icon and the countdown
// (compact), the countdown alone (minimal), and everything when expanded. Text(timerInterval:) counts down by itself,
// so nothing has to wake the app each second. Past the end time the activity is stale and says "Rest over".
import ActivityKit
import SwiftUI
import WidgetKit

@main
struct RestTimerBundle: WidgetBundle {
    var body: some Widget { RestTimerLiveActivity() }
}

private let accent = Color(red: 0.62, green: 0.82, blue: 0.71)

private struct Countdown: View {
    let state: RestTimerAttributes.ContentState
    let stale: Bool
    var body: some View {
        if stale || state.endsAt <= Date() {
            Text("0:00")
        } else {
            Text(timerInterval: state.startedAt...state.endsAt, countsDown: true)
        }
    }
}

struct RestTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RestTimerAttributes.self) { context in
            HStack(alignment: .center, spacing: 14) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(context.isStale ? "Rest over" : "Rest").font(.caption.weight(.semibold)).foregroundColor(accent)
                    Text(context.attributes.exerciseName).font(.headline).lineLimit(1)
                    if !context.state.nextSet.isEmpty {
                        Text(context.state.nextSet).font(.subheadline).foregroundColor(.secondary).lineLimit(1)
                    }
                }
                Spacer(minLength: 8)
                Countdown(state: context.state, stale: context.isStale)
                    .font(.system(size: 44, weight: .bold, design: .rounded).monospacedDigit())
                    .multilineTextAlignment(.trailing)
                    .frame(maxWidth: 130, alignment: .trailing)
            }
            .padding(16)
            .activityBackgroundTint(Color.black.opacity(0.75))
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(context.isStale ? "Rest over" : "Rest", systemImage: "timer").font(.caption).foregroundColor(accent)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Countdown(state: context.state, stale: context.isStale)
                        .font(.title2.weight(.bold).monospacedDigit()).multilineTextAlignment(.trailing).frame(maxWidth: 90)
                }
                DynamicIslandExpandedRegion(.center) {
                    Text(context.attributes.exerciseName).font(.headline).lineLimit(1)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    if !context.state.nextSet.isEmpty { Text(context.state.nextSet).font(.subheadline).foregroundColor(.secondary).lineLimit(1) }
                }
            } compactLeading: {
                Image(systemName: "timer").foregroundColor(accent)
            } compactTrailing: {
                Countdown(state: context.state, stale: context.isStale)
                    .monospacedDigit().multilineTextAlignment(.trailing).frame(maxWidth: 48)
            } minimal: {
                Countdown(state: context.state, stale: context.isStale)
                    .font(.caption2.monospacedDigit()).multilineTextAlignment(.center)
            }
            .keylineTint(accent)
        }
    }
}
