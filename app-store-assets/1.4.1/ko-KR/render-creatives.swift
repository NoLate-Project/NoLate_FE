import CoreGraphics
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

let directory = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
let assetDirectory = directory.deletingLastPathComponent().deletingLastPathComponent()
let fonts = assetDirectory.appendingPathComponent("1.3.0/ko-KR/v3-white-refined/fonts")
let logoURL = assetDirectory.deletingLastPathComponent().appendingPathComponent("assets/curation/nolate-logo@3x.png")
let colorSpace = CGColorSpace(name: CGColorSpace.sRGB)!
let ink = 0x101B30
let blue = 0x1959DB
let secondaryInk = 0x42516B
let background = 0xF5F7FB

for name in ["Pretendard-Bold", "Pretendard-Regular"] {
    CTFontManagerRegisterFontsForURL(fonts.appendingPathComponent("\(name).otf") as CFURL, .process, nil)
}

enum ArtError: Error {
    case invalidImage(URL)
    case invalidCrop(CGRect)
    case cannotRender(String)
}

func color(_ hex: Int, alpha: CGFloat = 1) -> CGColor {
    CGColor(colorSpace: colorSpace, components: [
        CGFloat((hex >> 16) & 255) / 255,
        CGFloat((hex >> 8) & 255) / 255,
        CGFloat(hex & 255) / 255,
        alpha
    ])!
}

func load(_ url: URL) throws -> CGImage {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        throw ArtError.invalidImage(url)
    }
    return image
}

func crop(_ image: CGImage, to box: CGRect) throws -> CGImage {
    let bounds = CGRect(x: 0, y: 0, width: image.width, height: image.height)
    let pixels = CGRect(x: box.minX * bounds.width, y: box.minY * bounds.height,
                        width: box.width * bounds.width, height: box.height * bounds.height).integral
    guard bounds.contains(pixels), let image = image.cropping(to: pixels) else {
        throw ArtError.invalidCrop(pixels)
    }
    return image
}

struct Artwork {
    let name: String
    let width: Int
    let height: Int
    let safeArea: CGRect

    var size: CGRect { CGRect(x: 0, y: 0, width: width, height: height) }

    func rect(_ box: CGRect) -> CGRect {
        CGRect(x: box.minX, y: CGFloat(height) - box.maxY, width: box.width, height: box.height)
    }

    func title(_ value: String, x: CGFloat, top: CGFloat, size: CGFloat, ink: Int,
               weight: String = "Bold", in context: CGContext) {
        let font = CTFontCreateWithName("Pretendard-\(weight)" as CFString, size, nil)
        let text = NSAttributedString(string: value, attributes: [
            NSAttributedString.Key(kCTFontAttributeName as String): font,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): color(ink),
            NSAttributedString.Key(kCTKernAttributeName as String): -size * 0.026
        ])
        let line = CTLineCreateWithAttributedString(text)
        var ascent: CGFloat = 0
        var descent: CGFloat = 0
        let width = CTLineGetTypographicBounds(line, &ascent, &descent, nil)
        let bounds = CGRect(x: x, y: top, width: width, height: ascent + descent)
        precondition(safeArea.contains(bounds), "\(name) text outside crop-safe area: \(bounds)")
        context.textPosition = CGPoint(x: x, y: CGFloat(height) - top - ascent)
        CTLineDraw(line, context)
    }

    func brand(_ logo: CGImage, x: CGFloat, top: CGFloat, size: CGFloat, in context: CGContext) {
        let box = CGRect(x: x, y: top, width: size, height: size)
        precondition(safeArea.contains(box))
        context.draw(logo, in: rect(box))
        title("NoLate", x: x + size * 1.22, top: top + size * 0.14,
              size: size * 0.72, ink: ink, in: context)
    }

    func phone(_ image: CGImage, at frame: CGRect, angle: CGFloat, in context: CGContext) {
        let outer = rect(frame)
        let inner = outer.insetBy(dx: 7, dy: 7)
        context.saveGState()
        context.translateBy(x: outer.midX, y: outer.midY)
        context.rotate(by: angle)
        context.translateBy(x: -outer.midX, y: -outer.midY)
        context.setShadow(offset: CGSize(width: 0, height: -17), blur: 47, color: color(0x142746, alpha: 0.18))
        context.setFillColor(color(0x364458))
        context.addPath(CGPath(roundedRect: outer, cornerWidth: 55, cornerHeight: 55, transform: nil))
        context.fillPath()
        context.setShadow(offset: .zero, blur: 0, color: nil)
        context.addPath(CGPath(roundedRect: inner, cornerWidth: 48, cornerHeight: 48, transform: nil))
        context.clip()
        context.draw(image, in: inner)
        context.restoreGState()
    }

    func panel(_ image: CGImage, x: CGFloat, top: CGFloat, width: CGFloat, in context: CGContext) {
        let height = width * CGFloat(image.height) / CGFloat(image.width)
        let box = CGRect(x: x, y: top, width: width, height: height)
        precondition(safeArea.contains(box), "\(name) primary capture outside crop-safe area: \(box)")
        let bounds = rect(box)
        let silhouette = CGPath(roundedRect: bounds, cornerWidth: 34, cornerHeight: 34, transform: nil)
        context.saveGState()
        context.setShadow(offset: CGSize(width: 0, height: -20), blur: 51, color: color(0x162A50, alpha: 0.18))
        context.setFillColor(color(0xFFFFFF))
        context.addPath(silhouette)
        context.fillPath()
        context.setShadow(offset: .zero, blur: 0, color: nil)
        context.addPath(silhouette)
        context.clip()
        context.draw(image, in: bounds)
        context.restoreGState()
    }

    func render(draw: (CGContext) -> Void) throws {
        guard let context = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8,
                                      bytesPerRow: width * 4, space: colorSpace,
                                      bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else {
            throw ArtError.cannotRender(name)
        }
        context.interpolationQuality = .high
        context.setFillColor(color(background))
        context.fill(size)
        draw(context)
        let output = directory.appendingPathComponent(name).appendingPathExtension("png")
        guard let image = context.makeImage(),
              let writer = CGImageDestinationCreateWithURL(output as CFURL, UTType.png.identifier as CFString, 1, nil) else {
            throw ArtError.cannotRender(name)
        }
        CGImageDestinationAddImage(writer, image, nil)
        guard CGImageDestinationFinalize(writer) else { throw ArtError.cannotRender(name) }
    }
}

let source = directory.appendingPathComponent("source")
let logo = try load(logoURL)
let calendar = try load(source.appendingPathComponent("calendar-month.png"))
let list = try load(source.appendingPathComponent("calendar-list.png"))
let event = try load(source.appendingPathComponent("departure.png"))
let timeCard = try crop(event, to: CGRect(x: 0.047, y: 0.238, width: 0.906, height: 0.231))
let eventCard = try crop(event, to: CGRect(x: 0.039, y: 0.13, width: 0.926, height: 0.351))

// Apple creative asset template coordinates are measured from the top-left.
let header = Artwork(name: "header-3840x1646", width: 3840, height: 1646,
                     safeArea: CGRect(x: 1097, y: 493, width: 1646, height: 661))
try header.render { context in
    header.phone(calendar, at: CGRect(x: 2210, y: 209, width: 655, height: 1419), angle: -0.064, in: context)
    header.panel(timeCard, x: 2027, top: 763, width: 677, in: context)
    header.brand(logo, x: 1155, top: 532, size: 84, in: context)
    header.title("약속부터", x: 1155, top: 643, size: 163, ink: ink, in: context)
    header.title("출발까지.", x: 1155, top: 823, size: 163, ink: blue, in: context)
    header.title("일정과 추천 출발 시각을 한곳에서", x: 1162, top: 1022,
                 size: 53, ink: secondaryInk, weight: "Regular", in: context)
}

let search = Artwork(name: "search-3840x2560", width: 3840, height: 2560,
                     safeArea: CGRect(x: 836, y: 765, width: 2168, height: 1030))
try search.render { context in
    search.phone(list, at: CGRect(x: 2260, y: 502, width: 778, height: 1691), angle: -0.057, in: context)
    search.panel(eventCard, x: 2008, top: 1024, width: 905, in: context)
    search.brand(logo, x: 915, top: 827, size: 107, in: context)
    search.title("일정에 맞춰", x: 915, top: 1015, size: 201, ink: ink, in: context)
    search.title("출발 준비.", x: 915, top: 1238, size: 201, ink: blue, in: context)
    search.title("캘린더에서 나설 시각까지", x: 923, top: 1529,
                 size: 72, ink: secondaryInk, weight: "Regular", in: context)
}
