// Cuts the product out of an Open Beauty Facts photo, on this Mac, with Apple's Vision subject cut-out. Nothing is uploaded.
// Build: swiftc -O tools/skin-cutout.swift -o <scratch>/cutout   Run: cutout <in-folder> <out-folder> > report.tsv
// Three tries per photo: "a" the subject itself; "h" the subject without the hand that holds it; "b" the flat front of a box,
// found by its four corners and straightened.
// Nothing on the label is changed. Every result is then looked at by a person or thrown away (tools/skin-cutouts.json).
import Foundation
import Vision
import CoreImage
import CoreImage.CIFilterBuiltins
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments, inDir = URL(fileURLWithPath: args[1]), outDir = URL(fileURLWithPath: args[2])
let ctx = CIContext(options: [.useSoftwareRenderer: false]), rgb = CGColorSpace(name: CGColorSpace.sRGB)!

func save(_ im: CIImage, _ name: String) {
  let r = im.extent.integral; guard r.width > 8, r.height > 8, let cg = ctx.createCGImage(im, from: r, format: .RGBA8, colorSpace: rgb) else { return }
  let d = CGImageDestinationCreateWithURL(outDir.appendingPathComponent(name) as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(d, cg, nil); CGImageDestinationFinalize(d)
}
/// Share of the picture's four edges that the mask touches: a product that runs out of the frame touches a lot.
func edges(_ b: CVPixelBuffer) -> [Double] {
  CVPixelBufferLockBaseAddress(b, .readOnly); defer { CVPixelBufferUnlockBaseAddress(b, .readOnly) }
  let w = CVPixelBufferGetWidth(b), h = CVPixelBufferGetHeight(b), s = CVPixelBufferGetBytesPerRow(b) / 4, p = CVPixelBufferGetBaseAddress(b)!.assumingMemoryBound(to: Float.self)
  func on(_ x: Int, _ y: Int) -> Double { p[y * s + x] > 0.5 ? 1 : 0 }
  let t = (0..<w).reduce(0.0) { $0 + on($1, 1) } / Double(w), bo = (0..<w).reduce(0.0) { $0 + on($1, h - 2) } / Double(w)
  let l = (0..<h).reduce(0.0) { $0 + on(1, $1) } / Double(h), r = (0..<h).reduce(0.0) { $0 + on(w - 2, $1) } / Double(h)
  return [t, r, bo, l]
}
let files = try! FileManager.default.contentsOfDirectory(at: inDir, includingPropertiesForKeys: nil).filter { $0.pathExtension == "jpg" }.sorted { $0.path < $1.path }
print("code\thands\tsubjects\ttop\tright\tbottom\tleft\tbox")
for f in files {
  autoreleasepool {
    let code = f.deletingPathExtension().lastPathComponent
    guard let src = CIImage(contentsOf: f, options: [.applyOrientationProperty: true]) else { print("\(code)\tunreadable"); return }
    let h = VNImageRequestHandler(ciImage: src), hands = VNDetectHumanHandPoseRequest(), fg = VNGenerateForegroundInstanceMaskRequest()
    hands.maximumHandCount = 4; 
    try? h.perform([hands]); try? h.perform([fg])
    let person = VNGeneratePersonSegmentationRequest(); person.qualityLevel = .accurate; person.outputPixelFormat = kCVPixelFormatType_OneComponent8; try? h.perform([person])
    let size = src.extent.size; var masked: CIImage? = nil, area = 0.0, boxes: [VNRectangleObservation] = []
    var e = [0.0, 0, 0, 0], n = 0
    if let o = fg.results?.first {
      n = o.allInstances.count
      // The subject nearest the middle that is big enough; the rest (another pack, a shelf) is left out.
      var best: (Double, IndexSet)? = nil
      for i in o.allInstances {
        guard let m = try? o.generateScaledMaskForImage(forInstances: IndexSet(integer: i), from: h) else { continue }
        CVPixelBufferLockBaseAddress(m, .readOnly); let w = CVPixelBufferGetWidth(m), hh = CVPixelBufferGetHeight(m), s = CVPixelBufferGetBytesPerRow(m) / 4, p = CVPixelBufferGetBaseAddress(m)!.assumingMemoryBound(to: Float.self)
        var a = 0.0, cx = 0.0, cy = 0.0; for y in stride(from: 0, to: hh, by: 3) { for x in stride(from: 0, to: w, by: 3) where p[y * s + x] > 0.5 { a += 1; cx += Double(x); cy += Double(y) } }
        CVPixelBufferUnlockBaseAddress(m, .readOnly); guard a > 0 else { continue }
        let off = hypot(cx / a / Double(w) - 0.5, cy / a / Double(hh) - 0.5), score = a * (1 - off); if best == nil || score > best!.0 { best = (score, IndexSet(integer: i)) }
      }
      if let k = best?.1, let m = try? o.generateScaledMaskForImage(forInstances: k, from: h) { e = edges(m); area = best!.0 * 9 / Double(size.width * size.height)
        if let c = try? o.generateMaskedImage(ofInstances: k, from: h, croppedToInstancesExtent: true) { save(CIImage(cvPixelBuffer: c), code + ".a.png") }
        let mask = CIImage(cvPixelBuffer: m), clear = CIImage.empty(), grey = CIImage(color: CIColor(red: 0.1, green: 0.5, blue: 0.2)).cropped(to: src.extent)
        let bl = CIFilter.blendWithMask(); bl.inputImage = src; bl.maskImage = mask; bl.backgroundImage = grey; masked = bl.outputImage
        if let pb = person.results?.first?.pixelBuffer { // the subject, minus the person
          var pm = CIImage(cvPixelBuffer: pb); pm = pm.transformed(by: CGAffineTransform(scaleX: size.width / pm.extent.width, y: size.height / pm.extent.height)).applyingFilter("CIMorphologyMaximum", parameters: ["inputRadius": 2])
          let inv = pm.applyingFilter("CIColorInvert"), both = mask.applyingFilter("CIMultiplyCompositing", parameters: ["inputBackgroundImage": inv])
          let av = CIFilter.areaAverage(); av.inputImage = pm; av.extent = src.extent; var px = [UInt8](repeating: 0, count: 4); ctx.render(av.outputImage!, toBitmap: &px, rowBytes: 4, bounds: CGRect(x: 0, y: 0, width: 1, height: 1), format: .RGBA8, colorSpace: nil)
          if px[0] > 5 { let q = CIFilter.blendWithMask(); q.inputImage = src; q.maskImage = both.cropped(to: src.extent); q.backgroundImage = clear; if let r = q.outputImage?.cropped(to: src.extent) { save(r, code + ".h.png") } }
        } }
    }
    for im in [src, masked].compactMap({ $0 }) { for t in [0.5, 0.2] { let box = VNDetectRectanglesRequest(); box.minimumSize = 0.2; box.minimumAspectRatio = 0.1; box.maximumAspectRatio = 1; box.minimumConfidence = Float(t); box.maximumObservations = 6; box.quadratureTolerance = 20
      try? VNImageRequestHandler(ciImage: im).perform([box]); boxes += box.results ?? [] } }
    func quad(_ r: VNRectangleObservation) -> Double { let p = [r.topLeft, r.topRight, r.bottomRight, r.bottomLeft]; return abs((0..<4).reduce(0.0) { $0 + Double(p[$1].x * p[($1 + 1) % 4].y - p[($1 + 1) % 4].x * p[$1].y) }) / 2 }
    // Best: the quad closest in size to the subject (or simply the largest); a small label inside the pack loses.
    let pick = boxes.filter { quad($0) > 0.08 }.max { x, y in func v(_ q: Double) -> Double { area > 0 ? min(q, area) / max(q, area) : q }; return v(quad(x)) < v(quad(y)) }
    var b = 0.0
    if let q = pick { b = Double(q.confidence); let s = src.extent.size, f = CIFilter.perspectiveCorrection()
      func pt(_ p: CGPoint) -> CGPoint { CGPoint(x: p.x * s.width + src.extent.minX, y: p.y * s.height + src.extent.minY) }
      f.inputImage = src; f.topLeft = pt(q.topLeft); f.topRight = pt(q.topRight); f.bottomLeft = pt(q.bottomLeft); f.bottomRight = pt(q.bottomRight); f.crop = true
      if let o = f.outputImage { save(o, code + ".b.png") } }
    print(([code, "\(hands.results?.count ?? 0)", "\(n)"] + e.map { String(format: "%.2f", $0) } + [String(format: "%.2f", b)]).joined(separator: "\t")); fflush(stdout)
  }
}
