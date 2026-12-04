import SwiftUI
import WidgetKit

@main
struct NoLateWidgetBundle: WidgetBundle {
  var body: some Widget {
    NoLateScheduleWidget()
    NoLateQuickScheduleWidget()
  }
}
