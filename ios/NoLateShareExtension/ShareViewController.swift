import PDFKit
import ImageIO
import Vision
import Security
import UIKit
import UniformTypeIdentifiers
import CoreText

private let noLateSharedKeychainAccessGroup = "457QQLB6H6.com.anonymous.nolatefe"

private struct APIEnvelope<Value: Decodable>: Decodable {
  let success: Bool
  let data: Value?
  let errorMessage: String?
}

private struct SharedPlace: Codable {
  let name: String?
  let address: String?
  let lat: Double?
  let lng: Double?
}

private enum SharedContent {
  case schedule(String)
  case korail(KorailSchedule)
  case ticket(TrainTicketDraft, source: String)
  case needsTicketContent
}

private func recognizeTicket(in image: CGImage, requiresSmartTicketLayout: Bool = false) throws -> TrainTicketDraft {
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate; request.recognitionLanguages = ["ko-KR", "en-US"]
  request.usesLanguageCorrection = false
  try VNImageRequestHandler(cgImage: image).perform([request])
  var lines: [TicketImageRegion] = []
  var words: [TicketImageRegion] = []
  for observation in request.results ?? [] {
    guard let candidate = observation.topCandidates(1).first else { continue }
    let line = TicketImageRegion(text: candidate.string, bounds: observation.boundingBox)
    lines.append(line)
    let tokens = candidate.string.split(whereSeparator: \.isWhitespace)
    if tokens.count == 1 {
      words.append(TicketImageRegion(text: String(tokens[0]), bounds: line.bounds))
    } else {
      for token in tokens {
        guard let box = try? candidate.boundingBox(for: token.startIndex..<token.endIndex) else { continue }
        words.append(TicketImageRegion(text: String(token), bounds: box.boundingBox))
      }
    }
  }
  return TrainTicketDraft.parseImage(lines: lines, words: words, requiresSmartTicketLayout: requiresSmartTicketLayout)
}

private struct ParseResult: Decodable {
  let title: String?
  let notes: String?
  let startAt: String?
  let endAt: String?
  let hasExplicitEndTime: Bool?
  let needsReview: Bool?
  let destination: SharedPlace?
}

private struct ScheduleCategory: Decodable {
  let id: String
  let title: String
  let color: String
  let shared: Bool?
  let sharePermission: String?
  let calendarId: Int?

  private enum CodingKeys: String, CodingKey { case id, title, color, shared, sharePermission, calendarId }

  var canWrite: Bool {
    if let sharePermission { return ["EDITOR", "OWNER", "CO_OWNER"].contains(sharePermission.uppercased()) }
    return shared != true
  }

  init(from decoder: Decoder) throws {
    let container = try decoder.container(keyedBy: CodingKeys.self)
    if let value = try? container.decode(String.self, forKey: .id) {
      id = value
    } else if let value = try? container.decode(Int.self, forKey: .id) {
      id = String(value)
    } else {
      throw DecodingError.dataCorruptedError(
        forKey: .id,
        in: container,
        debugDescription: "카테고리 id가 없습니다."
      )
    }
    title = (try? container.decode(String.self, forKey: .title)) ?? "카테고리"
    color = (try? container.decode(String.self, forKey: .color)) ?? "#5A96FF"
    calendarId = try container.decodeIfPresent(Int.self, forKey: .calendarId)
    shared = try? container.decode(Bool.self, forKey: .shared)
    sharePermission = try? container.decode(String.self, forKey: .sharePermission)
  }
}

private struct ShareCalendar: Decodable {
  let id: Int
  let title: String
  let status: String
  let myRole: String
  var color: String? = nil

  var writable: Bool { status == "ACTIVE" && ["OWNER", "CO_OWNER", "EDITOR"].contains(myRole) }
}

// The share extension runs outside React Native. Match the app's type roles and respect Dynamic Type.
enum ShareTypography {
  static func font(_ style: UIFont.TextStyle, _ size: CGFloat, _ weight: UIFont.Weight) -> UIFont {
    UIFontMetrics(forTextStyle: style).scaledFont(for: .systemFont(ofSize: size, weight: weight))
  }

  static var label: UIFont { font(.subheadline, 14, .medium) }
  static var value: UIFont { font(.body, 15, .semibold) }
  static var body: UIFont { font(.body, 15, .medium) }
  static var navigation: UIFont { font(.headline, 16, .bold) }
  static var action: UIFont { font(.headline, 15, .bold) }
}

/// One accessible menu per row. The label and value share a baseline, including in ticket review.
private final class DestinationRow: UIButton {
  private let field = UILabel()
  private let value = UILabel()
  private let dot = UIView()

  init(_ title: String) {
    super.init(frame: .zero)
    showsMenuAsPrimaryAction = true
    accessibilityLabel = title
    field.text = title
    field.font = ShareTypography.label
    field.textColor = ShareTicketColors.detail
    field.setContentCompressionResistancePriority(.required, for: .horizontal)
    value.font = ShareTypography.value
    value.textColor = ShareTicketColors.text
    value.textAlignment = .right
    value.numberOfLines = 0
    value.lineBreakStrategy = .hangulWordPriority
    for label in [field, value] { label.adjustsFontForContentSizeCategory = true }
    dot.layer.cornerRadius = 4.5
    let arrow = UIImageView(image: ShareViewController.outlineIcon(62006, size: 16))
    arrow.tintColor = ShareTicketColors.detail
    arrow.contentMode = .center
    let spacer = UIView()
    let row = UIStackView(arrangedSubviews: [field, spacer, dot, value, arrow])
    row.alignment = .center
    row.spacing = 8
    row.setCustomSpacing(0, after: spacer)
    row.isUserInteractionEnabled = false
    row.translatesAutoresizingMaskIntoConstraints = false
    addSubview(row)
    NSLayoutConstraint.activate([
      dot.widthAnchor.constraint(equalToConstant: 9), dot.heightAnchor.constraint(equalToConstant: 9),
      arrow.widthAnchor.constraint(equalToConstant: 18),
      heightAnchor.constraint(greaterThanOrEqualToConstant: 56),
      row.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 16),
      row.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -16),
      row.topAnchor.constraint(equalTo: topAnchor, constant: 12),
      row.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -12),
    ])
  }
  required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }
  override var isHighlighted: Bool { didSet { alpha = isHighlighted ? 0.6 : 1 } }

  func update(_ text: String, color: String?, choices: [UIAction]) {
    value.text = text
    accessibilityValue = text
    dot.isHidden = color == nil
    dot.backgroundColor = color.flatMap { hex in
      guard hex.count == 7, hex.first == "#", let rgb = UInt32(hex.dropFirst(), radix: 16) else { return nil }
      return ShareTicketColors.color(rgb)
    } ?? ShareTicketColors.accent
    menu = UIMenu(title: accessibilityLabel ?? "", children: choices)
  }
}

/// Both the review screen and the text share sheet submit this exact category/calendar pair.
private final class ShareDestinationPicker: UIStackView {
  private let calendars: [ShareCalendar]
  private let categories: [ScheduleCategory]
  private let calendarButton = DestinationRow("캘린더")
  private let categoryButton = DestinationRow("카테고리")
  private(set) var selected: ScheduleCategory
  var location: String {
    let title = calendars.first { $0.id == selected.calendarId }?.title ?? "개인 일정"
    return "\(title) · \(selected.title)"
  }

  init(calendars: [ShareCalendar], categories: [ScheduleCategory]) throws {
    let writable = calendars.filter { $0.writable }
    let allowed = categories.filter { category in
      category.canWrite && (category.calendarId.map { id in writable.contains { $0.id == id } } ?? true)
    }
    guard let first = allowed.first(where: { $0.calendarId == nil && $0.shared != true }) ?? allowed.first else {
      throw ShareAPIError.server("저장할 카테고리가 없어요. NoLate에서 카테고리를 먼저 만들어 주세요.")
    }
    self.categories = allowed
    self.calendars = writable.filter { cal in allowed.contains { $0.calendarId == cal.id } }
    selected = first
    super.init(frame: .zero)
    axis = .vertical
    backgroundColor = ShareTicketColors.surface
    layer.cornerRadius = 16
    layer.cornerCurve = .continuous
    let divider = UIView()
    let rule = UIView()
    rule.backgroundColor = ShareTicketColors.separator
    rule.translatesAutoresizingMaskIntoConstraints = false
    divider.addSubview(rule)
    NSLayoutConstraint.activate([
      divider.heightAnchor.constraint(equalToConstant: 1 / max(traitCollection.displayScale, 1)),
      rule.topAnchor.constraint(equalTo: divider.topAnchor), rule.bottomAnchor.constraint(equalTo: divider.bottomAnchor),
      rule.leadingAnchor.constraint(equalTo: divider.leadingAnchor, constant: 16),
      rule.trailingAnchor.constraint(equalTo: divider.trailingAnchor, constant: -16),
    ])
    addArrangedSubview(calendarButton)
    addArrangedSubview(divider)
    addArrangedSubview(categoryButton)
    refresh()
  }
  required init(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  private func refresh() {
    let calendarId = selected.calendarId
    let calendar = calendars.first { $0.id == calendarId }
    var options: [(Int?, String)] = calendars.map { ($0.id, $0.title) }
    if categories.contains(where: { $0.calendarId == nil }) { options.insert((nil, "개인 일정"), at: 0) }
    calendarButton.update(calendar?.title ?? "개인 일정", color: calendar?.color, choices: options.map { id, name in
      UIAction(title: name, state: id == calendarId ? .on : .off) { [weak self] _ in
        guard let self, id != self.selected.calendarId,
              let category = self.categories.first(where: { $0.calendarId == id }) else { return }
        self.selected = category
        self.refresh()
      }
    })
    let scoped = categories.filter { $0.calendarId == calendarId }
    categoryButton.update(selected.title, color: selected.color, choices: scoped.map { category in
      UIAction(title: category.title, state: category.id == selected.id ? .on : .off) { [weak self] _ in
        self?.selected = category
        self?.refresh()
      }
    })
  }
}

private struct AuthTokens: Decodable, Sendable {
  let accessToken: String
  let refreshToken: String
}

private struct SavedSchedule: Decodable {
  let id: String

  private enum CodingKeys: String, CodingKey { case id }

  init(from decoder: Decoder) throws {
    let container = try decoder.container(keyedBy: CodingKeys.self)
    if let value = try? container.decode(String.self, forKey: .id) {
      id = value
    } else {
      id = String(try container.decode(Int.self, forKey: .id))
    }
  }
}

private struct ScheduleImportResult: Decodable {
  let schedule: SavedSchedule
  let created: Bool
}

private enum ShareAPIError: LocalizedError {
  case loginRequired
  case invalidResponse
  case server(String)

  var errorDescription: String? {
    switch self {
    case .loginRequired:
      return "NoLate 앱에서 먼저 로그인해 주세요."
    case .invalidResponse:
      return "응답을 확인하지 못했어요. 잠시 후 다시 시도해 주세요."
    case .server(let message):
      return message
    }
  }
}

private actor ShareTokenRefreshCoordinator {
  private var refreshTask: Task<AuthTokens?, Never>?

  func refresh(using operation: @escaping @Sendable () async -> AuthTokens?) async -> AuthTokens? {
    if let refreshTask { return await refreshTask.value }
    let task = Task { await operation() }
    refreshTask = task
    let tokens = await task.value
    refreshTask = nil
    return tokens
  }
}

private final class ShareAPIClient {
  private let session: URLSession
  private var baseURL: URL
  private var accessToken: String?
  private let refreshCoordinator = ShareTokenRefreshCoordinator()
  private let accessTokenKey = "nolte_access_token"
  private let refreshTokenKey = "nolte_refresh_token"
  private let apiBaseURLKey = "nolate_auth_api_base_url"

  init() {
    let configured = Bundle.main.object(forInfoDictionaryKey: "NoLateAPIBaseURL") as? String
    baseURL = URL(string: configured ?? "https://nolate.jinuk.dev")!
    let configuration = URLSessionConfiguration.ephemeral
    configuration.timeoutIntervalForRequest = 15
    configuration.timeoutIntervalForResource = 25
    session = URLSession(configuration: configuration)
    if let sharedAPIBaseURL = readKeychain(apiBaseURLKey),
       let url = URL(string: sharedAPIBaseURL),
       isAllowedAPIBaseURL(url) {
      baseURL = url
    }
    accessToken = normalizedCredential(readKeychain(accessTokenKey))
  }

  private func isAllowedAPIBaseURL(_ url: URL) -> Bool {
    #if DEBUG
      return ["http", "https"].contains(url.scheme?.lowercased() ?? "")
    #else
      return url.scheme?.lowercased() == "https"
    #endif
  }

  var isLoggedIn: Bool {
    accessToken != nil || normalizedCredential(readKeychain(refreshTokenKey)) != nil
  }

  func get<Value: Decodable>(_ path: String) async throws -> Value {
    try await request(
      url: baseURL.appendingPathComponent(path),
      method: "GET",
      body: nil,
      retrying: true
    )
  }

  func post<Value: Decodable>(_ path: String, json: [String: Any]) async throws -> Value {
    let body = try JSONSerialization.data(withJSONObject: json)
    return try await request(
      url: baseURL.appendingPathComponent(path),
      method: "POST",
      body: body,
      retrying: true
    )
  }

  private func request<Value: Decodable>(
    url: URL,
    method: String,
    body: Data?,
    retrying: Bool
  ) async throws -> Value {
    guard let token = accessToken else {
      if retrying, await refreshTokens() {
        return try await request(url: url, method: method, body: body, retrying: false)
      }
      throw ShareAPIError.loginRequired
    }

    var request = URLRequest(url: url)
    request.httpMethod = method
    request.httpBody = body
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    let (data, response) = try await session.data(for: request)
    guard let http = response as? HTTPURLResponse else { throw ShareAPIError.invalidResponse }

    if http.statusCode == 401 {
      if retrying, await refreshTokens() {
        return try await self.request(url: url, method: method, body: body, retrying: false)
      }
      throw ShareAPIError.loginRequired
    }

    guard (200..<300).contains(http.statusCode) else {
      let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
      let message = object?["errorMessage"] as? String ?? object?["message"] as? String
      throw ShareAPIError.server(message ?? "잠시 후 다시 시도해 주세요.")
    }

    let envelope = try JSONDecoder().decode(APIEnvelope<Value>.self, from: data)
    guard envelope.success, let value = envelope.data else {
      throw ShareAPIError.server(envelope.errorMessage ?? "잠시 후 다시 시도해 주세요.")
    }
    return value
  }

  private func refreshTokens() async -> Bool {
    guard let refreshToken = normalizedCredential(readKeychain(refreshTokenKey)) else { return false }
    let refreshURL = baseURL.appendingPathComponent("api/member/auth/refresh")
    let session = session
    guard let tokens = await refreshCoordinator.refresh(using: {
      var request = URLRequest(url: refreshURL)
      request.httpMethod = "POST"
      request.setValue("application/json", forHTTPHeaderField: "Content-Type")
      request.httpBody = try? JSONSerialization.data(withJSONObject: ["refreshToken": refreshToken])
      guard let (data, response) = try? await session.data(for: request),
            let http = response as? HTTPURLResponse,
            (200..<300).contains(http.statusCode),
            let envelope = try? JSONDecoder().decode(APIEnvelope<AuthTokens>.self, from: data),
            envelope.success else { return nil }
      return envelope.data
    }) else { return false }

    guard let accessToken = normalizedCredential(tokens.accessToken),
          let refreshToken = normalizedCredential(tokens.refreshToken) else { return false }
    let accessSaved = writeKeychain(accessToken, key: accessTokenKey)
    let refreshSaved = writeKeychain(refreshToken, key: refreshTokenKey)
    guard accessSaved, refreshSaved else {
      deleteKeychain(accessTokenKey, services: ["app:no-auth", "app"])
      deleteKeychain(refreshTokenKey, services: ["app:no-auth", "app"])
      self.accessToken = nil
      return false
    }
    // Once the new shared service has both credentials, remove values left by
    // older builds so a later logout cannot accidentally fall back to them.
    deleteKeychain(accessTokenKey, services: ["app"])
    deleteKeychain(refreshTokenKey, services: ["app"])
    self.accessToken = accessToken
    return true
  }

  private func normalizedCredential(_ value: String?) -> String? {
    guard let normalized = value?.trimmingCharacters(in: .whitespacesAndNewlines),
          !normalized.isEmpty else { return nil }
    return normalized
  }

  private func keychainQuery(_ key: String, service: String) -> [String: Any] {
    let encoded = Data(key.utf8)
    return [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrGeneric as String: encoded,
      kSecAttrAccount as String: encoded,
      kSecAttrAccessGroup as String: noLateSharedKeychainAccessGroup,
    ]
  }

  private func readKeychain(_ key: String) -> String? {
    for service in ["app:no-auth", "app"] {
      var query = keychainQuery(key, service: service)
      query[kSecMatchLimit as String] = kSecMatchLimitOne
      query[kSecReturnData as String] = true
      var item: CFTypeRef?
      if SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
         let data = item as? Data,
         let value = String(data: data, encoding: .utf8) {
        return value
      }
    }
    return nil
  }

  @discardableResult
  private func writeKeychain(_ value: String, key: String) -> Bool {
    var query = keychainQuery(key, service: "app:no-auth")
    let data = Data(value.utf8)
    let update = [kSecValueData as String: data]
    var status = SecItemUpdate(query as CFDictionary, update as CFDictionary)
    if status == errSecItemNotFound {
      query[kSecValueData as String] = data
      query[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlocked
      status = SecItemAdd(query as CFDictionary, nil)
    }
    return status == errSecSuccess
  }

  private func deleteKeychain(_ key: String, services: [String] = ["app:no-auth"]) {
    for service in services {
      SecItemDelete(keychainQuery(key, service: service) as CFDictionary)
    }
  }
}

enum ShareTicketColors {
  static let background = themed(light: 0xFFFFFF, dark: 0x16181D)
  static let previewPage = themed(light: 0xF2F2F7, dark: 0x16181D)
  static let previewCard = themed(light: 0xFFFFFF, dark: 0x24272E)
  static let text = themed(light: 0x172131, dark: 0xF6F7FA)
  static let detail = themed(light: 0x526174, dark: 0xBDC3CD)
  static let surface = themed(light: 0xF2F5F9, dark: 0x24272E)
  static let separator = themed(light: 0xE1E7EF, dark: 0x393E48)
  static let accent = themed(light: 0x205DD1, dark: 0xA5C9FF)
  static let action = color(0x205DD1)
  static let success = themed(light: 0x14754C, dark: 0xA2E6BF)
  static let successSurface = themed(light: 0xE5F6ED, dark: 0x1E3E35)
  static let warning = themed(light: 0x9B4C16, dark: 0xFFC291)
  static let warningSurface = themed(light: 0xFFF0E3, dark: 0x463127)
  static let error = themed(light: 0xAB2E32, dark: 0xFFB9BC)

  private static func themed(light: UInt32, dark: UInt32) -> UIColor {
    UIColor { color($0.userInterfaceStyle == .dark ? dark : light) }
  }

  fileprivate static func color(_ value: UInt32) -> UIColor {
    UIColor(red: CGFloat((value >> 16) & 255) / 255, green: CGFloat((value >> 8) & 255) / 255,
            blue: CGFloat(value & 255) / 255, alpha: 1)
  }
}

/// A date suggested by the parser is never committed without reviewing the draft.
@MainActor
private final class SharedScheduleReview {
  let title = UITextField()
  let place = UITextField()
  let start = UIDatePicker()
  let end = UIDatePicker()
  let hasEnd: Bool
  let needsDate: Bool
  let error = UILabel()
  private var pickedStart = false
  var requiresStartConfirmation: Bool { needsDate && !pickedStart }

  init(title: String, place: String?, date: Date?, endDate: Date?) {
    hasEnd = endDate != nil
    needsDate = date == nil
    self.title.text = title
    self.place.text = place
    for (field, name) in [(self.title, "일정 제목"), (self.place, "장소")] {
      field.font = ShareTypography.value
      field.adjustsFontForContentSizeCategory = true
      field.textColor = ShareTicketColors.text
      field.placeholder = name
      field.accessibilityLabel = name
      field.clearButtonMode = .whileEditing
      field.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
      field.returnKeyType = .done
      field.addAction(UIAction { [weak field] _ in field?.resignFirstResponder() }, for: .editingDidEndOnExit)
    }
    self.title.font = ShareTypography.font(.headline, 18, .bold)
    for (picker, name) in [(start, "시작"), (end, "종료")] {
      picker.datePickerMode = .dateAndTime
      picker.preferredDatePickerStyle = .compact
      picker.locale = Locale(identifier: "ko_KR")
      picker.timeZone = TimeZone(identifier: "Asia/Seoul")
      picker.tintColor = ShareTicketColors.accent
      picker.accessibilityLabel = name + " 날짜와 시간"
      picker.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
      picker.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
    }
    // Round to the displayed minute so a new schedule never inherits hidden seconds.
    start.date = date ?? Date(timeIntervalSince1970: ceil(Date().timeIntervalSince1970 / 3600) * 3600)
    if let endDate { end.date = endDate }
    start.addAction(UIAction { [weak self] _ in
      self?.pickedStart = true
      self?.error.isHidden = true
    }, for: .valueChanged)
    error.isHidden = true
    error.textColor = ShareTicketColors.error
    error.font = ShareTypography.label
    error.numberOfLines = 0
    error.adjustsFontForContentSizeCategory = true
  }

  func validate() -> Bool {
    let text = title.text?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    if text.isEmpty || text.count > 120 {
      error.text = "일정 제목을 1~120자로 입력해 주세요."
      title.becomeFirstResponder()
    } else if hasEnd && end.date <= start.date {
      error.text = "종료 시각을 시작 시각보다 늦게 설정해 주세요."
    } else {
      return true
    }
    error.isHidden = false
    UIAccessibility.post(notification: .announcement, argument: error.text)
    return false
  }
}

final class ShareViewController: UIViewController {
  private static let brandColor = UIColor(
    red: 36.0 / 255.0,
    green: 107.0 / 255.0,
    blue: 254.0 / 255.0,
    alpha: 1
  )

  private let api = ShareAPIClient()
  private let iconContainer = UIView()
  private let iconView = UIImageView()
  private let titleLabel = UILabel()
  private let messageLabel = UILabel()
  private let savedNameLabel = UILabel()
  private let primaryButton = UIButton(type: .system)
  private let secondaryButton = UIButton(type: .system)
  private let statusActions = UIStackView()
  private let closeButton = UIButton(type: .system)
  private let statusScroll = UIScrollView()
  private var sharedText = ""
  private var saveTask: Task<Void, Never>?
  private enum PrimaryAction { case openApp, finish }
  private var destinationContinuation: CheckedContinuation<ScheduleCategory?, Never>?
  private var savedLocation: String?
  private var primaryAction: PrimaryAction = .finish
  private var hasFinished = false
  private var hasAppeared = false
  private var pendingSave: (title: String, created: Bool)?
  private var usesStandardLayout: Bool { !traitCollection.preferredContentSizeCategory.isAccessibilityCategory }

  private static let secondaryContent = UIColor { traits in
    traits.userInterfaceStyle == .dark
      ? UIColor(red: 161 / 255, green: 167 / 255, blue: 179 / 255, alpha: 1)
      : UIColor(red: 98 / 255, green: 105 / 255, blue: 119 / 255, alpha: 1)
  }

  private static let outlineFontName: String? = {
    guard let url = Bundle.main.url(forResource: "Ionicons", withExtension: "ttf"),
          let provider = CGDataProvider(url: url as CFURL),
          let font = CGFont(provider), let name = font.postScriptName else { return nil }
    CTFontManagerRegisterGraphicsFont(font, nil)
    return name as String
  }()

  static func outlineIcon(_ code: UInt32, size: CGFloat) -> UIImage? {
    guard let name = outlineFontName, let font = UIFont(name: name, size: size),
          let scalar = UnicodeScalar(code) else {
      assertionFailure("The bundled NoLate outline font is unavailable")
      return nil
    }
    let glyph = String(scalar) as NSString
    let attributes: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: UIColor.black]
    let measured = glyph.size(withAttributes: attributes)
    return UIGraphicsImageRenderer(size: CGSize(width: size, height: size)).image { _ in
      glyph.draw(at: CGPoint(x: (size - measured.width) / 2, y: (size - measured.height) / 2), withAttributes: attributes)
    }.withRenderingMode(.alwaysTemplate)
  }

  override func viewDidLoad() {
    super.viewDidLoad()
    configureUI()
    saveTask = Task { @MainActor [weak self] in
      await self?.saveSharedSchedule()
    }
  }

  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    hasAppeared = true
    if let pendingSave {
      self.pendingSave = nil
      showSaved(title: pendingSave.title, created: pendingSave.created)
    }
  }

  private func configureUI() {
    let standard = usesStandardLayout
    let sceneSize: CGFloat = standard ? 82 : 88
    let logoSize: CGFloat = standard ? 74 : sceneSize
    view.backgroundColor = standard ? ShareTicketColors.background : .systemBackground
    view.tintColor = Self.brandColor

    iconView.image = UIImage(named: "nolate-loading-mark")
    iconView.tintColor = Self.brandColor
    iconContainer.backgroundColor = .clear
    iconContainer.layer.cornerRadius = 22
    iconView.contentMode = .scaleAspectFit
    iconView.translatesAutoresizingMaskIntoConstraints = false
    iconContainer.addSubview(iconView)
    NSLayoutConstraint.activate([
      iconContainer.widthAnchor.constraint(equalToConstant: sceneSize),
      iconContainer.heightAnchor.constraint(equalToConstant: sceneSize),
      iconView.centerXAnchor.constraint(equalTo: iconContainer.centerXAnchor),
      iconView.centerYAnchor.constraint(equalTo: iconContainer.centerYAnchor),
      iconView.widthAnchor.constraint(equalToConstant: logoSize),
      iconView.heightAnchor.constraint(equalToConstant: logoSize),
    ])

    titleLabel.text = "공유한 내용을 확인하고 있어요"
    titleLabel.font = UIFontMetrics(forTextStyle: .title2).scaledFont(for: .systemFont(ofSize: standard ? 24 : 22, weight: standard ? .bold : .semibold))
    titleLabel.textColor = standard ? ShareTicketColors.text : .label
    titleLabel.adjustsFontForContentSizeCategory = true
    titleLabel.textAlignment = .center
    titleLabel.numberOfLines = 0
    titleLabel.accessibilityTraits.insert(.header)

    messageLabel.isHidden = true
    messageLabel.font = .preferredFont(forTextStyle: standard ? .subheadline : .body)
    messageLabel.adjustsFontForContentSizeCategory = true
    messageLabel.textColor = standard ? ShareTicketColors.detail : Self.secondaryContent
    messageLabel.textAlignment = .center
    messageLabel.numberOfLines = 0

    let nameFont = UIFont.preferredFont(forTextStyle: .headline)
    savedNameLabel.font = nameFont
    savedNameLabel.textColor = standard ? ShareTicketColors.text : .label
    savedNameLabel.adjustsFontForContentSizeCategory = true
    savedNameLabel.textAlignment = .center
    savedNameLabel.numberOfLines = 0
    savedNameLabel.isHidden = true

    var primaryConfiguration = UIButton.Configuration.filled()
    primaryConfiguration.title = "NoLate 열기"
    primaryConfiguration.baseBackgroundColor = ShareTicketColors.action
    primaryConfiguration.baseForegroundColor = .white
    primaryConfiguration.cornerStyle = .fixed
    primaryConfiguration.background.cornerRadius = 14
    primaryConfiguration.contentInsets = NSDirectionalEdgeInsets(top: 15, leading: 24, bottom: 15, trailing: 24)
    primaryConfiguration.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { attributes in
      var attributes = attributes
      attributes.font = ShareTypography.action
      return attributes
    }
    primaryButton.configuration = primaryConfiguration
    primaryButton.addTarget(self, action: #selector(performPrimaryAction), for: .touchUpInside)
    primaryButton.isHidden = true

    var secondaryConfiguration = UIButton.Configuration.plain()
    secondaryConfiguration.title = "닫기"
    secondaryConfiguration.baseForegroundColor = Self.secondaryContent
    secondaryButton.configuration = secondaryConfiguration
    secondaryButton.addTarget(self, action: #selector(closeStatus), for: .touchUpInside)
    secondaryButton.isHidden = true

    statusScroll.translatesAutoresizingMaskIntoConstraints = false
    statusScroll.contentInsetAdjustmentBehavior = .never
    statusScroll.accessibilityIdentifier = "share-status-scroll"
    let content = UIView()
    content.translatesAutoresizingMaskIntoConstraints = false
    statusScroll.addSubview(content)
    view.addSubview(statusScroll)

    var closeConfiguration = UIButton.Configuration.plain()
    // Ionicons close-circle-outline, from the same font used by the app.
    closeConfiguration.image = Self.outlineIcon(62028, size: 24)
    closeConfiguration.baseForegroundColor = Self.secondaryContent
    closeButton.configuration = closeConfiguration
    closeButton.accessibilityLabel = "공유 창 닫기"
    closeButton.addTarget(self, action: #selector(closeStatus), for: .touchUpInside)
    closeButton.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(closeButton)

    statusActions.addArrangedSubview(primaryButton)
    statusActions.addArrangedSubview(secondaryButton)
    statusActions.axis = .vertical
    statusActions.spacing = 4
    statusActions.isHidden = true
    let stack = UIStackView(arrangedSubviews: [iconContainer, titleLabel, savedNameLabel, messageLabel, statusActions])
    stack.axis = .vertical
    stack.alignment = .center
    stack.spacing = standard ? 12 : 18
    stack.setCustomSpacing(standard ? 18 : 24, after: iconContainer)
    stack.setCustomSpacing(standard ? 16 : 28, after: messageLabel)
    stack.translatesAutoresizingMaskIntoConstraints = false
    content.addSubview(stack)

    let fitViewport = content.heightAnchor.constraint(equalTo: statusScroll.frameLayoutGuide.heightAnchor)
    fitViewport.priority = .defaultLow
    // The result adds rows below the mark. Keep the landing point independent of those rows.
    let markLane = UILayoutGuide()
    content.addLayoutGuide(markLane)
    let pinMark = iconContainer.centerYAnchor.constraint(equalTo: markLane.bottomAnchor)
    pinMark.priority = .defaultHigh
    let actionHeights = [(primaryButton, CGFloat(standard ? 46 : 54)), (secondaryButton, CGFloat(44))].map { button, height in
      let constraint = button.heightAnchor.constraint(greaterThanOrEqualToConstant: height)
      constraint.priority = .defaultHigh
      return constraint
    }
    let safeArea = view.safeAreaLayoutGuide
    // Reserve room for the fixed close button. The result stays centered when it fits.
    let statusPadding: CGFloat = 68
    let actionWidth = standard
      ? statusActions.widthAnchor.constraint(equalToConstant: 270)
      : statusActions.widthAnchor.constraint(equalTo: stack.widthAnchor)
    if standard { actionWidth.priority = .defaultHigh }

    NSLayoutConstraint.activate([
      statusScroll.topAnchor.constraint(equalTo: safeArea.topAnchor),
      statusScroll.bottomAnchor.constraint(equalTo: safeArea.bottomAnchor),
      statusScroll.leadingAnchor.constraint(equalTo: safeArea.leadingAnchor),
      statusScroll.trailingAnchor.constraint(equalTo: safeArea.trailingAnchor),
      content.topAnchor.constraint(equalTo: statusScroll.contentLayoutGuide.topAnchor),
      content.bottomAnchor.constraint(equalTo: statusScroll.contentLayoutGuide.bottomAnchor),
      content.leadingAnchor.constraint(equalTo: statusScroll.contentLayoutGuide.leadingAnchor),
      content.trailingAnchor.constraint(equalTo: statusScroll.contentLayoutGuide.trailingAnchor),
      content.widthAnchor.constraint(equalTo: statusScroll.frameLayoutGuide.widthAnchor),
      fitViewport,
      closeButton.topAnchor.constraint(equalTo: safeArea.topAnchor, constant: 14),
      closeButton.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
      closeButton.widthAnchor.constraint(greaterThanOrEqualToConstant: 44),
      closeButton.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
      markLane.topAnchor.constraint(equalTo: content.topAnchor),
      markLane.leadingAnchor.constraint(equalTo: content.leadingAnchor),
      markLane.trailingAnchor.constraint(equalTo: content.trailingAnchor),
      markLane.heightAnchor.constraint(equalTo: statusScroll.frameLayoutGuide.heightAnchor, multiplier: 0.36),
      pinMark,
      stack.topAnchor.constraint(greaterThanOrEqualTo: content.topAnchor, constant: statusPadding),
      stack.bottomAnchor.constraint(lessThanOrEqualTo: content.bottomAnchor, constant: -statusPadding),
      stack.leadingAnchor.constraint(equalTo: content.leadingAnchor, constant: 28),
      stack.trailingAnchor.constraint(equalTo: content.trailingAnchor, constant: -28),
      statusActions.widthAnchor.constraint(lessThanOrEqualTo: stack.widthAnchor),
      actionWidth,
    ] + actionHeights)
  }

  @MainActor
  private func saveSharedSchedule() async {
    defer { saveTask = nil }
    do {
      try Task.checkCancellation()
      guard api.isLoggedIn else { throw ShareAPIError.loginRequired }
      switch try await extractSharedContent() {
      case let .schedule(text):
        sharedText = text
      case let .korail(trip):
        let picker = try await loadDestinations()
        let category = try await confirmDestination(picker, title: trip.title, date: trip.start, end: trip.end)
        try Task.checkCancellation()
        beginSaving()
        let result: ScheduleImportResult = try await api.post("api/schedules/import", json: trip.request(
          category: ["id": category.id, "title": category.title, "color": category.color],
          calendarId: category.calendarId
        ))
        try Task.checkCancellation()
        showSaved(title: trip.title, created: result.created)
        return
      case let .ticket(draft, source):
        try await importTrainTicket(draft: draft, source: source)
        return
      case .needsTicketContent:
        showFailure(
          title: "승차권 내용이 필요해요",
          message: "승차권 상세 내용이 전달되지 않았어요. 출발·도착 정보가 보이는 승차권을 캡처해 사진 앱에서 공유해 주세요. 카카오톡에서는 ‘Safari로 열기’로 승차권을 연 뒤 다시 공유할 수도 있어요."
        )
        return
      }
      try Task.checkCancellation()
      guard !sharedText.isEmpty else { throw ShareAPIError.server("공유할 일정 내용을 선택한 뒤 다시 시도해 주세요.") }

      let referenceDateFormatter = DateFormatter()
      referenceDateFormatter.calendar = Calendar(identifier: .gregorian)
      referenceDateFormatter.locale = Locale(identifier: "en_US_POSIX")
      referenceDateFormatter.timeZone = TimeZone(identifier: "Asia/Seoul")
      referenceDateFormatter.dateFormat = "yyyy-MM-dd"

      async let destinations = loadDestinations()
      let parsed: ParseResult?
      do {
        parsed = try await api.post("api/schedules/parse", json: [
          "text": sharedText,
          "inputType": "SHARE_TEXT",
          "referenceDate": referenceDateFormatter.string(from: Date()),
          "defaultDurationMinutes": 60,
        ]) as ParseResult
      } catch ShareAPIError.server {
        // Let the user enter the original text manually when analysis is unavailable.
        // Authentication, cancellation and transport failures keep their own handling.
        parsed = nil
      }
      let picker = try await destinations
      try Task.checkCancellation()
      let formatter = ISO8601DateFormatter()
      let suggestedStart = parseAPIDate(parsed?.startAt)
      let suggestedEnd = parsed?.hasExplicitEndTime == true ? parseAPIDate(parsed?.endAt) : nil
      let fallback = sharedText.split(whereSeparator: \.isNewline).first.map(String.init)
      let title = String((normalizedText(parsed?.title) ?? fallback ?? "공유한 일정").prefix(120))
      let place = normalizedText(parsed?.destination?.name) ?? normalizedText(parsed?.destination?.address)
      let reviewNeeded = parsed?.needsReview == true || suggestedStart == nil ||
        (parsed?.hasExplicitEndTime == true && (suggestedEnd ?? .distantPast) <= (suggestedStart ?? .distantPast))
      let review = reviewNeeded
        ? SharedScheduleReview(title: title, place: place, date: suggestedStart, endDate: suggestedEnd)
        : nil
      let category = try await confirmDestination(picker, title: title, date: suggestedStart ?? Date(),
          end: suggestedEnd, place: place, notes: sharedText, review: review)
      guard let startAt = review?.start.date ?? suggestedStart else { throw ShareAPIError.invalidResponse }
      let explicitEndAt = review?.hasEnd == true ? review?.end.date : suggestedEnd
      let scheduleTitle = normalizedText(review?.title.text) ?? title
      let locationName = review == nil ? place : normalizedText(review?.place.text)
      // Never retain the original coordinates when the user corrects the destination.
      let destination = locationName == place
        ? parsed?.destination.flatMap { placeJSON($0) }
        : locationName.map { ["name": $0] as [String: Any] }
      let payload = compactJSON([
        "calendarId": category.calendarId,
        "title": scheduleTitle,
        "startAt": formatter.string(from: startAt),
        "endAt": formatter.string(from: explicitEndAt ?? startAt),
        "hasEndTime": explicitEndAt != nil,
        "allDay": false,
        "destination": destination,
        "locationName": locationName,
        "category": ["id": category.id, "title": category.title, "color": category.color],
        "notes": sharedText,
        "notificationEnabled": false,
        "routeSetupRequired": true,
      ])
      try Task.checkCancellation()
      beginSaving()
      let _: SavedSchedule = try await api.post("api/schedules", json: payload)
      try Task.checkCancellation()
      showSaved(title: scheduleTitle)
    } catch is CancellationError {
      return
    } catch ShareAPIError.loginRequired {
      showFailure(title: "로그인이 필요해요", message: "NoLate에서 로그인한 뒤 원래 앱에서 다시 공유해 주세요.", canOpenApp: true)
    } catch {
      if Task.isCancelled { return }
      let message: String
      if let validation = error as? TrainTicketDraft.ValidationError, let detail = validation.errorDescription {
        message = detail
      } else if let apiError = error as? ShareAPIError, let detail = apiError.errorDescription,
         detail.range(of: "[가-힣]", options: .regularExpression) != nil,
         detail.range(of: #"status code|https?://|HTTP\s*\d{3}|Exception|\bSQL\b"#, options: [.regularExpression, .caseInsensitive]) == nil {
        message = detail
      } else if error is URLError {
        message = "네트워크 상태를 확인한 뒤 다시 시도해 주세요."
      } else {
        message = "잠시 후 다시 시도해 주세요."
      }
      showFailure(title: "일정을 저장하지 못했어요", message: message)
    }
  }

  private func parseAPIDate(_ value: String?) -> Date? {
    guard let value else { return nil }

    let fractionalFormatter = ISO8601DateFormatter()
    fractionalFormatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let date = fractionalFormatter.date(from: value) { return date }

    return ISO8601DateFormatter().date(from: value)
  }

  @MainActor
  private func beginSaving() {
    prepareSaving()
    revealSaving()
  }

  private func prepareSaving() {
    if usesStandardLayout { view.backgroundColor = ShareTicketColors.background }
    titleLabel.text = "일정을 저장하고 있어요"
    messageLabel.text = "완료되면 저장한 일정을 보여드릴게요."
    messageLabel.isHidden = false
  }

  private func revealSaving() {
    showStatusHeading()
  }

  @MainActor
  private func showSaved(title: String, created: Bool = true) {
    hasFinished = true
    guard hasAppeared else {
      pendingSave = (title, created)
      return
    }
    view.backgroundColor = usesStandardLayout ? ShareTicketColors.background : .systemBackground
    closeButton.isHidden = true
    secondaryButton.isHidden = true
    titleLabel.text = created ? "일정을 저장했어요" : "이미 저장한 일정이에요"
    savedNameLabel.text = created ? [title, savedLocation].compactMap { $0 }.joined(separator: "\n") : title
    savedNameLabel.isHidden = false
    messageLabel.text = "이동 경로와 알림은 NoLate에서 설정할 수 있어요."
    messageLabel.isHidden = false
    setPrimaryAction(.finish, title: "완료")
    showStatusHeading()
    let showCheck = {
      // Ionicons checkmark-circle-outline.
      self.iconView.contentMode = .center
      self.iconView.image = Self.outlineIcon(61983, size: self.usesStandardLayout ? 46 : 34)
      self.iconView.tintColor = self.usesStandardLayout ? ShareTicketColors.success : UIColor { traits in
        traits.userInterfaceStyle == .dark ? UIColor(red: 69 / 255, green: 212 / 255, blue: 131 / 255, alpha: 1) : UIColor(red: 23 / 255, green: 134 / 255, blue: 73 / 255, alpha: 1)
      }
      self.iconContainer.backgroundColor = self.usesStandardLayout ? ShareTicketColors.successSurface : UIColor.systemGreen.withAlphaComponent(0.12)
    }
    if UIAccessibility.isReduceMotionEnabled || view.window == nil {
      showCheck()
    } else {
      UIView.transition(with: iconContainer, duration: 0.24,
                        options: [.transitionCrossDissolve, .beginFromCurrentState, .allowUserInteraction],
                        animations: showCheck)
    }
  }

  @MainActor
  private func showFailure(title: String, message: String, canOpenApp: Bool = false, appOpenFailed: Bool = false) {
    hasFinished = true
    closeButton.isHidden = true
    secondaryButton.isHidden = !canOpenApp
    if appOpenFailed || usesStandardLayout { view.backgroundColor = usesStandardLayout ? ShareTicketColors.background : .systemBackground }
    // Ionicons close-outline and alert-circle-outline.
    iconView.contentMode = .center
    iconView.image = Self.outlineIcon(usesStandardLayout || appOpenFailed ? 62030 : 61716, size: usesStandardLayout ? 46 : 34)
    iconView.tintColor = usesStandardLayout ? ShareTicketColors.warning : UIColor { traits in
      traits.userInterfaceStyle == .dark ? UIColor(red: 255 / 255, green: 181 / 255, blue: 101 / 255, alpha: 1) : UIColor(red: 143 / 255, green: 74 / 255, blue: 0, alpha: 1)
    }
    iconContainer.backgroundColor = usesStandardLayout ? ShareTicketColors.warningSurface : UIColor.systemOrange.withAlphaComponent(0.12)
    titleLabel.text = title
    messageLabel.text = message
    messageLabel.isHidden = false
    setPrimaryAction(canOpenApp ? .openApp : .finish, title: canOpenApp ? "NoLate 열기" : "닫기")
    showStatusHeading()
  }

  private func showStatusHeading() {
    view.layoutIfNeeded()
    statusScroll.setContentOffset(.zero, animated: false)
    UIAccessibility.post(notification: .screenChanged, argument: titleLabel)
  }

  @MainActor
  private func loadDestinations() async throws -> ShareDestinationPicker {
    async let categories: [ScheduleCategory] = api.get("api/schedule-categories")
    async let calendars: [ShareCalendar] = api.get("api/schedule-calendars")
    return try await ShareDestinationPicker(calendars: calendars, categories: categories)
  }

  private func confirmDestination(_ picker: ShareDestinationPicker, title: String, date: Date,
                                  end: Date? = nil, place: String? = nil, notes: String? = nil,
                                  review: SharedScheduleReview? = nil) async throws -> ScheduleCategory {
    try Task.checkCancellation()
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "ko_KR")
    formatter.timeZone = TimeZone(identifier: "Asia/Seoul")
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.calendar.timeZone = formatter.timeZone
    func formatted(_ value: Date, _ pattern: String) -> String {
      formatter.dateFormat = pattern
      return formatter.string(from: value)
    }

    func label(_ text: String, _ font: UIFont, ink: UIColor = ShareTicketColors.text) -> UILabel {
      let result = UILabel()
      result.font = font
      result.adjustsFontForContentSizeCategory = true
      result.numberOfLines = 0
      result.textColor = ink
      result.text = text
      return result
    }
    func group(_ rows: [UIView], spacing: CGFloat = 8) -> UIStackView {
      let card = UIStackView(arrangedSubviews: rows)
      card.axis = .vertical
      card.spacing = spacing
      card.isLayoutMarginsRelativeArrangement = true
      card.directionalLayoutMargins = .init(top: 16, leading: 16, bottom: 16, trailing: 16)
      card.backgroundColor = ShareTicketColors.previewCard
      card.layer.cornerRadius = 14
      card.layer.cornerCurve = .continuous
      return card
    }
    func detail(_ content: UIView, icon: UInt32) -> UIStackView {
      let image = UIImageView(image: Self.outlineIcon(icon, size: 19))
      image.tintColor = ShareTicketColors.accent
      image.contentMode = .center
      image.widthAnchor.constraint(equalToConstant: 20).isActive = true
      let line = UIStackView(arrangedSubviews: [image, content])
      line.alignment = .center
      line.spacing = 10
      return line
    }
    let heading = label(review == nil ? "일정 미리보기" : "일정 확인", ShareTypography.navigation)
    heading.accessibilityTraits = .header
    heading.textAlignment = .center
    let scroll = UIScrollView()
    scroll.contentInsetAdjustmentBehavior = .never
    let content = UIStackView()
    content.axis = .vertical
    content.spacing = 16
    let name = label(title, ShareTypography.font(.headline, 18, .bold))
    name.accessibilityTraits = .header
    let when = UIStackView()
    when.axis = .vertical
    when.spacing = 4
    func addDate(_ value: Date, prefix: String = "", until: Date? = nil) {
      let day = prefix + formatted(value, "yyyy년 M월 d일 (E)")
      let time = formatted(value, "a h:mm") + (until.map {
        let samePeriod = formatted(value, "a") == formatted($0, "a")
        return " – " + formatted($0, samePeriod ? "h:mm" : "a h:mm")
      } ?? "")
      when.addArrangedSubview(label(day, ShareTypography.label, ink: ShareTicketColors.detail))
      let clock = label(time, ShareTypography.font(.headline, 18, .bold))
      when.addArrangedSubview(clock)
      when.setCustomSpacing(12, after: clock)
    }
    if let review {
      scroll.keyboardDismissMode = .interactive
      let hint = review.needsDate ? "날짜와 시간을 직접 선택해 주세요." : "시작 시각과 장소를 확인해 주세요."
      when.addArrangedSubview(label(hint, ShareTypography.value))
      when.addArrangedSubview(review.start)
      if review.hasEnd {
        when.addArrangedSubview(label("종료", ShareTypography.label, ink: ShareTicketColors.detail))
        when.addArrangedSubview(review.end)
      }
      when.addArrangedSubview(review.error)
    } else if let end, !formatter.calendar.isDate(date, inSameDayAs: end) {
      addDate(date, prefix: "시작 · ")
      addDate(end, prefix: "종료 · ")
    } else {
      addDate(date, until: end)
    }
    let summary = group([], spacing: review == nil ? 10 : 4)
    if let review {
      summary.addArrangedSubview(review.title)
      summary.addArrangedSubview(detail(review.place, icon: 62405))
    } else {
      summary.addArrangedSubview(name)
    }
    if review == nil, let place = normalizedText(place) {
      summary.addArrangedSubview(detail(label(place, ShareTypography.value), icon: 62405))
    }
    let divider = UIView()
    divider.backgroundColor = ShareTicketColors.separator
    divider.heightAnchor.constraint(equalToConstant: 1 / max(traitCollection.displayScale, 1)).isActive = true
    if let last = summary.arrangedSubviews.last { summary.setCustomSpacing(14, after: last) }
    summary.addArrangedSubview(divider)
    summary.backgroundColor = .clear
    summary.directionalLayoutMargins.bottom = 0
    picker.backgroundColor = .clear
    let identity = UIStackView(arrangedSubviews: [summary, picker])
    identity.axis = .vertical
    identity.backgroundColor = ShareTicketColors.previewCard
    identity.layer.cornerRadius = 14
    identity.layer.cornerCurve = .continuous
    content.addArrangedSubview(identity)
    content.addArrangedSubview(group([review == nil ? detail(when, icon: 61910) : when]))
    if let notes = normalizedText(notes), review != nil || notes != title {
      let memoHeading = label("메모", ShareTypography.label, ink: ShareTicketColors.detail)
      memoHeading.accessibilityTraits = .header
      let memo = label(notes, ShareTypography.body)
      let paragraph = NSMutableParagraphStyle()
      paragraph.lineSpacing = max(0, UIFontMetrics(forTextStyle: .body).scaledValue(for: 22) - memo.font.lineHeight)
      memo.attributedText = NSAttributedString(string: notes, attributes: [.paragraphStyle: paragraph])
      content.addArrangedSubview(group([memoHeading, memo]))
    }
    let save = UIButton(type: .system)
    save.configuration = primaryButton.configuration
    save.configuration?.title = "일정 저장"
    save.configuration?.cornerStyle = .fixed
    save.configuration?.background.cornerRadius = 14
    save.addAction(UIAction { [weak self, weak save] _ in
      guard let self, let pending = self.destinationContinuation else { return }
      if let review, !review.validate() {
        self.view.layoutIfNeeded()
        scroll.scrollRectToVisible(review.error.convert(review.error.bounds, to: scroll).insetBy(dx: 0, dy: -16), animated: !UIAccessibility.isReduceMotionEnabled)
        return
      }
      self.view.endEditing(true)
      if let review, review.requiresStartConfirmation {
        // The suggested hour can be correct even if the picker did not emit a change.
        let confirmation = UIAlertController(
          title: "이 시각에 일정을 저장할까요?",
          message: formatted(review.start.date, "yyyy년 M월 d일 (E) a h:mm"),
          preferredStyle: .alert
        )
        confirmation.addAction(UIAlertAction(title: "다시 선택", style: .cancel))
        confirmation.addAction(UIAlertAction(title: "일정 저장", style: .default) { [weak self, weak save] _ in
          guard let self, let current = self.destinationContinuation else { return }
          self.destinationContinuation = nil
          save?.isEnabled = false
          current.resume(returning: picker.selected)
        })
        self.present(confirmation, animated: true)
        return
      }
      self.destinationContinuation = nil
      save?.isEnabled = false
      pending.resume(returning: picker.selected)
    }, for: .touchUpInside)

    let safe = view.safeAreaLayoutGuide
    let statusBackground = view.backgroundColor
    view.backgroundColor = ShareTicketColors.previewPage
    statusScroll.isHidden = true
    for section in [heading, scroll, save] {
      section.translatesAutoresizingMaskIntoConstraints = false
      view.insertSubview(section, belowSubview: closeButton)
    }
    content.translatesAutoresizingMaskIntoConstraints = false
    scroll.addSubview(content)
    NSLayoutConstraint.activate([
      heading.topAnchor.constraint(greaterThanOrEqualTo: safe.topAnchor, constant: 8),
      heading.centerYAnchor.constraint(equalTo: closeButton.centerYAnchor),
      heading.leadingAnchor.constraint(equalTo: safe.leadingAnchor, constant: 64),
      heading.trailingAnchor.constraint(equalTo: safe.trailingAnchor, constant: -64),
      scroll.topAnchor.constraint(equalTo: closeButton.bottomAnchor, constant: 8),
      scroll.leadingAnchor.constraint(equalTo: safe.leadingAnchor), scroll.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
      content.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 16),
      content.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -24),
      content.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor, constant: 16),
      content.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor, constant: -16),
      content.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor, constant: -32),
      save.topAnchor.constraint(equalTo: scroll.bottomAnchor, constant: 12),
      save.leadingAnchor.constraint(equalTo: safe.leadingAnchor, constant: 16),
      save.trailingAnchor.constraint(equalTo: safe.trailingAnchor, constant: -16),
      save.bottomAnchor.constraint(equalTo: review == nil ? safe.bottomAnchor : view.keyboardLayoutGuide.topAnchor, constant: -14),
      save.heightAnchor.constraint(greaterThanOrEqualToConstant: 52),
    ])
    view.layoutIfNeeded()
    let previousSize = preferredContentSize
    preferredContentSize = CGSize(width: view.bounds.width, height: min(640, content.bounds.height + save.bounds.height + 146))
    UIAccessibility.post(notification: .screenChanged, argument: heading)
    let selection = await withCheckedContinuation { destinationContinuation = $0 }
    [heading, scroll, save].forEach { $0.removeFromSuperview() }
    preferredContentSize = previousSize
    view.backgroundColor = statusBackground
    statusScroll.isHidden = false
    guard let selection else { throw CancellationError() }
    savedLocation = picker.location
    return selection
  }

  @MainActor
  private func importTrainTicket(draft: TrainTicketDraft, source: String) async throws {
    let picker = try await loadDestinations()
    try Task.checkCancellation()
    let preparesSavingDuringDismissal = usesStandardLayout
    let reviewedTicket: [String: Any]? = await withCheckedContinuation { continuation in
      let review = TrainTicketReviewController(
        draft: draft, source: source, destinationPicker: picker,
        willSave: preparesSavingDuringDismissal ? { [weak self] in self?.prepareSaving() } : nil
      ) {
        continuation.resume(returning: $0)
      }
      present(review, animated: !UIAccessibility.isReduceMotionEnabled)
    }
    try Task.checkCancellation()
    guard let ticket = reviewedTicket else { extensionContext?.completeRequest(returningItems: nil); return }
    let category = picker.selected
    savedLocation = picker.location
    if preparesSavingDuringDismissal { revealSaving() }
    else { beginSaving() }
    let departure = ticket["departureName"] as? String ?? ""
    let arrival = ticket["arrivalName"] as? String ?? ""
    let arrivalAt = ticket["arrivalAt"] as? String ?? ""
    let kindLabel = ticket["kind"] as? String == "TRAIN" ? "기차" : (ticket["kind"] as? String == "EXPRESS_BUS" ? "고속버스" : "시외버스")
    let scheduleTitle = "\(kindLabel) \(departure) → \(arrival)"
    let notes = "승차권 입력 정보 · 사용자 확인 · 예매 상태 미검증\n\(departure) → \(arrival)\n출발 \(ticket["departureAt"] ?? "")\n도착 \(arrivalAt)\n\(kindLabel) \(ticket["grade"] ?? "") \(ticket["trainNumber"] ?? "")\n실제 승차권은 예매처에서 확인하세요."
    var payload: [String: Any] = [
      "title": scheduleTitle, "startAt": arrivalAt, "endAt": arrivalAt,
      "hasEndTime": false, "allDay": false, "travelMode": "TRANSIT",
      "origin": ["name": departure], "destination": ["name": arrival], "locationName": "\(departure) → \(arrival)",
      "category": ["id": category.id, "title": category.title, "color": category.color],
      "notes": notes, "notificationEnabled": false, "routeSetupRequired": true,
      "route": ["schemaVersion": 3, "importedTicket": ticket],
    ]
    payload["calendarId"] = category.calendarId
    let _: SavedSchedule = try await api.post("api/schedules", json: payload)
    try Task.checkCancellation()
    showSaved(title: scheduleTitle)
  }

  private func extractSharedContent() async throws -> SharedContent {
    let items = extensionContext?.inputItems as? [NSExtensionItem] ?? []
    let providers = items.flatMap { $0.attachments ?? [] }
    let pdfs = providers.filter { $0.hasItemConformingToTypeIdentifier(UTType.pdf.identifier) }
    guard pdfs.count <= 1, !(pdfs.count == 1 && providers.count > 1) else { throw ShareAPIError.server("승차권 파일 한 개만 공유해 주세요.") }
    if let provider = pdfs.first {
      let item = try await provider.loadItem(forTypeIdentifier: UTType.pdf.identifier)
      let data: Data
      if let value = item as? Data { data = value }
      else if let url = item as? URL, url.isFileURL {
        let accessed = url.startAccessingSecurityScopedResource()
        defer { if accessed { url.stopAccessingSecurityScopedResource() } }
        guard (try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0) <= 20 * 1024 * 1024 else { throw ShareAPIError.server("20MB 이하의 PDF를 공유해 주세요.") }
        data = try Data(contentsOf: url, options: .mappedIfSafe)
      } else { throw ShareAPIError.server("PDF를 읽을 수 없어요.") }
      guard data.count <= 20 * 1024 * 1024 else { throw ShareAPIError.server("20MB 이하의 PDF를 공유해 주세요.") }
      let draft = try await Task.detached(priority: .userInitiated) {
        guard let document = PDFDocument(data: data), !document.isLocked, document.pageCount == 1, let page = document.page(at: 0) else {
          throw ShareAPIError.server("잠기지 않은 한 페이지 승차권 PDF만 공유해 주세요. 왕복·여러 표는 한 운행편씩 공유하세요.")
        }
        let text = (page.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard text.utf8.count <= 32000 else { throw ShareAPIError.server("PDF 내용이 너무 많아요. 한 운행편만 공유해 주세요.") }
        return try TrainTicketDraft.parsePDF(text: text) { requiresSmartTicketLayout in
          let image = page.thumbnail(of: CGSize(width: 1600, height: 2000), for: .mediaBox)
          guard let cgImage = image.cgImage else { throw ShareAPIError.server("PDF 이미지를 읽을 수 없어요.") }
          return try recognizeTicket(in: cgImage, requiresSmartTicketLayout: requiresSmartTicketLayout)
        }
      }.value
      return .ticket(draft, source: "IOS_SHARE_PDF")
    }
    let images = providers.filter { $0.hasItemConformingToTypeIdentifier(UTType.image.identifier) }
    guard images.count <= 1 else { throw ShareAPIError.server("한 번에 승차권 이미지 한 장만 공유해 주세요.") }
    var texts: [[String]] = []
    for provider in providers {
      var alternatives: [String] = []
      for type in [UTType.plainText.identifier, UTType.text.identifier, UTType.url.identifier]
      where provider.hasItemConformingToTypeIdentifier(type) {
        do {
          let item = try await provider.loadItem(forTypeIdentifier: type)
          let value: String?
          if let string = item as? String { value = string }
          else if let attributed = item as? NSAttributedString { value = attributed.string }
          else if let url = item as? URL, ["http", "https"].contains(url.scheme?.lowercased() ?? "") || TicketBookingSource(url: url) != nil { value = url.absoluteString }
          else if let data = item as? Data { value = String(data: data, encoding: .utf8) }
          else { value = nil }
          if let value, !alternatives.contains(value) { alternatives.append(value) }
        } catch is CancellationError { throw CancellationError() }
        catch { continue }
      }
      if !alternatives.isEmpty { texts.append(alternatives) }
    }
    let captions = items.flatMap { [$0.attributedTitle?.string, $0.attributedContentText?.string].compactMap { $0 } }
    let shareTexts = texts.flatMap { $0 } + captions
    try Task.checkCancellation()
    if let provider = images.first {
      let imageType = provider.registeredTypeIdentifiers.first { UTType($0)?.conforms(to: .image) == true } ?? UTType.image.identifier
      let item = try await provider.loadItem(forTypeIdentifier: imageType)
      let data: Data
      if let value = item as? Data { data = value }
      else if let image = item as? UIImage, let encoded = image.pngData() { data = encoded }
      else if let url = item as? URL, url.isFileURL {
        let accessed = url.startAccessingSecurityScopedResource()
        defer { if accessed { url.stopAccessingSecurityScopedResource() } }
        let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        guard size <= 20 * 1024 * 1024 else { throw ShareAPIError.server("20MB 이하의 승차권 이미지를 공유해 주세요.") }
        data = try Data(contentsOf: url, options: .mappedIfSafe)
      } else { throw ShareAPIError.server("공유한 이미지 형식을 읽을 수 없어요.") }
      guard data.count <= 20 * 1024 * 1024 else { throw ShareAPIError.server("20MB 이하의 승차권 이미지를 공유해 주세요.") }
      // Downsample before recognition to fit the share extension memory budget.
      let draft = try await Task.detached(priority: .userInitiated) {
        guard let source = CGImageSourceCreateWithData(data as CFData, nil),
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: 2048,
                kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceShouldCacheImmediately: false,
              ] as CFDictionary) else { throw ShareAPIError.server("이미지를 읽을 수 없어요. 다른 승차권 이미지를 공유해 주세요.") }
        return try recognizeTicket(in: image)
      }.value
      if let trip = try KorailSchedule.resolve(texts: shareTexts, image: draft) { return .korail(trip) }
      return .ticket(draft, source: "IOS_SHARE_IMAGE")
    }
    // Safari supplies this property list only after running TicketWebPage.js.
    // The page is parsed locally and still goes through explicit ticket review.
    let pages = providers.filter { $0.hasItemConformingToTypeIdentifier(UTType.propertyList.identifier) }
    var ticketPages: [(site: TicketBookingSource, text: String?, regions: Any?)] = []
    for provider in pages {
      try Task.checkCancellation()
      let item: NSSecureCoding
      do { item = try await provider.loadItem(forTypeIdentifier: UTType.propertyList.identifier) }
      catch is CancellationError { throw CancellationError() }
      catch { continue }
      if let dictionary = item as? [String: Any],
         let result = dictionary[NSExtensionJavaScriptPreprocessingResultsKey] as? [String: Any],
         let site = TrainTicketSharedWebPage.site(from: result) {
        ticketPages.append((site, try TrainTicketSharedWebPage.ticketText(from: result), result["regions"]))
      }
    }
    guard ticketPages.count <= 1 else { throw ShareAPIError.server("한 번에 승차권 페이지 한 개만 공유해 주세요.") }
    if ticketPages.isEmpty, let trip = try KorailSchedule.resolve(texts: shareTexts) { return .korail(trip) }
    switch try TrainTicketShareText.select(providers: texts, page: ticketPages.first?.text, pageSite: ticketPages.first?.site, captions: captions) {
    case let .schedule(text): return .schedule(text)
    case let .ticket(text): return .ticket(TrainTicketDraft.parse(text), source: "IOS_SHARE_TEXT")
    case let .busTicket(text, site): return .ticket(TrainTicketDraft.parse(text, bookingSite: site), source: "IOS_SHARE_TEXT")
    case let .webTicket(text):
      return .ticket(TrainTicketSharedWebPage.draft(text: text, regions: ticketPages.first?.regions), source: "IOS_SHARE_TEXT")
    case .needsTicketContent: return .needsTicketContent
    }
  }

  private func placeJSON(_ place: SharedPlace) -> [String: Any]? {
    let name = normalizedText(place.name)
    let address = normalizedText(place.address)
    let hasValidCoordinates = place.lat.map { (-90.0...90.0).contains($0) } == true &&
      place.lng.map { (-180.0...180.0).contains($0) } == true
    let result = compactJSON([
      "name": name,
      "address": address,
      "lat": hasValidCoordinates ? place.lat : nil,
      "lng": hasValidCoordinates ? place.lng : nil,
    ])
    return result.isEmpty ? nil : result
  }

  private func normalizedText(_ value: String?) -> String? {
    guard let normalized = value?.trimmingCharacters(in: .whitespacesAndNewlines),
          !normalized.isEmpty else { return nil }
    return normalized
  }

  private func compactJSON(_ values: [String: Any?]) -> [String: Any] {
    values.reduce(into: [:]) { result, pair in
      if let value = pair.value { result[pair.key] = value }
    }
  }

  private func setPrimaryAction(_ action: PrimaryAction, title: String) {
    primaryAction = action
    var configuration = primaryButton.configuration
    configuration?.title = title
    primaryButton.configuration = configuration
    primaryButton.isEnabled = true
    primaryButton.isHidden = false
    statusActions.isHidden = false
  }

  @objc private func performPrimaryAction() {
    switch primaryAction {
    case .openApp: openNoLate()
    case .finish: extensionContext?.completeRequest(returningItems: nil)
    }
  }

  private func openNoLate() {
    guard let url = URL(string: "nolate://schedule"), let extensionContext else { return }
    primaryButton.isEnabled = false
    var configuration = primaryButton.configuration
    configuration?.title = "NoLate 여는 중"
    primaryButton.configuration = configuration
    extensionContext.open(url) { [weak self] opened in
      DispatchQueue.main.async {
        guard let self else { return }
        if opened {
          self.extensionContext?.completeRequest(returningItems: nil)
        } else {
          self.showFailure(
            title: "NoLate를 열 수 없어요",
            message: "이 창을 닫고 홈 화면에서 NoLate를 직접 열어 주세요.",
            appOpenFailed: true
          )
        }
      }
    }
  }

  @objc private func closeStatus() {
    if hasFinished {
      extensionContext?.completeRequest(returningItems: nil)
      return
    }
    saveTask?.cancel()
    destinationContinuation?.resume(returning: nil)
    destinationContinuation = nil
    saveTask = nil
    extensionContext?.cancelRequest(
      withError: NSError(domain: "NoLateShareExtension", code: NSUserCancelledError)
    )
  }
}
