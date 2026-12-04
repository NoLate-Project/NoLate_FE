import SwiftUI

struct NoLateQuickCalendarCard<Icon: View>: View {
  let date: Date
  let isLockScreen: Bool
  var hasDraft = false
  @ViewBuilder var icon: (UInt32, CGFloat) -> Icon

  private var ink: Color { isLockScreen ? .white : .primary }
  private var secondaryInk: Color { isLockScreen ? .white.opacity(0.88) : .secondary }
  private var actionInk: Color {
    isLockScreen ? .white : Color(uiColor: UIColor { traits in
      traits.userInterfaceStyle == .dark
        ? UIColor(red: 121 / 255, green: 180 / 255, blue: 1, alpha: 1)
        : UIColor(red: 21 / 255, green: 93 / 255, blue: 195 / 255, alpha: 1)
    })
  }

  var body: some View {
    GeometryReader { geometry in
      let available = max(0, geometry.size.width - 17)
      let actionWidth = max(44, available * 0.20)

      HStack(spacing: 8) {
        Link(destination: NoLateQuickCalendarLinks.calendar) {
          VStack(alignment: .leading, spacing: 4) {
            Text(date.formatted(.dateTime.month(.wide)))
              .font(.system(size: 16, weight: .semibold))
              .foregroundStyle(ink)
            NoLateMiniMonth(date: date, ink: ink, secondaryInk: secondaryInk, todayInk: actionInk, isLockScreen: isLockScreen)
          }
          .frame(maxHeight: .infinity, alignment: .leading)
          .frame(width: max(0, available - actionWidth))
          .contentShape(Rectangle())
        }
        .accessibilityLabel("\(date.formatted(.dateTime.month(.wide))) 캘린더, 오늘 \(Calendar.current.component(.day, from: date))일")

        Rectangle()
          .fill(ink.opacity(isLockScreen ? 0.22 : 0.11))
          .frame(width: 1, height: 104)
          .accessibilityHidden(true)

        Link(destination: NoLateQuickCalendarLinks.compose) {
          VStack(spacing: 6) {
            icon(62621, 20) // Ionicons pencil-outline
              .foregroundStyle(actionInk)
              .accessibilityHidden(true)
            Text(hasDraft ? "이어서\n작성" : "빠른\n일정")
              .font(.system(size: 13, weight: .semibold))
              .foregroundStyle(ink)
              .multilineTextAlignment(.center)
              .lineLimit(2)
          }
          .frame(width: actionWidth)
          .frame(maxHeight: .infinity)
          .background(ink.opacity(0.001))
          .contentShape(Rectangle())
        }
        .accessibilityLabel(hasDraft ? "작성 중인 일정 이어서 작성" : "빠른 일정 생성")
      }
      .buttonStyle(.plain)
    }
    .frame(height: 144)
    .padding(.horizontal, 16)
  }
}

enum NoLateQuickCalendarLinks {
  static let calendar = URL(string: "nolate://schedule")!
  static let compose = URL(string: "nolate://schedule?quickAdd=1")!
}

private struct NoLateMiniMonth: View {
  let date: Date
  let ink: Color
  let secondaryInk: Color
  let todayInk: Color
  let isLockScreen: Bool

  private let calendar = Calendar.current

  var body: some View {
    let month = calendar.dateInterval(of: .month, for: date)?.start ?? calendar.startOfDay(for: date)
    let leadingDays = (calendar.component(.weekday, from: month) - calendar.firstWeekday + 7) % 7
    let daysInMonth = calendar.range(of: .day, in: .month, for: month)?.count ?? 31
    let rows = (leadingDays + daysInMonth + 6) / 7

    VStack(spacing: 1) {
      HStack(spacing: 0) {
        ForEach(0..<7) { column in
          Text(calendar.veryShortStandaloneWeekdaySymbols[(calendar.firstWeekday - 1 + column) % 7])
            .font(.system(size: 11, weight: .semibold))
            .foregroundStyle(secondaryInk)
            .frame(maxWidth: .infinity)
        }
      }
      .frame(height: 15)

      ForEach(0..<rows, id: \.self) { week in
        HStack(spacing: 0) {
          ForEach(0..<7) { column in
            let offset = week * 7 + column - leadingDays
            if let day = calendar.date(byAdding: .day, value: offset, to: month) {
              dayCell(day, belongsToMonth: (0..<daysInMonth).contains(offset))
            }
          }
        }
      }
    }
    .accessibilityHidden(true)
  }

  private func dayCell(_ day: Date, belongsToMonth: Bool) -> some View {
    let isToday = calendar.isDate(day, inSameDayAs: date)
    return Text(calendar.component(.day, from: day).formatted())
      .font(.system(size: 12, weight: isToday ? .bold : .medium))
      .monospacedDigit()
      .foregroundStyle(isToday ? (isLockScreen ? Color.black : todayInk) : belongsToMonth ? ink : secondaryInk.opacity(0.80))
      .frame(maxWidth: .infinity)
      .frame(height: 15)
      .background {
        if isToday {
          RoundedRectangle(cornerRadius: 4)
            .fill(isLockScreen ? Color.white.opacity(0.94) : todayInk.opacity(0.15))
            .frame(width: 21, height: 15)
        }
      }
  }
}
