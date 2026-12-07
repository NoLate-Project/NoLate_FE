import UIKit

/// Animates the existing native splash artwork while React starts up.
/// Expo still removes the cover on first content, even mid-animation.
enum StartupLogoMotion {
  private static let baseDuration: CFTimeInterval = 1.22
  private static let brushStart = 0.276
  private static let brushEnd = 0.695
  private static let brushExtraTime: CFTimeInterval = 0.20
  private static let arrowShoulderPhase = 0.635
  private static let arrowTipPhase = 0.748
  private static let arrowShoulderY: CGFloat = 75
  private static let arrowTipY: CGFloat = 45.2

  @MainActor
  static func attach(to cover: UIView) {
    guard !UIAccessibility.isReduceMotionEnabled else { return }
    cover.addSubview(StartupLogoTrigger())
  }

  @MainActor
  fileprivate static func play(in cover: UIView) {
    guard !UIAccessibility.isReduceMotionEnabled, cover.window != nil, !cover.isHidden,
          let logo = cover.subviews.compactMap({ $0 as? UIImageView }).first,
          let image = logo.image, let artwork = image.cgImage else { return }

    cover.layoutIfNeeded()
    let size = logo.bounds.width
    guard size > 0 else { return }

    let glow = makeGlow(size: size, center: logo.center)
    let card = CATransformLayer()
    card.bounds = logo.bounds
    card.position = logo.center

    let faceFrame = CGRect(x: size * 0.043, y: size * 0.022, width: size * 0.914, height: size * 0.916)
    let imageLayer = CALayer()
    imageLayer.frame = card.bounds
    imageLayer.contents = artwork
    imageLayer.contentsGravity = .resizeAspect
    imageLayer.contentsScale = image.scale
    imageLayer.allowsEdgeAntialiasing = true
    card.addSublayer(imageLayer)

    let plate = makePlate(frame: faceFrame, radius: size * 0.28)
    let reflection = makeReflection(in: plate.bounds)
    plate.addSublayer(reflection)
    imageLayer.addSublayer(plate)

    CATransaction.begin()
    CATransaction.setDisableActions(true)
    let restingOpacity = logo.layer.opacity
    CATransaction.setCompletionBlock { [weak logo] in
      CATransaction.begin()
      CATransaction.setDisableActions(true)
      logo?.layer.opacity = restingOpacity
      glow.removeFromSuperlayer()
      card.removeFromSuperlayer()
      CATransaction.commit()
    }
    cover.layer.insertSublayer(glow, below: logo.layer)
    cover.layer.insertSublayer(card, above: logo.layer)
    logo.layer.opacity = 0

    animateDeparture(in: card, size: size)
    glow.add(track("opacity", [0, 0, 0.34, 0.18, 0], [0, 0.21, 0.42, 0.65, 1]), forKey: "startup-glow")
    glow.add(track("transform.scale", [0.60, 0.70, 1.08, 1.25], [0, 0.21, 0.56, 1]), forKey: "startup-spread")
    reflection.add(track("opacity", [0, 0, 0.62, 0.34, 0, 0], [0, 0.74, 0.81, 0.88, 0.97, 1]), forKey: "startup-light")
    reflection.add(track("transform.translation.x", [-size, -size, size, size], [0, 0.74, 0.97, 1]), forKey: "startup-sweep")
    CATransaction.commit()
  }

  private static func animateDeparture(in card: CATransformLayer, size: CGFloat) {
    let paths = makeSymbolPaths(size: size)
    let pinCenter = CGPoint(x: size * 136 / 246, y: size * 146 / 246)
    let ping = makePinPing(center: pinCenter, diameter: size * 0.20)
    card.addSublayer(ping)
    ping.add(track("opacity", [0, 0, 0.62, 0, 0], [0, 0.244, 0.277, 0.415, 1]), forKey: "pin-signal")
    ping.add(track("transform.scale", [0.72, 0.72, 1.54, 1.54], [0, 0.244, 0.415, 1]), forKey: "pin-ring")

    let brush = makeDepartureBrush(size: size)
    card.addSublayer(brush.paint)
    brush.reveal.add(track("strokeEnd", [0, 0, 0.075, 0.34, 0.74, brush.shoulder, brush.upper, 1, 1],
                           [0, brushStart, 0.323, 0.44, 0.575, arrowShoulderPhase, brushEnd, arrowTipPhase, 1]), forKey: "draw-route")
    brush.paint.add(track("opacity", [0, 0, 1, 1, 0, 0], [0, brushStart, 0.31, arrowTipPhase, 0.845, 1]), forKey: "route-pigment")

    let rest = glyphPose()
    addGlyph(paths.pin, to: card, height: size * 0.067,
             poses: [rest, glyphPose(y: -size * 0.105, pitch: 12, depth: 1), glyphPose(y: size * 0.016, depth: 0.70, scaleY: 0.93),
                     glyphPose(depth: 1), glyphPose(depth: 0.72), rest],
             opacity: [1, 1, 1, 1, 1, 1], times: [0, 0.126, 0.244, 0.315, 0.75, 1])
    addGlyph(paths.letter, to: card, height: size * 0.067,
             poses: [rest, rest, rest, glyphPose(x: -size * 0.04, y: size * 0.018),
                     glyphPose(pitch: 8, depth: 0.96), glyphPose(depth: 0.70), rest],
             opacity: [1, 1, 0, 0, 1, 1, 1], times: [0, 0.055, 0.135, 0.325, 0.475, 0.76, 1])
    let arrow = addGlyph(paths.arrow, to: card, height: size * 0.067,
                         poses: [rest, rest, rest, rest, glyphPose(y: size * 0.013, pitch: 4, depth: 0.72),
                                 glyphPose(pitch: 7, depth: 1), rest],
                         opacity: [1, 1, 0, 0, 1, 1, 1], times: [0, 0.055, 0.135, 0.305, 0.38, 0.758, 1])
    revealArrow(arrow, size: size, bottom: paths.arrow.boundingBoxOfPath.maxY)

    let cardShift = track("transform.translation.y", [0, size * 0.008, -size * 0.025, 0], [0, 0.25, 0.72, 1])
    card.add(cardShift, forKey: "departure-lift")
  }

  private static func makeDepartureBrush(size: CGFloat) -> (paint: CALayer, reveal: CAShapeLayer, shoulder: Double, upper: Double) {
    let points = departureBrushPoints(size: size)
    let distances = brushDistances(points)
    let sourceScale = size / 246
    let spine = CGMutablePath()
    spine.addLines(between: points)
    let outline = brushOutline(points: points, distances: distances, size: size)

    let paint = CALayer()
    paint.frame = CGRect(x: 0, y: 0, width: size, height: size)
    paint.opacity = 0

    let pigment = CAGradientLayer()
    pigment.frame = outline.boundingBoxOfPath
    pigment.startPoint = CGPoint(x: 0.28, y: 0.18)
    pigment.endPoint = CGPoint(x: 0.98, y: 0.79)
    pigment.colors = [
      UIColor(red: 0.37, green: 0.73, blue: 0.97, alpha: 0.85).cgColor,
      UIColor(red: 0.88, green: 0.98, blue: 1, alpha: 1).cgColor,
      UIColor(red: 0.64, green: 0.88, blue: 1, alpha: 0.95).cgColor,
    ]
    pigment.locations = [0, 0.51, 1]

    let silhouette = CAShapeLayer()
    silhouette.frame = pigment.bounds
    var offset = CGAffineTransform(translationX: -pigment.frame.minX, y: -pigment.frame.minY)
    silhouette.path = outline.copy(using: &offset)
    silhouette.fillColor = UIColor.black.cgColor
    pigment.mask = silhouette
    paint.addSublayer(pigment)

    // The moving brush tip reveals the pressure-shaped pigment behind it.
    let reveal = CAShapeLayer()
    reveal.frame = paint.bounds
    reveal.path = spine
    reveal.fillColor = nil
    reveal.strokeColor = UIColor.black.cgColor
    reveal.lineWidth = size * 0.071
    reveal.lineCap = .round
    reveal.lineJoin = .round
    reveal.strokeEnd = 0
    paint.mask = reveal
    return (paint, reveal,
            brushProgress(atY: arrowShoulderY * sourceScale, points: points, distances: distances),
            brushProgress(atY: 55 * sourceScale, points: points, distances: distances))
  }

  private static func departureBrushPoints(size: CGFloat) -> [CGPoint] {
    // The first two curves follow the pin and the lower rim of the final arrow.
    let start = CGPoint(x: 144, y: 172)
    let bend = CGPoint(x: 151, y: 181)
    let base = CGPoint(x: 173, y: 151)
    let tip = CGPoint(x: 173, y: arrowTipY)
    let segments = [
      (control1: CGPoint(x: 145.33, y: 178), control2: CGPoint(x: 147.67, y: 181), end: bend, steps: 10),
      (control1: CGPoint(x: 166, y: 183), control2: CGPoint(x: 173, y: 167), end: base, steps: 22),
      (control1: CGPoint(x: 173, y: 116), control2: CGPoint(x: 173, y: 81), end: tip, steps: 64),
    ]
    var points = [start]
    var previous = start
    for segment in segments {
      for step in 1...segment.steps {
        let t = CGFloat(step) / CGFloat(segment.steps)
        let inverse = 1 - t
        let first = inverse * inverse * inverse
        let second = 3 * inverse * inverse * t
        let third = 3 * inverse * t * t
        let fourth = t * t * t
        points.append(CGPoint(
          x: first * previous.x + second * segment.control1.x + third * segment.control2.x + fourth * segment.end.x,
          y: first * previous.y + second * segment.control1.y + third * segment.control2.y + fourth * segment.end.y
        ))
      }
      previous = segment.end
    }
    let scale = CGAffineTransform(scaleX: size / 246, y: size / 246)
    return points.map { $0.applying(scale) }
  }

  private static func brushDistances(_ points: [CGPoint]) -> [CGFloat] {
    var distances: [CGFloat] = [0]
    for (first, second) in zip(points, points.dropFirst()) {
      distances.append(distances[distances.count - 1] + hypot(second.x - first.x, second.y - first.y))
    }
    return distances
  }

  private static func brushProgress(atY y: CGFloat, points: [CGPoint], distances: [CGFloat]) -> Double {
    for index in 1..<points.count where points[index - 1].y > y && points[index].y <= y {
      let fraction = (points[index - 1].y - y) / (points[index - 1].y - points[index].y)
      let distance = distances[index - 1] + fraction * (distances[index] - distances[index - 1])
      return Double(distance / distances[distances.count - 1])
    }
    return 1
  }

  private static func brushOutline(points: [CGPoint], distances: [CGFloat], size: CGFloat) -> CGPath {
    let length = distances[distances.count - 1]
    var left: [CGPoint] = []
    var right: [CGPoint] = []
    for (index, point) in points.enumerated() {
      let t = distances[index] / length
      let previous = points[max(0, index - 1)]
      let next = points[min(points.count - 1, index + 1)]
      let tangentLength = hypot(next.x - previous.x, next.y - previous.y)
      let normalX = -(next.y - previous.y) / tangentLength
      let normalY = (next.x - previous.x) / tangentLength
      let pressure = pow(max(0, sin(.pi * t)), 0.73)
      let shoulderDistance = (point.y * 246 / size - arrowShoulderY) / 10
      let pressureAtShoulder = 0.006 * exp(-shoulderDistance * shoulderDistance)
      let halfWidth = size * (0.004 + 0.022 * pressure + pressureAtShoulder)
      let grain = size * sin(.pi * 23 * t) * 0.0015 * pressure
      let tilt = 0.18 * sin(.pi * 4 * t)
      let leftWidth = halfWidth * (1 + tilt) + grain
      let rightWidth = halfWidth * (1 - tilt) - grain * 0.6
      left.append(CGPoint(x: point.x + leftWidth * normalX, y: point.y + leftWidth * normalY))
      right.append(CGPoint(x: point.x - rightWidth * normalX, y: point.y - rightWidth * normalY))
    }
    let outline = CGMutablePath()
    outline.addLines(between: left + right.reversed())
    outline.closeSubpath()
    return outline
  }

  private static func revealArrow(_ arrow: CALayer, size: CGFloat, bottom: CGFloat) {
    let sourceScale = size / 246
    let shoulder = arrowShoulderY * sourceScale
    let tip = arrowTipY * sourceScale
    let feather = size * 0.034
    let matte = CALayer()
    matte.frame = arrow.bounds
    arrow.mask = matte

    let shaft = CALayer()
    shaft.frame = CGRect(x: 0, y: shoulder, width: size, height: size - shoulder)
    shaft.masksToBounds = true
    matte.addSublayer(shaft)
    let shaftWipe = makeArrowWipe(bounds: shaft.bounds, feather: feather)
    shaft.addSublayer(shaftWipe)
    let shaftHidden = bottom - shoulder + feather * 1.4
    shaftWipe.add(track("transform.translation.y", [0, 0, shaftHidden, shaftHidden, shaftHidden * 0.84, feather * 0.58, 0, 0],
                        [0, 0.135, 0.305, 0.45, 0.535, arrowShoulderPhase, brushEnd, 1]), forKey: "paint-arrow-shaft")

    let head = CALayer()
    head.frame = CGRect(x: 0, y: 0, width: size, height: shoulder)
    head.masksToBounds = true
    matte.addSublayer(head)
    let headWipe = makeArrowWipe(bounds: head.bounds, feather: feather)
    head.addSublayer(headWipe)
    let headHidden = shoulder + feather * 1.4
    headWipe.add(track("transform.translation.y",
                       [0, 0, headHidden, headHidden, shoulder + feather * 0.32, 55 * sourceScale + feather * 0.35, tip, 0, 0],
                       [0, 0.135, 0.305, 0.59, arrowShoulderPhase, brushEnd, arrowTipPhase, 0.80, 1]), forKey: "paint-arrow-tip")

    // Open the shoulders from the stroke's center as the brush advances into the head.
    let spread = CAGradientLayer()
    spread.bounds = CGRect(x: 0, y: 0, width: size * 0.212, height: shoulder)
    spread.position = CGPoint(x: 173 * sourceScale, y: shoulder * 0.5)
    spread.startPoint = CGPoint(x: 0, y: 0.5)
    spread.endPoint = CGPoint(x: 1, y: 0.5)
    spread.colors = [UIColor.clear.cgColor, UIColor.black.cgColor, UIColor.black.cgColor, UIColor.clear.cgColor]
    spread.locations = [0, 0.07, 0.93, 1]
    head.mask = spread
    spread.add(track("transform.scale.x", [1, 1, 0.39, 0.39, 0.75, 0.94, 1, 1],
                     [0, 0.135, 0.305, arrowShoulderPhase, 0.677, 0.72, arrowTipPhase, 1]), forKey: "spread-pigment-to-shoulders")
  }

  private static func makeArrowWipe(bounds: CGRect, feather: CGFloat) -> CAGradientLayer {
    let mask = CAGradientLayer()
    mask.frame = bounds.insetBy(dx: 0, dy: -feather)
    mask.startPoint = CGPoint(x: 0.5, y: 0)
    mask.endPoint = CGPoint(x: 0.5, y: 1)
    mask.colors = [UIColor.clear.cgColor, UIColor.black.cgColor, UIColor.black.cgColor]
    mask.locations = [0, NSNumber(value: Double(feather / mask.bounds.height)), 1]
    return mask
  }

  private static func glyphPose(x: CGFloat = 0, y: CGFloat = 0, pitch: CGFloat = 0, depth: CGFloat = 0.04, scaleY: CGFloat = 1) -> NSValue {
    var transform = CATransform3DIdentity
    transform.m34 = -1 / 310
    transform = CATransform3DTranslate(transform, x, y, 0)
    transform = CATransform3DRotate(transform, pitch * .pi / 180, 1, 0, 0)
    return NSValue(caTransform3D: CATransform3DScale(transform, 1, scaleY, depth))
  }

  @discardableResult
  private static func addGlyph(_ path: CGPath, to card: CATransformLayer, height: CGFloat,
                               poses: [NSValue], opacity: [CGFloat], times: [Double]) -> CALayer {
    // Group the layers for opacity so a waiting glyph fades as one solid piece.
    let group = CALayer()
    group.frame = card.bounds
    group.allowsGroupOpacity = true
    let glyph = makeRaisedSymbol(path: path, bounds: group.bounds, height: height)
    group.addSublayer(glyph)
    card.addSublayer(group)
    let movement = track("transform", poses, times)
    movement.timingFunctions = Array(repeating: CAMediaTimingFunction(controlPoints: 0.25, 0.25, 0.35, 1), count: times.count - 1)
    glyph.add(movement, forKey: "glyph-movement")
    group.add(track("opacity", opacity, times), forKey: "glyph-presence")
    return group
  }

  private static func makePinPing(center: CGPoint, diameter: CGFloat) -> CALayer {
    let ring = CALayer()
    ring.bounds = CGRect(x: 0, y: 0, width: diameter, height: diameter)
    ring.position = center
    ring.cornerRadius = diameter * 0.5
    ring.borderWidth = 1
    ring.borderColor = UIColor(red: 0.68, green: 0.92, blue: 1, alpha: 1).cgColor
    ring.opacity = 0
    return ring
  }

  private static func track(_ path: String, _ values: [Any], _ keyTimes: [Double]) -> CAKeyframeAnimation {
    let animation = CAKeyframeAnimation(keyPath: path)
    animation.values = values
    let duration = baseDuration + brushExtraTime
    animation.keyTimes = keyTimes.map { time in
      let drawnFraction = max(0, min(1, (time - brushStart) / (brushEnd - brushStart)))
      return NSNumber(value: (time * baseDuration + drawnFraction * brushExtraTime) / duration)
    }
    animation.duration = duration
    return animation
  }

  private static func makeGlow(size: CGFloat, center: CGPoint) -> CAGradientLayer {
    let glow = CAGradientLayer()
    glow.bounds = CGRect(x: 0, y: 0, width: size * 3.1, height: size * 2.8)
    glow.position = CGPoint(x: center.x + 3, y: center.y - 7)
    glow.type = .radial
    glow.startPoint = CGPoint(x: 0.47, y: 0.47)
    glow.endPoint = CGPoint(x: 0.87, y: 0.88)
    glow.colors = [
      UIColor(red: 0.19, green: 0.56, blue: 1, alpha: 0.49).cgColor,
      UIColor(red: 0.25, green: 0.69, blue: 1, alpha: 0.22).cgColor,
      UIColor.clear.cgColor,
    ]
    glow.locations = [0, 0.42, 0.92]
    glow.opacity = 0
    return glow
  }

  private static func makePlate(frame: CGRect, radius: CGFloat) -> CAGradientLayer {
    let plate = CAGradientLayer()
    plate.frame = frame
    plate.cornerRadius = radius
    plate.masksToBounds = true
    plate.startPoint = CGPoint(x: 0.04, y: 0.02)
    plate.endPoint = CGPoint(x: 0.91, y: 0.87)
    plate.colors = [
      UIColor(red: 0.20, green: 0.62, blue: 0.99, alpha: 1).cgColor,
      UIColor(red: 0.02, green: 0.45, blue: 0.99, alpha: 1).cgColor,
      UIColor(red: 0, green: 0.35, blue: 0.96, alpha: 1).cgColor,
    ]
    plate.locations = [0, 0.48, 1]
    return plate
  }

  private static func makeRaisedSymbol(path: CGPath, bounds: CGRect, height: CGFloat) -> CATransformLayer {
    let symbol = CATransformLayer()
    symbol.frame = bounds
    symbol.transform = CATransform3DMakeScale(1, 1, 0.04)
    let slices = 8
    for index in 0..<slices {
      let elevation = CGFloat(index) / CGFloat(slices)
      let edge = CAShapeLayer()
      edge.frame = bounds
      edge.path = path
      edge.fillRule = .evenOdd
      edge.zPosition = height * elevation
      edge.fillColor = UIColor(red: 0.22 + 0.58 * elevation, green: 0.49 + 0.42 * elevation, blue: 0.80 + 0.17 * elevation, alpha: 1).cgColor
      symbol.addSublayer(edge)
    }

    let mask = CAShapeLayer()
    mask.frame = bounds
    mask.path = path
    mask.fillRule = .evenOdd
    mask.fillColor = UIColor.black.cgColor

    let top = CAGradientLayer()
    top.frame = bounds
    top.zPosition = height
    top.startPoint = CGPoint(x: 0.23, y: 0.20)
    top.endPoint = CGPoint(x: 0.82, y: 0.83)
    top.colors = [UIColor.white.cgColor, UIColor(red: 0.87, green: 0.96, blue: 1, alpha: 1).cgColor]
    top.mask = mask
    symbol.addSublayer(top)
    return symbol
  }

  /// Shape traced in the 246px source mark's coordinate space, including the pin's open center.
  private static func makeSymbolPaths(size: CGFloat) -> (letter: CGPath, pin: CGPath, arrow: CGPath) {
    let scale = CGAffineTransform(scaleX: size / 246, y: size / 246)
    var path = UIBezierPath()

    path.move(to: CGPoint(x: 59.5, y: 182))
    path.addLine(to: CGPoint(x: 59.5, y: 88))
    path.addCurve(to: CGPoint(x: 77, y: 72), controlPoint1: CGPoint(x: 60, y: 77.5), controlPoint2: CGPoint(x: 69, y: 71.8))
    path.addQuadCurve(to: CGPoint(x: 91, y: 77), controlPoint: CGPoint(x: 85, y: 71.3))
    path.addLine(to: CGPoint(x: 129, y: 121))
    path.addQuadCurve(to: CGPoint(x: 112, y: 136.5), controlPoint: CGPoint(x: 117.4, y: 125))
    path.addLine(to: CGPoint(x: 83.6, y: 104.5))
    path.addLine(to: CGPoint(x: 83.6, y: 182))
    path.addQuadCurve(to: CGPoint(x: 81.4, y: 185), controlPoint: CGPoint(x: 83.6, y: 185))
    path.addLine(to: CGPoint(x: 62, y: 185))
    path.addQuadCurve(to: CGPoint(x: 59.5, y: 182), controlPoint: CGPoint(x: 59.5, y: 185))
    path.close()
    path.apply(scale)
    let letter = path.cgPath

    path = UIBezierPath()
    path.move(to: CGPoint(x: 143.8, y: 184.5))
    path.addCurve(to: CGPoint(x: 162.7, y: 152), controlPoint1: CGPoint(x: 155, y: 171.5), controlPoint2: CGPoint(x: 162, y: 161.5))
    path.addLine(to: CGPoint(x: 162.7, y: 75))
    path.addLine(to: CGPoint(x: 152, y: 75))
    path.addQuadCurve(to: CGPoint(x: 151.7, y: 72.4), controlPoint: CGPoint(x: 150.5, y: 74.7))
    path.addLine(to: CGPoint(x: 173, y: arrowTipY))
    path.addLine(to: CGPoint(x: 194.4, y: 72.4))
    path.addQuadCurve(to: CGPoint(x: 193.6, y: 75), controlPoint: CGPoint(x: 196, y: 75))
    path.addLine(to: CGPoint(x: 183, y: 75))
    path.addLine(to: CGPoint(x: 183, y: 152))
    path.addCurve(to: CGPoint(x: 143.8, y: 184.5), controlPoint1: CGPoint(x: 181.5, y: 174), controlPoint2: CGPoint(x: 165.4, y: 190))
    path.close()
    path.apply(scale)
    let arrow = path.cgPath

    path = UIBezierPath()
    path.move(to: CGPoint(x: 136, y: 180))
    path.addCurve(to: CGPoint(x: 118, y: 146.5), controlPoint1: CGPoint(x: 133.3, y: 177.3), controlPoint2: CGPoint(x: 118, y: 155.1))
    path.addCurve(to: CGPoint(x: 136, y: 128), controlPoint1: CGPoint(x: 118, y: 136.2), controlPoint2: CGPoint(x: 126.3, y: 128))
    path.addCurve(to: CGPoint(x: 154, y: 146.5), controlPoint1: CGPoint(x: 145.7, y: 128), controlPoint2: CGPoint(x: 154, y: 136.2))
    path.addCurve(to: CGPoint(x: 136, y: 180), controlPoint1: CGPoint(x: 154, y: 155), controlPoint2: CGPoint(x: 139, y: 176.6))
    path.close()
    path.append(UIBezierPath(ovalIn: CGRect(x: 128.7, y: 137.8, width: 15, height: 15.6)))

    path.apply(scale)
    return (letter, path.cgPath, arrow)
  }

  private static func makeReflection(in bounds: CGRect) -> CAGradientLayer {
    let reflection = CAGradientLayer()
    reflection.frame = bounds
    reflection.startPoint = CGPoint(x: 0, y: 0.39)
    reflection.endPoint = CGPoint(x: 1, y: 0.68)
    reflection.colors = [
      UIColor.clear.cgColor,
      UIColor(red: 0.52, green: 0.86, blue: 1, alpha: 0.12).cgColor,
      UIColor(red: 0.78, green: 0.95, blue: 1, alpha: 0.37).cgColor,
      UIColor.white.withAlphaComponent(0.42).cgColor,
      UIColor(red: 0.63, green: 0.89, blue: 1, alpha: 0.14).cgColor,
      UIColor.clear.cgColor,
    ]
    reflection.locations = [0.14, 0.34, 0.45, 0.50, 0.58, 0.78]
    reflection.opacity = 0
    return reflection
  }
}

/// Expo may attach its cover before or after UIScene activation.
private final class StartupLogoTrigger: UIView {
  init() {
    super.init(frame: .zero)
    isUserInteractionEnabled = false
    accessibilityElementsHidden = true
  }

  required init?(coder: NSCoder) { nil }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    guard window != nil else { return }
    DispatchQueue.main.async { [weak self] in
      guard let self, self.window != nil, let cover = self.superview else { return }
      self.removeFromSuperview()
      StartupLogoMotion.play(in: cover)
    }
  }
}
