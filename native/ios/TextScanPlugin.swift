// Read the text of a lab report (QK, 2026-12-02: "people can just upload their reports"). The person takes a photo,
// picks one from their photos, or picks a PDF; Apple's on-phone text reader (Vision) returns the lines in reading order.
// Nothing leaves the phone. JS: TextScan.scan() → { lines: [string], pages } | rejects "cancelled" / "no-text".
import Capacitor
import Vision
import PDFKit
import UIKit
import UniformTypeIdentifiers

@objc(TextScanPlugin)
public class TextScanPlugin: CAPPlugin, CAPBridgedPlugin, UIImagePickerControllerDelegate, UINavigationControllerDelegate, UIDocumentPickerDelegate {
    public let identifier = "TextScanPlugin"
    public let jsName = "TextScan"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise)]
    private var pending: CAPPluginCall?

    @objc func scan(_ call: CAPPluginCall) {
        pending = call
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { call.reject("no-view"); return }
            let sheet = UIAlertController(title: "Your lab report", message: "A clear photo of each page, or the PDF from the lab.", preferredStyle: .actionSheet)
            if UIImagePickerController.isSourceTypeAvailable(.camera) { sheet.addAction(UIAlertAction(title: "Take a photo", style: .default) { _ in self.pick(.camera) }) }
            sheet.addAction(UIAlertAction(title: "Choose from photos", style: .default) { _ in self.pick(.photoLibrary) })
            sheet.addAction(UIAlertAction(title: "Choose a PDF", style: .default) { _ in
                let doc = UIDocumentPickerViewController(forOpeningContentTypes: [.pdf, .image], asCopy: true)
                doc.delegate = self; vc.present(doc, animated: true)
            })
            sheet.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in self.finish(nil) })
            sheet.popoverPresentationController?.sourceView = vc.view
            vc.present(sheet, animated: true)
        }
    }

    private func pick(_ src: UIImagePickerController.SourceType) {
        let p = UIImagePickerController(); p.sourceType = src; p.delegate = self
        bridge?.viewController?.present(p, animated: true)
    }
    public func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
        picker.dismiss(animated: true)
        guard let img = info[.originalImage] as? UIImage, let cg = img.upright().cgImage else { finish(nil); return }
        read([cg])
    }
    public func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { picker.dismiss(animated: true); finish(nil) }
    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let url = urls.first else { finish(nil); return }
        if url.pathExtension.lowercased() == "pdf", let doc = PDFDocument(url: url) {
            // Each page drawn at about 2× so small table text is sharp enough to read. Up to 6 pages.
            var imgs: [CGImage] = []
            for i in 0..<min(doc.pageCount, 6) {
                guard let page = doc.page(at: i) else { continue }
                let box = page.bounds(for: .mediaBox), scale: CGFloat = 2.5
                let r = UIGraphicsImageRenderer(size: CGSize(width: box.width * scale, height: box.height * scale))
                let im = r.image { ctx in
                    UIColor.white.set(); ctx.fill(CGRect(origin: .zero, size: r.format.bounds.size))
                    ctx.cgContext.translateBy(x: 0, y: box.height * scale); ctx.cgContext.scaleBy(x: scale, y: -scale)
                    page.draw(with: .mediaBox, to: ctx.cgContext)
                }
                if let cg = im.cgImage { imgs.append(cg) }
            }
            read(imgs)
        } else if let data = try? Data(contentsOf: url), let img = UIImage(data: data), let cg = img.upright().cgImage {
            read([cg])
        } else { finish(nil) }
    }
    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finish(nil) }

    /// Vision text recognition, accurate mode, English (lab reports in Pakistan and the Gulf are printed in English).
    private func read(_ images: [CGImage]) {
        DispatchQueue.global(qos: .userInitiated).async {
            var lines: [String] = []
            for cg in images {
                let req = VNRecognizeTextRequest()
                req.recognitionLevel = .accurate; req.usesLanguageCorrection = false; req.recognitionLanguages = ["en-US"]
                try? VNImageRequestHandler(cgImage: cg, options: [:]).perform([req])
                let obs = (req.results ?? []).sorted { a, b in
                    // Reading order: top to bottom (Vision's y is from the bottom), then left to right on the same row.
                    abs(a.boundingBox.midY - b.boundingBox.midY) < 0.008 ? a.boundingBox.minX < b.boundingBox.minX : a.boundingBox.midY > b.boundingBox.midY
                }
                // Join pieces that sit on the same row, so "HbA1c   5.9   %   4.0 - 5.6" comes back as one line.
                var row: [VNRecognizedTextObservation] = []
                func flush() { if !row.isEmpty { lines.append(row.compactMap { $0.topCandidates(1).first?.string }.joined(separator: "  ")); row = [] } }
                for o in obs { if let last = row.last, abs(last.boundingBox.midY - o.boundingBox.midY) >= 0.008 { flush() }; row.append(o) }
                flush()
            }
            NSLog("[textscan] %d lines from %d page(s)", lines.count, images.count)
            DispatchQueue.main.async { lines.isEmpty ? self.pending?.reject("no-text") : self.pending?.resolve(["lines": lines, "pages": images.count]); self.pending = nil }
        }
    }
    private func finish(_ v: [String: Any]?) { if let v = v { pending?.resolve(v) } else { pending?.reject("cancelled") }; pending = nil }
}

private extension UIImage {
    func upright() -> UIImage {
        if imageOrientation == .up { return self }
        return UIGraphicsImageRenderer(size: size).image { _ in draw(in: CGRect(origin: .zero, size: size)) }
    }
}
