// Straightens the front of a box, or cuts out a pack, from corners found by eye (tools/skin-handcuts.json).
// Build: swiftc -O tools/skin-handcut.swift -o <scratch>/handcut   Run: handcut tools/skin-handcuts.json <in-folder of <barcode>.jpg> <out-folder> [barcode ...]
// q = four corners (top left, top right, bottom right, bottom left) in pixels of the original photo: perspective straightened.
// m = the outline of the pack, point by point: everything outside is removed. ev = light, the same for the whole picture. turn = quarter turns clockwise.
// from = a or b: start from that cut-out made by tools/skin-cutout.swift (<barcode>.a.png) in the same folder. Points up to 1 are shares of the width and height.
// Nothing is painted, filled in or enlarged. What a hand hides is left out of the crop (part: true).
import Foundation
import CoreImage
import ImageIO
import UniformTypeIdentifiers
struct R: Decodable { var from: String?; var q: [[Double]]?; var m: [[Double]]?; var ev: Double?; var turn: Int?; var part: Bool? }
let a = CommandLine.arguments, all = try! JSONDecoder().decode([String: R].self, from: Data(contentsOf: URL(fileURLWithPath: a[1])))
let ctx = CIContext(), rgb = CGColorSpace(name: CGColorSpace.sRGB)!
for (code, r) in all where a.count < 5 || a.dropFirst(4).contains(code) {
  guard var im = CIImage(contentsOf: URL(fileURLWithPath: "\(a[2])/\(code)" + (r.from.map { ".\($0).png" } ?? ".jpg")), options: [.applyOrientationProperty: true]) else { print(code, "no photo"); continue }
  let H = im.extent.height; let W0 = im.extent.width
  func px(_ p: [Double]) -> CGPoint { max(p[0], p[1]) <= 1 ? CGPoint(x: p[0] * W0, y: p[1] * H) : CGPoint(x: p[0], y: p[1]) }
  func v(_ p: [Double]) -> CIVector { CIVector(x: px(p).x, y: H - px(p).y) }
  if let q = r.q { im = im.applyingFilter("CIPerspectiveCorrection", parameters: ["inputTopLeft": v(q[0]), "inputTopRight": v(q[1]), "inputBottomRight": v(q[2]), "inputBottomLeft": v(q[3])]) }
  if let m = r.m?.map({ [px($0).x, px($0).y] }) { let W = Int(im.extent.width), h = Int(H), c = CGContext(data: nil, width: W, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0)!
    c.setFillColor(gray: 1, alpha: 1); c.addLines(between: m.map { CGPoint(x: $0[0], y: Double(h) - $0[1]) }); c.closePath(); c.fillPath()
    let mask = CIImage(cgImage: c.makeImage()!).applyingGaussianBlur(sigma: 1.2).cropped(to: im.extent), xs = m.map { $0[0] }, ys = m.map { H - $0[1] }
    im = im.applyingFilter("CIBlendWithMask", parameters: ["inputMaskImage": mask, "inputBackgroundImage": CIImage.empty()]).cropped(to: CGRect(x: xs.min()!, y: ys.min()!, width: xs.max()! - xs.min()!, height: ys.max()! - ys.min()!)) }
  if let e = r.ev { im = im.applyingFilter("CIExposureAdjust", parameters: ["inputEV": e]) }
  for _ in 0..<(r.turn ?? 0) { im = im.oriented(.right) }
  let cg = ctx.createCGImage(im, from: im.extent.integral, format: .RGBA8, colorSpace: rgb)!
  let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: "\(a[3])/\(code).png") as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(d, cg, nil); CGImageDestinationFinalize(d); print(code, cg.width, cg.height)
}
