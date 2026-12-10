import SwiftUI
import WidgetKit
import CoreText

private let noLateAccent = Color(uiColor: .systemBlue)
private let noLateSecondaryText = Color(uiColor: UIColor { traits in
  traits.userInterfaceStyle == .dark
    ? UIColor(red: 161 / 255, green: 167 / 255, blue: 179 / 255, alpha: 1)
    : UIColor(red: 98 / 255, green: 105 / 255, blue: 119 / 255, alpha: 1)
})
private let noLateDepartureInk = Color(uiColor: UIColor { traits in
  traits.userInterfaceStyle == .dark
    ? UIColor(red: 121 / 255, green: 180 / 255, blue: 255 / 255, alpha: 1)
    : UIColor(red: 21 / 255, green: 93 / 255, blue: 195 / 255, alpha: 1)
})

private enum NoLateWidgetIcons {
  private static let fontName: String? = {
    guard let url = Bundle.main.url(forResource: "Ionicons", withExtension: "ttf"),
          let provider = CGDataProvider(url: url as CFURL),
          let font = CGFont(provider), let name = font.postScriptName else { return nil }
    CTFontManagerRegisterGraphicsFont(font, nil)
    return name as String
  }()

  static func image(_ code: UInt32, size: CGFloat) -> Image {
    guard let name = fontName, let font = UIFont(name: name, size: size),
          let scalar = UnicodeScalar(code) else {
      assertionFailure("The bundled NoLate outline font is unavailable")
      return Image(uiImage: UIImage())
    }
    let glyph = String(scalar) as NSString
    let attributes: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: UIColor.black]
    let measured = glyph.size(withAttributes: attributes)
    let image = UIGraphicsImageRenderer(size: CGSize(width: size, height: size)).image { _ in
      glyph.draw(at: CGPoint(x: (size - measured.width) / 2, y: (size - measured.height) / 2), withAttributes: attributes)
    }
    return Image(uiImage: image.withRenderingMode(.alwaysTemplate))
  }

  static func timing(_ timing: NoLateWidgetPresentation.Timing, size: CGFloat, isHomeWidget: Bool = false) -> Image {
    // Ionicons outline: arrow-forward, arrow-redo, time, calendar, checkmark-circle and map.
    let code: UInt32
    switch timing {
    case .departure, .leaveNow: code = isHomeWidget ? 61751 : 61757
    case .start, .ongoing: code = 62942
    case .allDay: code = 61910
    case .departed: code = 61983
    case .routeRequired: code = 62531
    }
    return image(code, size: size)
  }
}

struct NoLateWidgetEntry: TimelineEntry {
  let date: Date
  let snapshot: NoLateWidgetSnapshot?
  let isPlaceholder: Bool

  var schedules: [NoLateWidgetSchedule] {
    NoLateWidgetSnapshotStore.visibleSchedules(from: snapshot, at: date)
  }
}

struct NoLateWidgetProvider: TimelineProvider {
  func placeholder(in context: Context) -> NoLateWidgetEntry {
    NoLateWidgetEntry(date: Date(), snapshot: .placeholder, isPlaceholder: true)
  }

  func getSnapshot(
    in context: Context,
    completion: @escaping (NoLateWidgetEntry) -> Void
  ) {
    let snapshot = context.isPreview
      ? NoLateWidgetSnapshot.placeholder
      : NoLateWidgetSnapshotStore.load()
    completion(
      NoLateWidgetEntry(
        date: Date(),
        snapshot: snapshot,
        isPlaceholder: false
      )
    )
  }

  func getTimeline(
    in context: Context,
    completion: @escaping (Timeline<NoLateWidgetEntry>) -> Void
  ) {
    let now = Date()
    let snapshot = NoLateWidgetSnapshotStore.load()
    let schedules = NoLateWidgetSnapshotStore.visibleSchedules(from: snapshot, at: now)
    let entries = NoLateWidgetPresentation.timelineDates(for: schedules, after: now).map { date in
      NoLateWidgetEntry(date: date, snapshot: snapshot, isPlaceholder: false)
    }
    let refreshDate = now.addingTimeInterval(schedules.isEmpty ? 30 * 60 : 2 * 60 * 60)
    completion(Timeline(entries: entries, policy: .after(refreshDate)))
  }
}

struct NoLateScheduleWidget: Widget {
  var body: some WidgetConfiguration {
    configuration.contentMarginsDisabled()
  }

  private var configuration: some WidgetConfiguration {
    StaticConfiguration(
      kind: NoLateWidgetConstants.widgetKind,
      provider: NoLateWidgetProvider()
    ) { entry in
      NoLateWidgetEntryView(entry: entry)
    }
    .configurationDisplayName("다음 일정과 출발")
    .description("홈 화면과 잠금화면에서 다음 일정과 출발 시각을 확인해요.")
    .supportedFamilies([
      .systemSmall, .systemMedium, .systemLarge,
      .accessoryCircular, .accessoryRectangular, .accessoryInline,
    ])
  }
}

struct NoLateQuickScheduleWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "NoLateQuickScheduleWidget", provider: QuickScheduleWidgetProvider()) { entry in
      QuickScheduleWidgetView(entry: entry)
    }
    .configurationDisplayName("빠른 일정 생성")
    .description("텍스트, 사진 또는 음성으로 일정을 만들어요.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    .contentMarginsDisabled()
  }
}

private struct QuickScheduleWidgetProvider: TimelineProvider {
  func placeholder(in context: Context) -> NoLateWidgetEntry {
    NoLateWidgetEntry(date: Date(), snapshot: nil, isPlaceholder: false)
  }

  func getSnapshot(in context: Context, completion: @escaping (NoLateWidgetEntry) -> Void) {
    completion(placeholder(in: context))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<NoLateWidgetEntry>) -> Void) {
    let entry = placeholder(in: context)
    let calendar = Calendar.current
    let nextDay = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: entry.date))
    let policy: TimelineReloadPolicy = context.family == .systemMedium
      ? .after(nextDay ?? entry.date.addingTimeInterval(3600))
      : .never
    completion(Timeline(entries: [entry], policy: policy))
  }
}

private struct QuickScheduleWidgetView: View {
  @Environment(\.widgetFamily) private var family
  let entry: NoLateWidgetEntry
  private let destination = NoLateQuickCalendarLinks.compose
  private let title = "빠른 일정 생성"

  var body: some View {
    if family == .systemMedium {
      NoLateQuickCalendarCard(date: entry.date, isLockScreen: false) { code, size in
        NoLateWidgetIcons.image(code, size: size)
      }
      .widgetURL(destination)
      .modifier(NoLateWidgetBackgroundModifier(isAccessory: false))
    } else {
      shortcutContent
        .modifier(NoLateWidgetBackgroundModifier(isAccessory: family != .systemSmall))
        .widgetURL(destination)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(title)
        .accessibilityAddTraits(.isButton)
    }
  }

  private var shortcutContent: some View {
    Group {
      switch family {
      case .accessoryCircular:
        ZStack {
          AccessoryWidgetBackground()
          icon(size: 26)
        }
      case .accessoryRectangular:
        HStack(spacing: 8) {
          icon(size: 22)
          Text(title)
            .font(.headline)
            .lineLimit(2)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(.horizontal, 8)
      default:
        VStack(alignment: .leading, spacing: 4) {
          icon(size: 24)
            .foregroundStyle(noLateDepartureInk)
            .frame(width: 40, height: 40)
            .background(noLateAccent.opacity(0.12), in: Circle())
          Spacer(minLength: 8)
          Text(title)
            .font(.headline)
            .lineLimit(2)
          Text("텍스트 · 사진 · 음성")
            .font(.caption)
            .foregroundStyle(noLateSecondaryText)
            .lineLimit(1)
            .minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(16)
      }
    }
  }

  private func icon(size: CGFloat) -> some View {
    NoLateWidgetIcons.image(62234, size: size) // Ionicons flash-outline
      .widgetAccentable()
      .accessibilityHidden(true)
  }
}

private extension NoLateWidgetEntry {
  var featured: NoLateWidgetSchedule? {
    NoLateWidgetPresentation.featured(in: schedules, at: date)
  }

  var remaining: [NoLateWidgetSchedule] {
    schedules.filter { $0.id != featured?.id }
  }

  var destination: URL? { featured?.deepLink ?? URL(string: "nolate://schedule") }
}

private struct NoLateWidgetEntryView: View {
  @Environment(\.widgetFamily) private var family
  let entry: NoLateWidgetEntry

  private var isAccessory: Bool {
    switch family {
    case .accessoryCircular, .accessoryRectangular, .accessoryInline: return true
    default: return false
    }
  }

  var body: some View {
    Group {
      switch family {
      case .accessoryInline: NoLateInlineWidget(entry: entry)
      case .accessoryCircular: NoLateCircularWidget(entry: entry)
      case .accessoryRectangular: NoLateRectangularWidget(entry: entry)
      case .systemSmall: NoLateSmallWidget(entry: entry)
      case .systemLarge: NoLateLargeWidget(entry: entry)
      default: NoLateMediumWidget(entry: entry)
      }
    }
    .redacted(reason: entry.isPlaceholder ? .placeholder : [])
    .modifier(NoLateWidgetBackgroundModifier(isAccessory: isAccessory))
  }
}

// MARK: - Home Screen

private struct NoLateWidgetHeader: View {
  let date: Date
  var compact = false

  var body: some View {
    HStack(spacing: 5) {
      Image("NoLateMark")
        .resizable()
        .frame(width: 15, height: 15)
        .clipShape(RoundedRectangle(cornerRadius: 4, style: .continuous))
        .accessibilityHidden(true)
      Text("NoLate")
        .font(.system(size: 11, weight: .semibold))
        .foregroundStyle(noLateSecondaryText)
      Spacer(minLength: 4)
      Text(NoLateWidgetFormatting.headerDate(date, compact: compact))
        .font(.system(size: 11, weight: .medium))
        .foregroundStyle(noLateSecondaryText)
        .lineLimit(1)
    }
  }
}

private struct NoLateSmallWidget: View {
  let entry: NoLateWidgetEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      NoLateWidgetHeader(date: entry.date, compact: true)
      if let schedule = entry.featured {
        NoLateFeaturedSchedule(schedule: schedule, now: entry.date, compact: true)
      } else {
        NoLateEmptyState(hasSnapshot: entry.snapshot != nil, compact: true)
      }
    }
    .padding(16)
    .widgetURL(entry.destination)
  }
}

private struct NoLateMediumWidget: View {
  let entry: NoLateWidgetEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      NoLateWidgetHeader(date: entry.date)
      if let schedule = entry.featured {
        HStack(alignment: .top, spacing: 8) {
          NoLateScheduleLink(schedule: schedule) {
            NoLateFeaturedSchedule(schedule: schedule, now: entry.date, compact: true)
          }
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
          if !entry.remaining.isEmpty {
            Rectangle()
              .fill(.primary.opacity(0.08))
              .frame(width: 1)
              .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 12) {
              ForEach(entry.remaining.prefix(2)) { item in
                NoLateAgendaRow(schedule: item, now: entry.date, compact: true)
              }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
          }
        }
      } else {
        NoLateEmptyState(hasSnapshot: entry.snapshot != nil)
      }
    }
    .padding(16)
    .widgetURL(entry.destination)
  }
}

private struct NoLateLargeWidget: View {
  let entry: NoLateWidgetEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      NoLateWidgetHeader(date: entry.date)
      if let schedule = entry.featured {
        NoLateScheduleLink(schedule: schedule) {
          NoLateFeaturedSchedule(schedule: schedule, now: entry.date, compact: false)
        }
        if !entry.remaining.isEmpty {
          Rectangle().fill(.primary.opacity(0.07)).frame(height: 0.5)
          VStack(alignment: .leading, spacing: 16) {
            ForEach(entry.remaining.prefix(3)) { item in
              NoLateAgendaRow(schedule: item, now: entry.date)
            }
          }
        }
        Spacer(minLength: 0)
      } else {
        NoLateEmptyState(hasSnapshot: entry.snapshot != nil)
      }
    }
    .padding(20)
    .widgetURL(entry.destination)
  }
}

/// The event stays the focus; a single blue label carries the departure information.
private struct NoLateFeaturedSchedule: View {
  let schedule: NoLateWidgetSchedule
  let now: Date
  let compact: Bool

  private var timing: NoLateWidgetPresentation.Timing {
    NoLateWidgetPresentation.timing(for: schedule, at: now)
  }

  var body: some View {
    VStack(alignment: .leading, spacing: compact ? 6 : 10) {
      Text(schedule.title)
        .font(.system(size: compact ? 18 : 24, weight: .semibold))
        .tracking(-0.4)
        .lineLimit(2)
        .minimumScaleFactor(0.9)
        .frame(maxWidth: .infinity, alignment: .leading)
        .layoutPriority(1)
        .privacySensitive()
      if compact { Spacer(minLength: 0) }
      NoLateDepartureLabel(schedule: schedule, now: now)
      if let detail = NoLateWidgetFormatting.featureDetail(schedule, timing: timing, now: now) {
        Text(detail)
          .font(.system(size: compact ? 11 : 12))
          .foregroundStyle(noLateSecondaryText)
          .lineLimit(1)
          .privacySensitive()
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .combine)
  }
}

private struct NoLateDepartureLabel: View {
  @Environment(\.widgetFamily) private var family
  let schedule: NoLateWidgetSchedule
  let now: Date

  private var timing: NoLateWidgetPresentation.Timing {
    NoLateWidgetPresentation.timing(for: schedule, at: now)
  }

  private var isDeparture: Bool {
    switch timing {
    case .departure, .leaveNow: return true
    default: return false
    }
  }


  var body: some View {
    HStack(spacing: 5) {
      NoLateWidgetIcons.timing(timing, size: 12, isHomeWidget: true)
        .accessibilityHidden(true)
      Text(NoLateWidgetFormatting.lockHeadline(schedule, now: now, compactDate: family == .systemSmall))
        .font(.system(size: 13, weight: .semibold))
        .monospacedDigit()
        .lineLimit(family == .systemSmall ? 2 : 1)
        .minimumScaleFactor(0.8)
    }
    .padding(.horizontal, 9)
    .padding(.vertical, 6)
    .foregroundStyle(isDeparture ? noLateDepartureInk : noLateSecondaryText)
    .background {
      Capsule().fill(isDeparture ? noLateAccent.opacity(0.09) : Color.primary.opacity(0.045))
    }
    .widgetAccentable()
  }
}

private struct NoLateAgendaRow: View {
  let schedule: NoLateWidgetSchedule
  let now: Date
  var compact = false

  var body: some View {
    NoLateScheduleLink(schedule: schedule) {
      HStack(alignment: .top, spacing: 8) {
        Capsule()
          .fill(Color(noLateHex: schedule.categoryTintHex))
          .frame(width: 2, height: compact ? 28 : 30)
          .widgetAccentable()
        VStack(alignment: .leading, spacing: 4) {
          Text(schedule.title)
            .font(.system(size: compact ? 13 : 14, weight: .medium))
            .lineLimit(1)
            .privacySensitive()
          Text(NoLateWidgetFormatting.eventDateTime(schedule, relativeTo: now, includeLocation: !compact))
            .font(.system(size: compact ? 11 : 12))
            .foregroundStyle(noLateSecondaryText)
            .lineLimit(1)
            .privacySensitive()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      }
      .accessibilityElement(children: .combine)
    }
  }
}

private struct NoLateScheduleLink<Content: View>: View {
  let schedule: NoLateWidgetSchedule
  @ViewBuilder let content: () -> Content
  var body: some View {
    if let destination = schedule.deepLink {
      Link(destination: destination) {
        content().contentShape(Rectangle())
      }
      .buttonStyle(.plain)
    } else { content() }
  }
}

// MARK: - Lock Screen widgets (independent of Live Activities)

private struct NoLateInlineWidget: View {
  let entry: NoLateWidgetEntry
  var body: some View {
    Group {
      if let schedule = entry.featured {
        let timing = NoLateWidgetPresentation.timing(for: schedule, at: entry.date)
        // Prioritize the title and spell out the time's meaning within the single line.
        Text(timing == .allDay
          ? "\(NoLateWidgetFormatting.lockHeadline(schedule, now: entry.date, compactDate: true)) · \(schedule.title)"
          : "\(schedule.title) \(NoLateWidgetFormatting.lockHeadline(schedule, now: entry.date))")
          .privacySensitive()
      } else {
        Label {
          Text(entry.snapshot == nil ? "NoLate를 열어 주세요" : "다가오는 일정 없음")
        } icon: { NoLateWidgetIcons.image(61910, size: 12) }
      }
    }
    .widgetURL(entry.destination)
  }
}

private struct NoLateRectangularWidget: View {
  let entry: NoLateWidgetEntry
  var body: some View {
    VStack(alignment: .leading, spacing: 5) {
      if let schedule = entry.featured {
        Label {
          Text(NoLateWidgetFormatting.lockHeadline(schedule, now: entry.date))
            .monospacedDigit()
        } icon: {
          NoLateWidgetIcons.timing(NoLateWidgetPresentation.timing(for: schedule, at: entry.date), size: 12)
        }
        .font(.system(size: 12, weight: .medium))
        .widgetAccentable()
        .lineLimit(1)
        .minimumScaleFactor(0.8)
        Text(schedule.title)
          .font(.headline)
          .lineLimit(2)
          .privacySensitive()
      } else {
        Label {
          Text("NoLate")
        } icon: { NoLateWidgetIcons.image(61757, size: 14) }
          .font(.headline)
        Text(entry.snapshot == nil ? "앱에서 일정을 불러오세요" : "다가오는 일정이 없어요")
          .font(.caption)
          .lineLimit(2)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .widgetURL(entry.destination)
    .accessibilityElement(children: .combine)
  }
}

private struct NoLateCircularWidget: View {
  let entry: NoLateWidgetEntry
  var body: some View {
    ZStack {
      AccessoryWidgetBackground()
      VStack(spacing: 1) {
        if let schedule = entry.featured {
          let timing = NoLateWidgetPresentation.timing(for: schedule, at: entry.date)
          if let date = timing.date, !Calendar.current.isDate(date, inSameDayAs: entry.date) {
            Text(NoLateWidgetFormatting.day(date, now: entry.date))
              .font(.system(size: 10, weight: .medium))
              .lineLimit(1)
              .minimumScaleFactor(0.8)
          } else {
            NoLateWidgetIcons.timing(timing, size: 12)
          }
          if let date = timing.date {
            Text(NoLateWidgetFormatting.numericTime(date))
              .font(.system(size: 17, weight: .semibold, design: .rounded))
              .monospacedDigit()
              .minimumScaleFactor(0.8)
              .lineLimit(1)
            Text(timing == .departure(date) ? "출발" : "시작")
              .font(.system(size: 10, weight: .medium))
          } else {
            Text(NoLateWidgetFormatting.circularLabel(timing))
              .font(.system(size: 12, weight: .semibold))
              .lineLimit(1)
          }
        } else {
          NoLateWidgetIcons.image(entry.snapshot == nil ? 62744 : 61910, size: 14)
          Text(entry.snapshot == nil ? "앱 열기" : "일정 없음")
            .font(.system(size: 10, weight: .medium))
        }
      }
      .padding(4)
    }
    .widgetURL(entry.destination)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(entry.featured.map {
      "\($0.title), \(NoLateWidgetFormatting.lockHeadline($0, now: entry.date))"
    } ?? (entry.snapshot == nil ? "NoLate를 열어 일정을 불러오세요" : "다가오는 일정이 없어요"))
  }
}

private struct NoLateEmptyState: View {
  let hasSnapshot: Bool
  var compact = false
  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Spacer(minLength: 0)
      Text(hasSnapshot ? "예정된 일정이 없어요" : "일정을 불러올까요?")
        .font(.system(size: compact ? 17 : 21, weight: .semibold))
        .lineLimit(2)
      Text(hasSnapshot ? "캘린더 열기" : "NoLate를 열면 동기화돼요")
        .font(.system(size: 12))
        .foregroundStyle(hasSnapshot ? noLateDepartureInk : noLateSecondaryText)
        .lineLimit(2)
      Spacer(minLength: 0)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .accessibilityElement(children: .combine)
  }
}

private enum NoLateWidgetFormatting {
  static func numericTime(_ date: Date) -> String {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "ko_KR")
    formatter.dateFormat = "HH:mm"
    return formatter.string(from: date)
  }

  static func day(_ date: Date, now: Date, compact: Bool = false) -> String {
    if Calendar.current.isDate(date, inSameDayAs: now) { return "오늘" }
    if let tomorrow = Calendar.current.date(byAdding: .day, value: 1, to: now),
       Calendar.current.isDate(date, inSameDayAs: tomorrow) { return "내일" }
    if compact { return headerDate(date, compact: true) }
    return date.formatted(.dateTime.month().day().locale(Locale(identifier: "ko_KR")))
  }

  static func eventDateTime(
    _ schedule: NoLateWidgetSchedule, relativeTo now: Date, includeLocation: Bool
  ) -> String {
    let timing = schedule.startDate.map { date in
      "\(day(date, now: now)) · \(schedule.allDay ? "종일" : numericTime(date))"
    } ?? (schedule.allDay ? "종일" : "시간 미정")
    if includeLocation, let location = schedule.displayLocation {
      return "\(timing) · \(location)"
    }
    return timing
  }

  static func headerDate(_ date: Date, compact: Bool) -> String {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "ko_KR")
    formatter.dateFormat = compact ? "M.d" : "M월 d일 EEEE"
    return formatter.string(from: date)
  }

  static func featureDetail(
    _ schedule: NoLateWidgetSchedule,
    timing: NoLateWidgetPresentation.Timing,
    now: Date
  ) -> String? {
    switch timing {
    case .departure, .leaveNow, .routeRequired, .departed, .ongoing:
      guard let start = schedule.startDate else { return schedule.displayLocation }
      let prefix = Calendar.current.isDate(start, inSameDayAs: now) ? "" : "\(day(start, now: now)) "
      return "\(prefix)\(numericTime(start)) 시작" + (schedule.displayLocation.map { " · \($0)" } ?? "")
    default:
      return schedule.displayLocation
    }
  }

  static func lockHeadline(_ schedule: NoLateWidgetSchedule, now: Date, compactDate: Bool = false) -> String {
    let timing = NoLateWidgetPresentation.timing(for: schedule, at: now)
    if let date = timing.date {
      let prefix = Calendar.current.isDate(date, inSameDayAs: now) ? "" : "\(day(date, now: now, compact: compactDate)) "
      let time = "\(prefix)\(numericTime(date))"
      return "\(time) \(timing == .departure(date) ? "출발" : "시작")"
    }
    if timing == .allDay, let start = schedule.startDate {
      return "\(day(start, now: now, compact: compactDate)) · 종일"
    }
    return timing == .leaveNow ? "지금 출발" : timing.label
  }

  static func circularLabel(_ timing: NoLateWidgetPresentation.Timing) -> String {
    switch timing {
    case .leaveNow: return "지금 출발"
    case .ongoing: return "진행 중"
    case .allDay: return "종일"
    case .departed: return "출발 완료"
    case .routeRequired: return "경로 설정"
    default: return "예정"
    }
  }
}

private struct NoLateWidgetBackgroundModifier: ViewModifier {
  let isAccessory: Bool
  @ViewBuilder
  func body(content: Content) -> some View {
    if #available(iOSApplicationExtension 17.0, *) {
      content.containerBackground(for: .widget) {
        if !isAccessory { NoLateWidgetBackground() }
      }
    } else if isAccessory { content }
    else { content.background(NoLateWidgetBackground()) }
  }
}

private struct NoLateWidgetBackground: View {
  var body: some View {
    Color(uiColor: .systemBackground)
  }
}

private extension Color {
  init(noLateHex: String) {
    let normalized = noLateHex.trimmingCharacters(in: .whitespacesAndNewlines)
      .replacingOccurrences(of: "#", with: "")
    var value: UInt64 = 0
    guard normalized.count == 6, Scanner(string: normalized).scanHexInt64(&value) else {
      self = noLateAccent
      return
    }
    self.init(red: Double((value >> 16) & 0xff) / 255,
              green: Double((value >> 8) & 0xff) / 255,
              blue: Double(value & 0xff) / 255)
  }
}
