// Read the text of a lab report (QK, 2026-12-02: "people can just upload their reports"). The person takes a photo,
// picks photos (one per page), or picks a PDF. Nothing leaves the phone.
//  - PDF: every page, up to 60 (QK's 25-page report stopped at page 6 before 2026-12-09). Each page's own text layer
//    (PDFKit) is used first: it is exact and fast. Only pages with no text layer (scans) go through Apple's text reader
//    (Vision). Pages are handled one at a time to keep memory low, with a "progress" event per page.
//  - Photos: Apple's text reader.
// Rows are rebuilt left to right, so "HbA1c   5.9   %   4.0 - 5.6" comes back as one line.
// JS: TextScan.scan() → { lines: [string], pages, pageCount, truncated, textPages, ocrPages } | rejects "cancelled" / "no-text".
//     TextScan.addListener('progress', { page, of }) while a PDF is read.
import Capacitor
import Vision
import PDFKit
import PhotosUI
import UIKit
import UniformTypeIdentifiers

@objc(TextScanPlugin)
public class TextScanPlugin: CAPPlugin, CAPBridgedPlugin, UIImagePickerControllerDelegate, UINavigationControllerDelegate, UIDocumentPickerDelegate, PHPickerViewControllerDelegate {
    public let identifier = "TextScanPlugin"
    public let jsName = "TextScan"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise)]
    private var pending: CAPPluginCall?
    /// The most pages read from one report. Longer reports: the first 60 are read and the app says so.
    static let maxPages = 60

    @objc func scan(_ call: CAPPluginCall) {
        pending = call
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { call.reject("no-view"); return }
            let sheet = UIAlertController(title: call.getString("title") ?? "Your lab report", message: call.getString("message") ?? "The PDF from the lab, or a clear photo of each page.", preferredStyle: .actionSheet)
            sheet.addAction(UIAlertAction(title: "Choose a PDF", style: .default) { _ in
                let doc = UIDocumentPickerViewController(forOpeningContentTypes: [.pdf, .image], asCopy: true)
                doc.delegate = self; vc.present(doc, animated: true)
            })
            sheet.addAction(UIAlertAction(title: "Choose photos of the pages", style: .default) { _ in self.pickPhotos() })
            if UIImagePickerController.isSourceTypeAvailable(.camera) { sheet.addAction(UIAlertAction(title: "Take a photo", style: .default) { _ in self.pickCamera() }) }
            sheet.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in self.finish(nil) })
            sheet.popoverPresentationController?.sourceView = vc.view
            vc.present(sheet, animated: true)
        }
    }

    // MARK: Pickers
    private func pickCamera() {
        let p = UIImagePickerController(); p.sourceType = .camera; p.delegate = self
        bridge?.viewController?.present(p, animated: true)
    }
    private func pickPhotos() {
        var cfg = PHPickerConfiguration(); cfg.filter = .images; cfg.selectionLimit = TextScanPlugin.maxPages
        if #available(iOS 15.0, *) { cfg.selection = .ordered }
        let p = PHPickerViewController(configuration: cfg); p.delegate = self
        bridge?.viewController?.present(p, animated: true)
    }
    public func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        if results.isEmpty { finish(nil); return }
        var imgs = [CGImage?](repeating: nil, count: results.count)
        let group = DispatchGroup(), lock = NSLock()
        for (i, r) in results.enumerated() where r.itemProvider.canLoadObject(ofClass: UIImage.self) {
            group.enter()
            r.itemProvider.loadObject(ofClass: UIImage.self) { obj, _ in
                if let im = obj as? UIImage, let cg = im.upright().cgImage { lock.lock(); imgs[i] = cg; lock.unlock() }
                group.leave()
            }
        }
        group.notify(queue: .global(qos: .userInitiated)) { self.readImages(imgs.compactMap { $0 }) }
    }
    public func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
        picker.dismiss(animated: true)
        guard let img = info[.originalImage] as? UIImage, let cg = img.upright().cgImage else { finish(nil); return }
        DispatchQueue.global(qos: .userInitiated).async { self.readImages([cg]) }
    }
    public func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { picker.dismiss(animated: true); finish(nil) }
    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let url = urls.first else { finish(nil); return }
        DispatchQueue.global(qos: .userInitiated).async {
            if url.pathExtension.lowercased() == "pdf", let doc = PDFDocument(url: url) { self.readPDF(doc) }
            else if let data = try? Data(contentsOf: url), let img = UIImage(data: data), let cg = img.upright().cgImage { self.readImages([cg]) }
            else { self.finish(nil) }
        }
    }
    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finish(nil) }

    // MARK: Reading
    /// Every page of the PDF (up to maxPages): its own text first; the text reader only for pages without text.
    private func readPDF(_ doc: PDFDocument) {
        let total = doc.pageCount, n = min(total, TextScanPlugin.maxPages)
        var lines: [String] = [], textPages = 0, ocrPages = 0
        for i in 0..<n {
            progress(i + 1, n)
            autoreleasepool {
                guard let page = doc.page(at: i) else { return }
                let own = textLines(page)
                if own.joined().filter({ !$0.isWhitespace }).count >= 30 { lines += own; textPages += 1 }
                else if let cg = render(page) { lines += ocrLines(cg); ocrPages += 1 }
            }
        }
        NSLog("[textscan] PDF: %d lines from %d of %d page(s) (%d text, %d read from the image)", lines.count, n, total, textPages, ocrPages)
        done(lines, ["pages": n, "pageCount": total, "truncated": total > n, "textPages": textPages, "ocrPages": ocrPages])
    }
    private func readImages(_ images: [CGImage]) {
        var lines: [String] = []
        for (i, cg) in images.prefix(TextScanPlugin.maxPages).enumerated() {
            progress(i + 1, min(images.count, TextScanPlugin.maxPages))
            autoreleasepool { lines += ocrLines(cg) }
        }
        NSLog("[textscan] %d lines from %d photo(s)", lines.count, images.count)
        let n = min(images.count, TextScanPlugin.maxPages)
        done(lines, ["pages": n, "pageCount": images.count, "truncated": images.count > n, "textPages": 0, "ocrPages": n])
    }

    /// The page's text layer as rows: pieces at the same height are joined left to right (table cells come apart otherwise).
    private func textLines(_ page: PDFPage) -> [String] {
        let box = page.bounds(for: .cropBox)
        guard let all = page.selection(for: box) else { return page.string?.components(separatedBy: .newlines) ?? [] }
        let pieces = all.selectionsByLine().compactMap { s -> (CGRect, String)? in
            guard let t = s.string?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty else { return nil }
            return (s.bounds(for: page), t)
        }
        if pieces.isEmpty { return page.string?.components(separatedBy: .newlines) ?? [] }
        // PDF y runs upwards: top of the page first, then left to right on the same row.
        let sorted = pieces.sorted { a, b in
            let tol = max(2, min(a.0.height, b.0.height) * 0.5)
            return abs(a.0.midY - b.0.midY) < tol ? a.0.minX < b.0.minX : a.0.midY > b.0.midY
        }
        var out: [String] = [], row: [(CGRect, String)] = []
        func flush() { if !row.isEmpty { out.append(row.sorted { $0.0.minX < $1.0.minX }.map { $0.1 }.joined(separator: "  ")); row = [] } }
        for p in sorted {
            if let first = row.first, abs(first.0.midY - p.0.midY) >= max(2, min(first.0.height, p.0.height) * 0.5) { flush() }
            row.append(p)
        }
        flush()
        return out
    }
    /// A scanned page drawn at about 2.5× (small table text needs it), at most 3,000 px on the long side.
    private func render(_ page: PDFPage) -> CGImage? {
        let box = page.bounds(for: .mediaBox)
        let scale = min(2.5, 3000 / max(box.width, box.height, 1))
        let fmt = UIGraphicsImageRendererFormat(); fmt.scale = 1
        let r = UIGraphicsImageRenderer(size: CGSize(width: box.width * scale, height: box.height * scale), format: fmt)
        let im = r.image { ctx in
            UIColor.white.set(); ctx.fill(CGRect(origin: .zero, size: r.format.bounds.size))
            ctx.cgContext.translateBy(x: 0, y: box.height * scale); ctx.cgContext.scaleBy(x: scale, y: -scale)
            page.draw(with: .mediaBox, to: ctx.cgContext)
        }
        return im.cgImage
    }
    /// Vision text recognition, accurate mode, English (lab reports in Pakistan and the Gulf are printed in English).
    private func ocrLines(_ cg: CGImage) -> [String] {
        let req = VNRecognizeTextRequest()
        req.recognitionLevel = .accurate; req.usesLanguageCorrection = false; req.recognitionLanguages = ["en-US"]
        try? VNImageRequestHandler(cgImage: cg, options: [:]).perform([req])
        let obs = (req.results ?? []).sorted { a, b in
            // Reading order: top to bottom (Vision's y is from the bottom), then left to right on the same row.
            abs(a.boundingBox.midY - b.boundingBox.midY) < 0.008 ? a.boundingBox.minX < b.boundingBox.minX : a.boundingBox.midY > b.boundingBox.midY
        }
        var lines: [String] = [], row: [VNRecognizedTextObservation] = []
        func flush() { if !row.isEmpty { lines.append(row.compactMap { $0.topCandidates(1).first?.string }.joined(separator: "  ")); row = [] } }
        for o in obs { if let last = row.last, abs(last.boundingBox.midY - o.boundingBox.midY) >= 0.008 { flush() }; row.append(o) }
        flush()
        return lines
    }

    // MARK: Results
    private func progress(_ page: Int, _ of: Int) {
        DispatchQueue.main.async { self.notifyListeners("progress", data: ["page": page, "of": of]) }
    }
    private func done(_ lines: [String], _ info: [String: Any]) {
        var v = info; v["lines"] = lines
        DispatchQueue.main.async { lines.isEmpty ? self.pending?.reject("no-text") : self.pending?.resolve(v); self.pending = nil }
    }
    private func finish(_ v: [String: Any]?) {
        DispatchQueue.main.async { if let v = v { self.pending?.resolve(v) } else { self.pending?.reject("cancelled") }; self.pending = nil }
    }
}

private extension UIImage {
    func upright() -> UIImage {
        if imageOrientation == .up { return self }
        return UIGraphicsImageRenderer(size: size).image { _ in draw(in: CGRect(origin: .zero, size: size)) }
    }
}
