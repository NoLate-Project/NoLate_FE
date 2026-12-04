import SwiftUI
import WidgetKit
import ActivityKit

@main
struct NoLateLiveActivityBundle: WidgetBundle {
  var body: some Widget {
    NoLateDepartureLiveActivity()
    NoLateGuidanceLiveActivity()
    NoLateDrivingLiveActivity()
    NoLateQuickScheduleDraftActivity()
  }
}

private struct NoLateQuickScheduleDraftActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: NoLateQuickScheduleDraftAttributes.self) { context in
      let hasDraft = context.state.hasDraft ?? true
      NoLateQuickCalendarCard(date: Date(), isLockScreen: true, hasDraft: hasDraft) { code, size in
        NoLateActivityIcons.image(code, size: size)
      }
      .activityBackgroundTint(.black.opacity(0.54))
      .activitySystemActionForegroundColor(.white)
      .widgetURL(NoLateQuickCalendarLinks.compose)
    } dynamicIsland: { context in
      let hasDraft = context.state.hasDraft ?? true
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          icon(18).padding(.leading, 8)
        }
        DynamicIslandExpandedRegion(.center) {
          Text(hasDraft ? "작성 중인 일정" : "빠른 일정").font(.headline)
        }
        DynamicIslandExpandedRegion(.bottom) {
          Text(hasDraft ? "이어서 작성" : "새 일정 쓰기").font(.subheadline.weight(.semibold))
        }
      } compactLeading: {
        icon(16)
      } compactTrailing: {
        Text("일정").font(.caption2.weight(.semibold))
      } minimal: {
        icon(16)
      }
      .widgetURL(NoLateQuickCalendarLinks.compose)
    }
  }

  private func icon(_ size: CGFloat) -> some View {
    NoLateActivityIcons.image(62621, size: size) // Ionicons pencil-outline
      .accessibilityHidden(true)
  }
}
