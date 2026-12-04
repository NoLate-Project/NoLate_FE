import UIKit

struct NoLateTMapMarkerArtwork {
  let image: UIImage
  let offset: CGSize
}

@MainActor
enum NoLateTMapMarkerRenderer {
  static let headingImage = UIGraphicsImageRenderer(size: CGSize(width: 40, height: 40)).image { _ in
    let blue = UIColor(red: 0.06, green: 0.40, blue: 0.94, alpha: 1)
    let body = UIBezierPath(ovalIn: CGRect(x: 2, y: 2, width: 36, height: 36))
    UIColor.white.setFill()
    body.fill()
    blue.setStroke()
    body.lineWidth = 2.5
    body.stroke()
    let arrow = UIBezierPath()
    arrow.move(to: CGPoint(x: 20, y: 9))
    arrow.addLine(to: CGPoint(x: 28.5, y: 27))
    arrow.addLine(to: CGPoint(x: 20, y: 23.5))
    arrow.addLine(to: CGPoint(x: 11.5, y: 27))
    arrow.close()
    blue.setFill()
    arrow.fill()
    arrow.lineJoinStyle = .round
    arrow.lineWidth = 1.8
    arrow.stroke()
  }

  static func artwork(for item: [String: Any], dark: Bool) -> NoLateTMapMarkerArtwork {
    let displayType = NoLateTMapValue.string(item["displayType"]) ?? "pin"
    switch displayType {
    case "dot":
      return dotArtwork(item)
    case "station":
      return stationArtwork(item)
    case "badge":
      return badgeArtwork(item)
    case "routeLabel":
      return routeLabelArtwork(item, dark: dark)
    default:
      return pinArtwork(item)
    }
  }

  private static func pinArtwork(_ item: [String: Any]) -> NoLateTMapMarkerArtwork {
    let scale = markerScale(item)
    let label = pinLabel(item)
    let font = UIFont.systemFont(ofSize: 13 * scale, weight: .bold)
    let labelSize = (label as NSString).size(withAttributes: [.font: font])
    let radius = max(14 * scale, ceil(labelSize.width / 2 + 4 * scale))
    let size = CGSize(width: ceil(2 * radius + 10 * scale), height: 46 * scale)
    let tipBottomInset = 2 * scale
    let tint = UIColor.noLateMapColor(item["tintColor"], fallback: pinFallbackColor(item))
    let image = render(size: size) { _ in
      let center = CGPoint(x: size.width / 2, y: 17 * scale)
      let path = UIBezierPath()
      path.move(to: CGPoint(x: center.x, y: size.height - tipBottomInset))
      path.addCurve(
        to: CGPoint(x: center.x - radius, y: center.y),
        controlPoint1: CGPoint(x: center.x - 3 * scale, y: 34 * scale),
        controlPoint2: CGPoint(x: center.x - radius, y: 25 * scale)
      )
      path.addQuadCurve(
        to: CGPoint(x: center.x, y: 3 * scale),
        controlPoint: CGPoint(x: center.x - radius, y: 3 * scale)
      )
      path.addQuadCurve(
        to: CGPoint(x: center.x + radius, y: center.y),
        controlPoint: CGPoint(x: center.x + radius, y: 3 * scale)
      )
      path.addCurve(
        to: CGPoint(x: center.x, y: size.height - tipBottomInset),
        controlPoint1: CGPoint(x: center.x + radius, y: 25 * scale),
        controlPoint2: CGPoint(x: center.x + 3 * scale, y: 34 * scale)
      )
      path.close()

      UIColor.black.withAlphaComponent(0.18).setFill()
      let shadow = path.copy() as! UIBezierPath
      shadow.apply(CGAffineTransform(translationX: 0, y: 1.5 * scale))
      shadow.fill()
      tint.setFill()
      path.fill()
      UIColor.white.withAlphaComponent(0.9).setStroke()
      path.lineWidth = 1.5 * scale
      path.stroke()

      (label as NSString).draw(
        at: CGPoint(x: center.x - labelSize.width / 2, y: center.y - labelSize.height / 2),
        withAttributes: [.font: font, .foregroundColor: UIColor.white]
      )
    }
    return NoLateTMapMarkerArtwork(
      image: image,
      // TMapMarker.offset is the absolute point inside the bitmap that is attached
      // to the geographic coordinate (the SDK normalizes it by image size). It is
      // not a delta from the image center. Anchor the visible tip, not the bitmap's
      // transparent bottom edge.
      offset: CGSize(width: size.width / 2, height: size.height - tipBottomInset)
    )
  }

  private static func dotArtwork(_ item: [String: Any]) -> NoLateTMapMarkerArtwork {
    let rawSize = NoLateTMapValue.double(item["dotSize"]) ?? 8
    let scale = markerScale(item)
    let diameter = CGFloat(NoLateTMapValue.clamp(rawSize, min: 4, max: 18)) * scale
    let size = CGSize(width: diameter + 4, height: diameter + 4)
    let tint = UIColor.noLateMapColor(item["tintColor"], fallback: UIColor(red: 0.11, green: 0.45, blue: 1, alpha: 1))
    let border = UIColor.noLateMapColor(item["badgeBorderColor"], fallback: .white)
    let image = render(size: size) { _ in
      let rect = CGRect(x: 2, y: 2, width: diameter, height: diameter)
      border.setFill()
      UIBezierPath(ovalIn: rect).fill()
      tint.setFill()
      UIBezierPath(ovalIn: rect.insetBy(dx: max(1, diameter * 0.14), dy: max(1, diameter * 0.14))).fill()
    }
    return NoLateTMapMarkerArtwork(
      image: image,
      offset: CGSize(width: size.width / 2, height: size.height / 2)
    )
  }

  private static func stationArtwork(_ item: [String: Any]) -> NoLateTMapMarkerArtwork {
    let compact = NoLateTMapValue.string(item["stationVariant"]) == "compact"
    let rawSize = NoLateTMapValue.double(item["dotSize"]) ?? (compact ? 12 : 28)
    let diameter = CGFloat(NoLateTMapValue.clamp(rawSize, min: compact ? 10 : 20, max: compact ? 18 : 40)) * markerScale(item)
    let size = CGSize(width: diameter + 6, height: diameter + 6)
    let tint = UIColor.noLateMapColor(item["tintColor"], fallback: UIColor(red: 0.18, green: 0.50, blue: 1, alpha: 1))
    let style = NoLateTMapValue.string(item["markerStyle"]) ?? "subway"
    let image = render(size: size) { _ in
      let outer = CGRect(x: 3, y: 3, width: diameter, height: diameter)
      UIColor.black.withAlphaComponent(0.16).setFill()
      UIBezierPath(ovalIn: outer.offsetBy(dx: 0, dy: 1.2)).fill()
      UIColor.white.setFill()
      UIBezierPath(ovalIn: outer).fill()

      if compact {
        tint.setStroke()
        let ring = UIBezierPath(ovalIn: outer.insetBy(dx: 2.2, dy: 2.2))
        ring.lineWidth = max(1.3, diameter * 0.11)
        ring.stroke()
      } else {
        tint.setFill()
        UIBezierPath(ovalIn: outer.insetBy(dx: 3.1, dy: 3.1)).fill()
        let glyphInset = diameter * (style == "walk" ? 0.21 : 0.27)
        drawTransportGlyph(style, in: outer.insetBy(dx: glyphInset, dy: glyphInset),
                           walkGlyphPng: item["walkGlyphPng"] as? String)
      }
    }
    return NoLateTMapMarkerArtwork(
      image: image,
      offset: CGSize(width: size.width / 2, height: size.height / 2)
    )
  }

  private static func badgeArtwork(_ item: [String: Any]) -> NoLateTMapMarkerArtwork {
    let label = markerLabel(item, fallback: "구간")
    let scale = markerScale(item)
    let accent = UIColor.noLateMapColor(item["tintColor"], fallback: UIColor(red: 0.18, green: 0.50, blue: 1, alpha: 1))
    let routeVariant = NoLateTMapValue.string(item["badgeVariant"]) == "route"
    let side = NoLateTMapValue.string(item["badgeSide"]) == "left" ? "left" : "right"
    let font = UIFont.systemFont(ofSize: 11 * scale, weight: .semibold)
    let labelWidth = min(130 * scale, max(44 * scale, textWidth(label, font: font) + 20 * scale))
    let markerDiameter = 28 * scale
    let overlap = 4 * scale
    let size = CGSize(width: labelWidth + markerDiameter - overlap, height: 34 * scale)
    let circleCenterX = side == "left" ? labelWidth - overlap + markerDiameter / 2 : markerDiameter / 2
    let labelX = side == "left" ? 0 : markerDiameter - overlap
    let image = render(size: size) { _ in
      let card = UIBezierPath(
        roundedRect: CGRect(x: labelX + 0.5, y: 4, width: labelWidth - 1, height: 26 * scale),
        cornerRadius: 7 * scale
      )
      (routeVariant ? accent : UIColor.white).setFill()
      card.fill()
      accent.withAlphaComponent(routeVariant ? 0.65 : 0.45).setStroke()
      card.lineWidth = 1
      card.stroke()

      accent.setFill()
      UIBezierPath(
        ovalIn: CGRect(
          x: circleCenterX - markerDiameter / 2,
          y: size.height / 2 - markerDiameter / 2,
          width: markerDiameter,
          height: markerDiameter
        )
      ).fill()
      UIColor.white.setStroke()
      let ring = UIBezierPath(
        ovalIn: CGRect(
          x: circleCenterX - markerDiameter / 2 + 1,
          y: size.height / 2 - markerDiameter / 2 + 1,
          width: markerDiameter - 2,
          height: markerDiameter - 2
        )
      )
      ring.lineWidth = 2
      ring.stroke()

      let textX = side == "left" ? 8 * scale : labelX + 9 * scale
      drawText(
        label,
        in: CGRect(x: textX, y: 7 * scale, width: labelWidth - 16 * scale, height: 20 * scale),
        font: font,
        color: routeVariant ? .white : UIColor.noLateMapColor(item["badgeTextColor"], fallback: UIColor(red: 0.12, green: 0.16, blue: 0.23, alpha: 1)),
        alignment: .left
      )
      drawTransportGlyph(
        NoLateTMapValue.string(item["markerStyle"]) ?? "default",
        in: CGRect(x: circleCenterX - 7 * scale, y: size.height / 2 - 7 * scale, width: 14 * scale, height: 14 * scale),
        walkGlyphPng: item["walkGlyphPng"] as? String
      )
    }
    let anchor = CGPoint(x: circleCenterX, y: size.height / 2)
    return NoLateTMapMarkerArtwork(
      image: image,
      offset: CGSize(width: anchor.x, height: anchor.y)
    )
  }

  private static func routeLabelArtwork(_ item: [String: Any], dark: Bool) -> NoLateTMapMarkerArtwork {
    let label = markerLabel(item, fallback: "노선")
    let sublabel = NoLateTMapValue.string(item["badgeSubLabel"])?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    let variant = NoLateTMapValue.string(item["badgeVariant"]) ?? "route"
    let context = variant == "context"
    let style = NoLateTMapValue.string(item["markerStyle"]) ?? ""
    let showsGlyph = variant == "route" && (style == "bus" || style == "subway")
    let side = NoLateTMapValue.string(item["badgeSide"]) == "left" ? "left" : "right"
    let scale = markerScale(item)
    let accent = UIColor.noLateMapColor(item["tintColor"], fallback: .systemBlue)
    let surface = dark ? UIColor(white: 0.11, alpha: 1) : .white
    let ink = dark ? UIColor(white: 0.96, alpha: 1) : UIColor(white: 0.12, alpha: 1)
    let font = UIFont.systemFont(ofSize: 11 * scale, weight: .semibold)
    let captionFont = UIFont.systemFont(ofSize: 9.5 * scale, weight: .medium)
    let glyphSpace = showsGlyph ? 17 * scale : 0
    let width = max(textWidth(label, font: font) + glyphSpace, textWidth(sublabel, font: captionFont))
    let labelWidth = min(168 * scale, max(36 * scale, width + 16 * scale))
    let gap = 7 * scale
    let height: CGFloat = (context && !sublabel.isEmpty ? 40 : 26) * scale
    let size = CGSize(width: labelWidth + gap, height: height)
    let boxX = side == "left" ? 0 : gap
    let anchorX = side == "left" ? size.width : 0
    let centerY = size.height / 2
    let image = render(size: size) { _ in
      accent.setStroke()
      let connector = UIBezierPath()
      connector.move(to: CGPoint(x: anchorX, y: centerY))
      connector.addLine(to: CGPoint(x: side == "left" ? labelWidth : gap, y: centerY))
      connector.lineWidth = 1.6 * scale
      connector.stroke()

      let card = UIBezierPath(
        roundedRect: CGRect(x: boxX + 0.5, y: 1.5 * scale, width: labelWidth - 1, height: height - 3 * scale),
        cornerRadius: 6 * scale
      )
      surface.setFill()
      card.fill()
      accent.withAlphaComponent(0.8).setStroke()
      card.lineWidth = 1
      card.stroke()

      if showsGlyph {
        drawTransportGlyph(style, in: CGRect(x: boxX + 7 * scale, y: centerY - 6.5 * scale,
          width: 13 * scale, height: 13 * scale), color: ink)
      }
      let top = context && !sublabel.isEmpty ? 5 * scale : centerY - font.lineHeight / 2
      let leading = boxX + 8 * scale + glyphSpace
      drawText(label, in: CGRect(x: leading, y: top, width: labelWidth - 16 * scale - glyphSpace, height: font.lineHeight),
        font: font, color: ink, alignment: showsGlyph || context ? .left : .center)
      if context, !sublabel.isEmpty {
        drawText(sublabel, in: CGRect(x: boxX + 8 * scale, y: 21 * scale, width: labelWidth - 16 * scale, height: captionFont.lineHeight),
          font: captionFont, color: ink.withAlphaComponent(0.75), alignment: .left)
      }
    }
    return NoLateTMapMarkerArtwork(image: image, offset: CGSize(width: anchorX, height: centerY))
  }

  private static func render(size: CGSize, draw: (CGContext) -> Void) -> UIImage {
    let format = UIGraphicsImageRendererFormat()
    format.opaque = false
    format.scale = UIScreen.main.scale
    return UIGraphicsImageRenderer(size: size, format: format).image { context in
      draw(context.cgContext)
    }
  }

  private static func markerScale(_ item: [String: Any]) -> CGFloat {
    CGFloat(NoLateTMapValue.clamp(NoLateTMapValue.double(item["markerScale"]) ?? 1, min: 0.5, max: 2))
  }

  private static func pinFallbackColor(_ item: [String: Any]) -> UIColor {
    switch NoLateTMapValue.string(item["markerStyle"]) {
    case "origin":
      return UIColor(red: 0.05, green: 0.67, blue: 0.35, alpha: 1)
    case "destination":
      return UIColor(red: 1, green: 0.30, blue: 0.32, alpha: 1)
    default:
      return UIColor(red: 0.11, green: 0.45, blue: 1, alpha: 1)
    }
  }

  private static func pinLabel(_ item: [String: Any]) -> String {
    if let label = NoLateTMapValue.string(item["pinLabel"])?.trimmingCharacters(in: .whitespacesAndNewlines), !label.isEmpty {
      return String(label.prefix(2))
    }
    switch NoLateTMapValue.string(item["markerStyle"]) {
    case "origin":
      return "출"
    case "destination":
      return "도"
    default:
      return "•"
    }
  }

  private static func markerLabel(_ item: [String: Any], fallback: String) -> String {
    let candidates = [item["badgeLabel"], item["caption"]]
    for candidate in candidates {
      if let value = NoLateTMapValue.string(candidate)?.trimmingCharacters(in: .whitespacesAndNewlines), !value.isEmpty {
        return String(value.prefix(28))
      }
    }
    return fallback
  }

  private static func textWidth(_ text: String, font: UIFont) -> CGFloat {
    ceil((text as NSString).size(withAttributes: [.font: font]).width)
  }

  private static func drawCenteredText(_ text: String, in rect: CGRect, font: UIFont, color: UIColor) {
    drawText(text, in: rect, font: font, color: color, alignment: .center)
  }

  private static func drawText(
    _ text: String,
    in rect: CGRect,
    font: UIFont,
    color: UIColor,
    alignment: NSTextAlignment
  ) {
    let paragraph = NSMutableParagraphStyle()
    paragraph.alignment = alignment
    paragraph.lineBreakMode = .byTruncatingTail
    (text as NSString).draw(
      in: rect,
      withAttributes: [
        .font: font,
        .foregroundColor: color,
        .paragraphStyle: paragraph
      ]
    )
  }

  private static func drawTransportGlyph(
    _ style: String, in rect: CGRect, color: UIColor = .white, walkGlyphPng: String? = nil
  ) {
    if style == "walk", let png = walkGlyphPng, png.utf8.count <= 4096,
       let data = Data(base64Encoded: png), let image = UIImage(data: data) {
      image.withTintColor(color, renderingMode: .alwaysOriginal).draw(in: rect)
      return
    }
    // Codepoints from the app's bundled Ionicons glyph map.
    let glyph: String
    let fallbackSymbol: String
    switch style {
    case "bus":
      glyph = "\u{F1C4}" // bus-outline
      fallbackSymbol = "bus"
    case "walk":
      glyph = "\u{F623}" // walk-outline
      fallbackSymbol = "figure.walk"
    case "subway":
      glyph = "\u{F5ED}" // train-outline
      fallbackSymbol = "tram"
    default:
      glyph = "\u{F2CC}" // ellipse-outline
      fallbackSymbol = "circle"
    }
    let size = min(rect.width, rect.height)
    if let font = UIFont(name: "Ionicons", size: size)
      ?? UIFont.fontNames(forFamilyName: "ionicons").first.flatMap({ UIFont(name: $0, size: size) }) {
      let height = ceil(font.lineHeight)
      drawCenteredText(glyph, in: CGRect(x: rect.minX, y: rect.midY - height / 2, width: rect.width, height: height),
        font: font, color: color)
      return
    }
    // The map can appear before Expo finishes loading its icon font.
    let configuration = UIImage.SymbolConfiguration(pointSize: size, weight: .medium)
    UIImage(systemName: fallbackSymbol, withConfiguration: configuration)?
      .withTintColor(color, renderingMode: .alwaysOriginal)
      .draw(in: rect)
  }
}
