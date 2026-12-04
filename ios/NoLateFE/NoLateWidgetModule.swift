import Foundation
import ActivityKit
import React
import UIKit
import WidgetKit

private enum NoLateWidgetBridgeConstants {
  static let widgetKind = "NoLateScheduleWidget"
  static let quickWidgetKind = "NoLateQuickScheduleWidget"
  static let maximumSnapshotBytes = 1_048_576
}

@objc(NoLateWidget)
final class NoLateWidgetModule: NSObject {
  @objc
  static func requiresMainQueueSetup() -> Bool {
    false
  }

  @objc(writeSnapshot:resolver:rejecter:)
  func writeSnapshot(
    _ rawSnapshot: Any,
    resolver resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    do {
      let data = try normalizedSnapshotData(from: rawSnapshot)
      guard data.count <= NoLateWidgetBridgeConstants.maximumSnapshotBytes else {
        reject(
          "widget_snapshot_too_large",
          "위젯 일정 데이터가 허용 크기를 초과했습니다.",
          nil
        )
        return
      }
      guard let url = NoLateWidgetSharedSnapshot.fileURL else {
        reject(
          "widget_app_group_unavailable",
          "위젯 공유 저장소를 열 수 없습니다.",
          nil
        )
        return
      }

      do {
        try NoLateWidgetSharedSnapshot.write(data, at: url)
      } catch {
        reject("widget_snapshot_write_failed", "위젯 일정 데이터를 저장하지 못했습니다.", error as NSError)
        return
      }
      NoLateWidgetSharedSnapshot.removeLegacyValue()

      reloadScheduleWidgets()
      resolve(true)
    } catch let error as NSError {
      reject("widget_snapshot_invalid", error.localizedDescription, error)
    }
  }

  @objc(clearSnapshot:rejecter:)
  func clearSnapshot(
    _ resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    guard let url = NoLateWidgetSharedSnapshot.fileURL else {
      reject(
        "widget_app_group_unavailable",
        "위젯 공유 저장소를 열 수 없습니다.",
        nil
      )
      return
    }

    NoLateWidgetSharedSnapshot.removeLegacyValue()
    do {
      // An empty file prevents a prior defaults value from reappearing after sign-out.
      try NoLateWidgetSharedSnapshot.write(Data(), at: url)
    } catch {
      reject("widget_snapshot_clear_failed", "위젯 일정 데이터를 삭제하지 못했습니다.", error as NSError)
      return
    }

    reloadScheduleWidgets()
    resolve(true)
  }

  private func reloadScheduleWidgets() {
    WidgetCenter.shared.reloadTimelines(ofKind: NoLateWidgetBridgeConstants.widgetKind)
    WidgetCenter.shared.reloadTimelines(ofKind: NoLateWidgetBridgeConstants.quickWidgetKind)
  }

  @objc(readQuickDraft:rejecter:)
  func readQuickDraft(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    do {
      let url = try quickDraftURL()
      let contents = try String(contentsOf: url, encoding: .utf8)
      resolve(contents)
    } catch let error as CocoaError where error.code == .fileReadNoSuchFile {
      resolve(nil)
    } catch {
      reject("quick_draft_read_failed", nil, error)
    }
  }

  @objc(writeQuickDraft:showActivity:resolver:rejecter:)
  func writeQuickDraft(
    _ json: String,
    showActivity: Bool,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    do {
      var url = try quickDraftURL()
      try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
      try Data(json.utf8).write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try? url.setResourceValues(values)
    } catch {
      reject("quick_draft_write_failed", nil, error)
      return
    }
    Task { @MainActor in
      if showActivity {
        if let existing = currentQuickCalendarActivity {
          await existing.update(quickCalendarContent(pinned: existing.content.state.pinned == true, hasDraft: true))
        } else if UIApplication.shared.applicationState == .active,
                  ActivityAuthorizationInfo().areActivitiesEnabled {
          _ = try? startQuickCalendarActivity(pinned: false, hasDraft: true)
        }
      }
      resolve(true)
    }
  }

  @objc(clearQuickDraft:rejecter:)
  func clearQuickDraft(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    do {
      let url = try quickDraftURL()
      if FileManager.default.fileExists(atPath: url.path) {
        try FileManager.default.removeItem(at: url)
      }
    } catch {
      reject("quick_draft_clear_failed", nil, error)
      return
    }
    Task { @MainActor in
      for activity in Activity<NoLateQuickScheduleDraftAttributes>.activities {
        if activity.content.state.pinned == true {
          await activity.update(quickCalendarContent(pinned: true, hasDraft: false))
        } else {
          await activity.end(nil, dismissalPolicy: .immediate)
        }
      }
      resolve(true)
    }
  }

  @objc(getQuickCalendarVisibility:rejecter:)
  func getQuickCalendarVisibility(_ resolve: @escaping RCTPromiseResolveBlock, rejecter _: RCTPromiseRejectBlock) {
    Task { @MainActor in
      resolve(currentQuickCalendarActivity?.content.state.pinned == true)
    }
  }

  @objc(setQuickCalendarVisibility:resolver:rejecter:)
  func setQuickCalendarVisibility(
    _ enabled: Bool,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    Task { @MainActor in
      guard enabled else {
        for activity in Activity<NoLateQuickScheduleDraftAttributes>.activities {
          await activity.end(nil, dismissalPolicy: .immediate)
        }
        resolve(false)
        return
      }

      guard ActivityAuthorizationInfo().areActivitiesEnabled else {
        reject("quick_calendar_disabled", nil, nil)
        return
      }
      do {
        let hasDraft = FileManager.default.fileExists(atPath: try quickDraftURL().path)
        if let existing = currentQuickCalendarActivity {
          await existing.update(quickCalendarContent(pinned: true, hasDraft: hasDraft))
        } else {
          _ = try startQuickCalendarActivity(pinned: true, hasDraft: hasDraft)
        }
        resolve(true)
      } catch {
        reject("quick_calendar_start_failed", nil, error)
      }
    }
  }

  @MainActor private var currentQuickCalendarActivity: Activity<NoLateQuickScheduleDraftAttributes>? {
    Activity<NoLateQuickScheduleDraftAttributes>.activities.first {
      $0.activityState == .active || $0.activityState == .stale
    }
  }

  private func quickCalendarContent(pinned: Bool, hasDraft: Bool) -> ActivityContent<NoLateQuickScheduleDraftAttributes.ContentState> {
    let calendar = Calendar.current
    let nextDay = calendar.dateInterval(of: .day, for: Date())?.end
    return ActivityContent(state: .init(pinned: pinned, hasDraft: hasDraft), staleDate: nextDay)
  }

  @MainActor private func startQuickCalendarActivity(pinned: Bool, hasDraft: Bool) throws -> Activity<NoLateQuickScheduleDraftAttributes> {
    try Activity.request(
      attributes: NoLateQuickScheduleDraftAttributes(),
      content: quickCalendarContent(pinned: pinned, hasDraft: hasDraft),
      pushType: nil
    )
  }

  private func quickDraftURL() throws -> URL {
    try FileManager.default.url(
      for: .applicationSupportDirectory, in: .userDomainMask,
      appropriateFor: nil, create: false
    ).appendingPathComponent("NoLateQuickScheduleDraft.json")
  }

  private func normalizedSnapshotData(from rawSnapshot: Any) throws -> Data {
    let data: Data
    if let rawString = rawSnapshot as? String {
      guard let encoded = rawString.data(using: .utf8) else {
        throw bridgeError("위젯 일정 데이터를 UTF-8로 변환하지 못했습니다.")
      }
      data = encoded
    } else {
      guard JSONSerialization.isValidJSONObject(rawSnapshot) else {
        throw bridgeError("위젯 일정 데이터는 JSON 객체여야 합니다.")
      }
      data = try JSONSerialization.data(
        withJSONObject: rawSnapshot,
        options: [.sortedKeys]
      )
    }

    let object = try JSONSerialization.jsonObject(with: data)
    guard let dictionary = object as? [String: Any],
          let version = dictionary["version"] as? NSNumber,
          version.intValue == 1 else {
      throw bridgeError("지원하지 않는 위젯 일정 데이터 버전입니다.")
    }
    guard dictionary["schedules"] is [Any] || dictionary["items"] is [Any] else {
      throw bridgeError("위젯 일정 목록이 없습니다.")
    }
    return data
  }

  private func bridgeError(_ message: String) -> NSError {
    NSError(
      domain: "NoLateWidget",
      code: 1,
      userInfo: [NSLocalizedDescriptionKey: message]
    )
  }
}
