import ActivityKit
import Foundation

struct NoLateQuickScheduleDraftAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var pinned: Bool?
    var hasDraft: Bool?
  }

  static let resumeURL = URL(string: "nolate://schedule?quickAdd=1")
}
