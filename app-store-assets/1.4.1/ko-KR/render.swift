import AppKit
import CoreGraphics
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

struct Frame: Decodable {
    let x: CGFloat
    let y: CGFloat
    let width: CGFloat
    let height: CGFloat

    var rect: CGRect { CGRect(x: x, y: y, width: width, height: height) }
}

struct Visual: Decodable {
    enum Kind: String, Decodable { case phone, card }

    let capture: String?
    let messageExample: [String]?
    let kind: Kind
    let frame: Frame
    let crop: Frame?
    let angle: CGFloat?
    let highlight: Frame?
}

struct Panel: Decodable {
    let name: String
    let headline: [String]
    let description: String
    let example: String?
    let visuals: [Visual]
}

struct Layer {
    let image: CGImage
    let visual: Visual

    var frame: CGRect { visual.frame.rect }
    var radius: CGFloat { visual.kind == .phone ? 70 : 44 }
    var border: CGFloat { visual.kind == .phone ? 8 : 2 }
    var edgeColor: String { visual.kind == .phone ? "#364458" : "#E2E8F2" }
    var screen: CGRect { frame.insetBy(dx: border, dy: border) }
    var angle: CGFloat { visual.angle ?? 0 }
    var imageFrame: CGRect { screenshotRect(image, in: screen) }

    var highlightFrame: CGRect? {
        guard let highlight = visual.highlight else { return nil }
        let rect = imageFrame
        return CGRect(x: rect.minX + highlight.x * rect.width, y: rect.minY + highlight.y * rect.height,
                      width: highlight.width * rect.width, height: highlight.height * rect.height)
    }
}

struct Label {
    let text: String
    let top: CGFloat
    let left: CGFloat
    let width: CGFloat
    let font: String
    let size: CGFloat
    let ink: String
    let tracking: CGFloat
}

enum RenderError: Error {
    case invalidImage(URL)
    case invalidCrop(URL)
    case missingVisualSource
    case createContext(Int, Int)
    case writeImage(URL)
}

let directory = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
let assets = directory.deletingLastPathComponent().deletingLastPathComponent()
let fonts = assets.appendingPathComponent("1.3.0/ko-KR/v3-white-refined/fonts")
let logoURL = assets.deletingLastPathComponent().appendingPathComponent("assets/curation/nolate-logo@3x.png")
let files = FileManager.default
let colorSpace = CGColorSpace(name: CGColorSpace.sRGB)!
let sizes = [(width: 1206, height: 2622), (width: 1320, height: 2868)]
let referenceWidth: CGFloat = 1206
let referenceHeight: CGFloat = 2622
let textLeft: CGFloat = 78
let textWidth = referenceWidth - 2 * textLeft
let brandBlue = "#1959DB"
let headlineInk = "#101B30"
let panelBackground = "#F5F7FB"
let exampleBackground = "#E8F0FE"
let exampleFrame = CGRect(x: textLeft, y: 605, width: textWidth, height: 148)
let logoFrame = CGRect(x: textLeft, y: 70, width: 54, height: 54)

for font in ["Pretendard-Bold", "Pretendard-Regular"] {
    CTFontManagerRegisterFontsForURL(fonts.appendingPathComponent("\(font).otf") as CFURL, .process, nil)
}

func color(_ hex: String, alpha: CGFloat = 1) -> CGColor {
    let value = Int(hex.dropFirst(), radix: 16)!
    return CGColor(colorSpace: colorSpace, components: [
        CGFloat((value >> 16) & 255) / 255, CGFloat((value >> 8) & 255) / 255,
        CGFloat(value & 255) / 255, alpha
    ])!
}

func readImage(_ url: URL) throws -> CGImage {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        throw RenderError.invalidImage(url)
    }
    return image
}

func loadLayer(_ visual: Visual) throws -> Layer {
    if let message = visual.messageExample {
        return Layer(image: try drawMessageExample(message), visual: visual)
    }
    guard let capture = visual.capture else { throw RenderError.missingVisualSource }
    let url = directory.appendingPathComponent("source/\(capture)")
    let image = try readImage(url)
    guard let crop = visual.crop else { return Layer(image: image, visual: visual) }
    let bounds = CGRect(x: 0, y: 0, width: image.width, height: image.height)
    let rectangle = CGRect(x: crop.x * bounds.width, y: crop.y * bounds.height,
                           width: crop.width * bounds.width, height: crop.height * bounds.height).integral
    guard bounds.contains(rectangle), let cropped = image.cropping(to: rectangle) else {
        throw RenderError.invalidCrop(url)
    }
    return Layer(image: cropped, visual: visual)
}

func bitmap(width: Int, height: Int) throws -> CGContext {
    guard let context = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8,
                                  bytesPerRow: width * 4, space: colorSpace,
                                  bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else {
        throw RenderError.createContext(width, height)
    }
    context.interpolationQuality = .high
    return context
}

func pngData(_ image: CGImage) throws -> Data {
    let data = NSMutableData()
    guard let target = CGImageDestinationCreateWithData(data, UTType.png.identifier as CFString, 1, nil) else {
        throw RenderError.writeImage(directory)
    }
    CGImageDestinationAddImage(target, image, nil)
    guard CGImageDestinationFinalize(target) else { throw RenderError.writeImage(directory) }
    return data as Data
}

func labels(for panel: Panel) -> [Label] {
    let brand = Label(text: "NoLate", top: 80, left: logoFrame.maxX + 14, width: 400,
                      font: "Pretendard-Bold", size: 40, ink: headlineInk, tracking: -0.8)
    let headlines = panel.headline.enumerated().map { index, line in
        Label(text: line, top: 181 + CGFloat(index) * 122, left: textLeft, width: textWidth,
              font: "Pretendard-Bold", size: 109, ink: index == 0 ? headlineInk : brandBlue, tracking: -3.1)
    }
    let description = Label(text: panel.description, top: 449, left: textLeft, width: textWidth,
                            font: "Pretendard-Regular", size: 43, ink: "#42516B", tracking: -0.6)
    var result = [brand] + headlines + [description]
    if let example = panel.example {
        result.append(Label(text: example, top: exampleFrame.minY + 49,
                            left: exampleFrame.minX + 34, width: exampleFrame.width - 68,
                            font: "Pretendard-Bold", size: 40, ink: brandBlue, tracking: -0.7))
    }
    return result
}

func fit(_ label: Label) -> (line: CTLine, size: CGFloat, ascent: CGFloat) {
    var fontSize = label.size
    var line: CTLine
    repeat {
        let font = CTFontCreateWithName(label.font as CFString, fontSize, nil)
        let styled = NSAttributedString(string: label.text, attributes: [
            NSAttributedString.Key(kCTFontAttributeName as String): font,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): color(label.ink),
            .kern: label.tracking,
        ])
        line = CTLineCreateWithAttributedString(styled)
        if CTLineGetTypographicBounds(line, nil, nil, nil) <= label.width { break }
        fontSize -= 1
    } while fontSize > label.size * 0.70
    precondition(CTLineGetTypographicBounds(line, nil, nil, nil) <= label.width, "Text overflow: \(label.text)")
    var ascent: CGFloat = 0
    CTLineGetTypographicBounds(line, &ascent, nil, nil)
    return (line, fontSize, ascent)
}

func drawMessageExample(_ lines: [String]) throws -> CGImage {
    let width = 1206
    let height = 2010
    let context = try bitmap(width: width, height: height)
    context.setFillColor(color("#FFFCF5"))
    context.fill(CGRect(x: 0, y: 0, width: width, height: height))

    let bubbleTop: CGFloat = 204
    let bubbleHeight = 112 + CGFloat(lines.count) * 104
    let bubble = CGRect(x: 85, y: CGFloat(height) - bubbleTop - bubbleHeight,
                        width: 1036, height: bubbleHeight)
    context.setFillColor(color("#FFF0BC"))
    context.addPath(rounded(bubble, radius: 52))
    context.fillPath()

    let tail = CGMutablePath()
    tail.move(to: CGPoint(x: bubble.minX + 14, y: bubble.maxY - 47))
    tail.addQuadCurve(to: CGPoint(x: bubble.minX - 49, y: bubble.maxY - 113),
                      control: CGPoint(x: bubble.minX - 1, y: bubble.maxY - 98))
    tail.addQuadCurve(to: CGPoint(x: bubble.minX + 14, y: bubble.maxY - 132),
                      control: CGPoint(x: bubble.minX - 25, y: bubble.maxY - 135))
    tail.closeSubpath()
    context.addPath(tail)
    context.fillPath()

    for (index, line) in lines.enumerated() {
        let label = Label(text: line, top: bubbleTop + 56 + CGFloat(index) * 104, left: 145, width: 916,
                          font: "Pretendard-Bold", size: 70, ink: "#27303C", tracking: -1.4)
        let fitted = fit(label)
        context.textPosition = CGPoint(x: label.left, y: CGFloat(height) - label.top - fitted.ascent)
        CTLineDraw(fitted.line, context)
    }
    guard let image = context.makeImage() else { throw RenderError.createContext(width, height) }
    return image
}

func drawingRect(_ rect: CGRect) -> CGRect {
    CGRect(x: rect.minX, y: referenceHeight - rect.maxY, width: rect.width, height: rect.height)
}

func rounded(_ rect: CGRect, radius: CGFloat) -> CGPath {
    CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
}

func screenshotRect(_ image: CGImage, in frame: CGRect) -> CGRect {
    let ratio = max(frame.width / CGFloat(image.width), frame.height / CGFloat(image.height))
    let size = CGSize(width: CGFloat(image.width) * ratio, height: CGFloat(image.height) * ratio)
    return CGRect(x: frame.midX - size.width / 2, y: frame.midY - size.height / 2,
                  width: size.width, height: size.height)
}

func draw(_ layer: Layer, in context: CGContext) {
    let frame = drawingRect(layer.frame)
    let screen = drawingRect(layer.screen)
    context.saveGState()
    context.translateBy(x: frame.midX, y: frame.midY)
    context.rotate(by: -layer.angle * .pi / 180)
    context.translateBy(x: -frame.midX, y: -frame.midY)

    context.saveGState()
    context.setShadow(offset: CGSize(width: 0, height: -17), blur: 38, color: color("#1C3859", alpha: 0.17))
    context.setFillColor(color(layer.edgeColor))
    context.addPath(rounded(frame, radius: layer.radius))
    context.fillPath()
    context.restoreGState()

    context.addPath(rounded(screen, radius: layer.radius - layer.border))
    context.clip()
    context.draw(layer.image, in: drawingRect(layer.imageFrame))
    if let highlight = layer.highlightFrame {
        context.setStrokeColor(color(brandBlue))
        context.setLineWidth(6)
        context.addPath(rounded(drawingRect(highlight), radius: 24))
        context.strokePath()
    }
    context.restoreGState()
}

func draw(panel: Panel, layers: [Layer], logo: CGImage, width: Int, height: Int) throws -> CGImage {
    let context = try bitmap(width: width, height: height)
    context.scaleBy(x: CGFloat(width) / referenceWidth, y: CGFloat(height) / referenceHeight)
    context.setFillColor(color(panelBackground))
    context.fill(CGRect(x: 0, y: 0, width: referenceWidth, height: referenceHeight))
    context.draw(logo, in: drawingRect(logoFrame))
    if panel.example != nil {
        context.setFillColor(color(exampleBackground))
        context.addPath(rounded(drawingRect(exampleFrame), radius: 30))
        context.fillPath()
    }
    for label in labels(for: panel) {
        let fitted = fit(label)
        context.textPosition = CGPoint(x: label.left, y: referenceHeight - label.top - fitted.ascent)
        CTLineDraw(fitted.line, context)
    }
    for layer in layers { draw(layer, in: context) }
    guard let image = context.makeImage() else { throw RenderError.createContext(width, height) }
    return image
}

func drawOverview(_ panels: [CGImage]) throws {
    let tileWidth = 290
    let tileHeight = 630
    let gap = 12
    let width = panels.count * tileWidth + (panels.count + 1) * gap
    let height = tileHeight + 2 * gap
    let context = try bitmap(width: width, height: height)
    context.setFillColor(color("#E3E9F4"))
    context.fill(CGRect(x: 0, y: 0, width: width, height: height))
    for (index, panel) in panels.enumerated() {
        context.draw(panel, in: CGRect(x: gap + index * (tileWidth + gap), y: gap, width: tileWidth, height: tileHeight))
    }
    guard let image = context.makeImage() else { throw RenderError.createContext(width, height) }
    try pngData(image).write(to: directory.appendingPathComponent("overview.png"), options: .atomic)
}

func xmlText(_ value: String) -> String {
    value.replacingOccurrences(of: "&", with: "&amp;")
        .replacingOccurrences(of: "<", with: "&lt;")
        .replacingOccurrences(of: ">", with: "&gt;")
}

func svgText(_ label: Label) -> String {
    let fitted = fit(label)
    let weight = label.font == "Pretendard-Bold" ? 700 : 400
    return """
    <text x="\(label.left)" y="\(label.top + fitted.ascent)" fill="\(label.ink)"
          font-family="Pretendard, Apple SD Gothic Neo, sans-serif" font-weight="\(weight)"
          font-size="\(fitted.size)" letter-spacing="\(label.tracking)">\(xmlText(label.text))</text>
    """
}

func svgLayer(_ layer: Layer, id: String) throws -> String {
    let frame = layer.frame
    let screen = layer.screen
    let imageRect = layer.imageFrame
    let imageData = try pngData(layer.image).base64EncodedString()
    let highlight = layer.highlightFrame.map { rect in
        """
        <rect x="\(rect.minX)" y="\(rect.minY)" width="\(rect.width)" height="\(rect.height)"
              rx="24" fill="none" stroke="\(brandBlue)" stroke-width="6" clip-path="url(#clip-\(id))"/>
        """
    } ?? ""
    return """
    <g id="layer-\(id)" transform="rotate(\(layer.angle) \(frame.midX) \(frame.midY))">
      <defs><clipPath id="clip-\(id)">
        <rect x="\(screen.minX)" y="\(screen.minY)" width="\(screen.width)" height="\(screen.height)" rx="\(layer.radius - layer.border)"/>
      </clipPath></defs>
      <rect x="\(frame.minX)" y="\(frame.minY)" width="\(frame.width)" height="\(frame.height)" rx="\(layer.radius)" fill="\(layer.edgeColor)" filter="url(#device-shadow)"/>
      <image id="capture-\(id)" x="\(imageRect.minX)" y="\(imageRect.minY)" width="\(imageRect.width)" height="\(imageRect.height)"
             clip-path="url(#clip-\(id))" xlink:href="data:image/png;base64,\(imageData)"/>
      \(highlight)
    </g>
    """
}

func writeStoryboard(_ panels: [(panel: Panel, layers: [Layer])]) throws {
    let gap: CGFloat = 32
    let width = CGFloat(panels.count) * (referenceWidth + gap) + gap
    let height = referenceHeight + 2 * gap
    let logoData = try Data(contentsOf: logoURL).base64EncodedString()
    var svg = """
    <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
         width="\(width)" height="\(height)" viewBox="0 0 \(width) \(height)">
    <title>NoLate 1.4.1 App Store screenshots · 한국어</title>
    <defs><filter id="device-shadow" x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="0" dy="17" stdDeviation="19" flood-color="#1C3859" flood-opacity="0.17"/>
    </filter></defs>
    <rect width="100%" height="100%" fill="#E3E9F4"/>
    """
    for (index, item) in panels.enumerated() {
        let panel = item.panel
        svg += """

        <g id="\(panel.name)" transform="translate(\(gap + CGFloat(index) * (referenceWidth + gap)) \(gap))">
          <rect width="\(referenceWidth)" height="\(referenceHeight)" fill="\(panelBackground)"/>
          <image x="\(logoFrame.minX)" y="\(logoFrame.minY)" width="\(logoFrame.width)" height="\(logoFrame.height)"
                 xlink:href="data:image/png;base64,\(logoData)"/>
        """
        if panel.example != nil {
            svg += """
            <rect x="\(exampleFrame.minX)" y="\(exampleFrame.minY)" width="\(exampleFrame.width)"
                  height="\(exampleFrame.height)" rx="30" fill="\(exampleBackground)"/>
            """
        }
        for label in labels(for: panel) { svg += svgText(label) }
        for (index, layer) in item.layers.enumerated() {
            svg += try svgLayer(layer, id: "\(panel.name)-\(index + 1)")
        }
        svg += "\n</g>"
    }
    svg += "\n</svg>\n"
    try svg.write(to: directory.appendingPathComponent("NoLate-1.4.1-storyboard.svg"), atomically: true, encoding: .utf8)
}

let panels = try JSONDecoder().decode([Panel].self, from: Data(contentsOf: directory.appendingPathComponent("panels.json")))
let logo = try readImage(logoURL)
let storyboard = try panels.map { panel in (panel: panel, layers: try panel.visuals.map(loadLayer)) }
var overview: [CGImage] = []

for item in storyboard {
    for (index, size) in sizes.enumerated() {
        let outputDirectory = directory.appendingPathComponent("\(size.width)x\(size.height)")
        try files.createDirectory(at: outputDirectory, withIntermediateDirectories: true)
        let destination = outputDirectory.appendingPathComponent("\(item.panel.name).png")
        let image = try draw(panel: item.panel, layers: item.layers, logo: logo, width: size.width, height: size.height)
        try pngData(image).write(to: destination, options: .atomic)
        let rendered = try readImage(destination)
        guard rendered.width == size.width, rendered.height == size.height,
              rendered.alphaInfo == .none || rendered.alphaInfo == .noneSkipLast else {
            throw RenderError.invalidImage(destination)
        }
        if index == 0 { overview.append(image) }
        print("\(outputDirectory.lastPathComponent)/\(destination.lastPathComponent)")
    }
}

try drawOverview(overview)
try writeStoryboard(storyboard)
