// Barcode scanning with the iPhone's camera (QK, 2026-11-30: "scan the barcode cannot take a picture, you can only type
// the numbers"). The web page's BarcodeDetector doesn't exist on iPhone, so the store app opens this native scanner:
// a full-screen camera that reads EAN-13 / EAN-8 / UPC-E / Code 128 by itself, plus a "Photo" button that reads a barcode
// from a picture (taken now or from the library) with Apple's Vision. All on the phone; nothing is uploaded.
// JS: Barcode.scan() → { code } | rejects "cancelled" / "camera-denied". Barcode.available() → { ok }.
import Capacitor
import AVFoundation
import Vision
import UIKit

@objc(BarcodePlugin)
public class BarcodePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BarcodePlugin"
    public let jsName = "Barcode"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise),
    ]

    @objc func available(_ call: CAPPluginCall) { call.resolve(["ok": true]) }

    @objc func scan(_ call: CAPPluginCall) {
        let go = {
            DispatchQueue.main.async {
                let vc = ScannerViewController()
                vc.done = { code in
                    vc.dismiss(animated: true)
                    if let c = code { call.resolve(["code": c]) } else { call.reject("cancelled") }
                }
                vc.modalPresentationStyle = .fullScreen
                self.bridge?.viewController?.present(vc, animated: true)
            }
        }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: go()
        case .notDetermined: AVCaptureDevice.requestAccess(for: .video) { ok in ok ? go() : call.reject("camera-denied") }
        default: call.reject("camera-denied")
        }
    }
}

/// Reads a barcode from a still image (Vision). nil when none is found.
func readBarcode(in image: UIImage, _ done: @escaping (String?) -> Void) {
    guard let cg = image.cgImage else { done(nil); return }
    let req = VNDetectBarcodesRequest { req, _ in
        let code = (req.results as? [VNBarcodeObservation])?.compactMap { $0.payloadStringValue }.first
        DispatchQueue.main.async { done(code) }
    }
    req.symbologies = [.ean13, .ean8, .upce, .code128]
    DispatchQueue.global(qos: .userInitiated).async {
        try? VNImageRequestHandler(cgImage: cg, orientation: .up).perform([req])
    }
}

final class ScannerViewController: UIViewController, AVCaptureMetadataOutputObjectsDelegate, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
    var done: ((String?) -> Void)?
    private let session = AVCaptureSession()
    private var finished = false
    private let hint = UILabel()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        if let dev = AVCaptureDevice.default(for: .video), let input = try? AVCaptureDeviceInput(device: dev), session.canAddInput(input) {
            session.addInput(input)
            let out = AVCaptureMetadataOutput()
            if session.canAddOutput(out) {
                session.addOutput(out)
                out.setMetadataObjectsDelegate(self, queue: .main)
                out.metadataObjectTypes = [.ean13, .ean8, .upce, .code128].filter { out.availableMetadataObjectTypes.contains($0) }
            }
            let layer = AVCaptureVideoPreviewLayer(session: session)
            layer.videoGravity = .resizeAspectFill
            layer.frame = view.bounds
            view.layer.addSublayer(layer)
        }
        // A frame to aim at, a hint, and two buttons: Photo and Cancel.
        let frame = UIView(); frame.layer.borderColor = UIColor.white.cgColor; frame.layer.borderWidth = 3; frame.layer.cornerRadius = 14
        frame.translatesAutoresizingMaskIntoConstraints = false; view.addSubview(frame)
        hint.text = "Point at the barcode. It reads by itself."; hint.textColor = .white; hint.textAlignment = .center
        hint.font = .systemFont(ofSize: 17, weight: .semibold); hint.numberOfLines = 0; hint.translatesAutoresizingMaskIntoConstraints = false; view.addSubview(hint)
        let photo = button("Photo", #selector(pickPhoto)), cancel = button("Cancel", #selector(close))
        let row = UIStackView(arrangedSubviews: [photo, cancel]); row.axis = .horizontal; row.spacing = 14; row.distribution = .fillEqually
        row.translatesAutoresizingMaskIntoConstraints = false; view.addSubview(row)
        NSLayoutConstraint.activate([
            frame.centerXAnchor.constraint(equalTo: view.centerXAnchor), frame.centerYAnchor.constraint(equalTo: view.centerYAnchor, constant: -40),
            frame.widthAnchor.constraint(equalTo: view.widthAnchor, multiplier: 0.8), frame.heightAnchor.constraint(equalToConstant: 170),
            hint.topAnchor.constraint(equalTo: frame.bottomAnchor, constant: 22), hint.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 24),
            hint.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -24),
            row.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 24), row.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -24),
            row.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -20), row.heightAnchor.constraint(equalToConstant: 54),
        ])
    }
    private func button(_ title: String, _ action: Selector) -> UIButton {
        let b = UIButton(type: .system); b.setTitle(title, for: .normal); b.titleLabel?.font = .systemFont(ofSize: 18, weight: .semibold)
        b.setTitleColor(.white, for: .normal); b.backgroundColor = UIColor(white: 1, alpha: 0.18); b.layer.cornerRadius = 27
        b.addTarget(self, action: action, for: .touchUpInside); return b
    }
    override func viewWillAppear(_ animated: Bool) { super.viewWillAppear(animated); DispatchQueue.global(qos: .userInitiated).async { self.session.startRunning() } }
    override func viewWillDisappear(_ animated: Bool) { super.viewWillDisappear(animated); session.stopRunning() }

    func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput objects: [AVMetadataObject], from connection: AVCaptureConnection) {
        guard !finished, let code = (objects.first as? AVMetadataMachineReadableCodeObject)?.stringValue else { return }
        finish(code)
    }
    private func finish(_ code: String?) {
        guard !finished else { return }
        finished = true
        if code != nil { UINotificationFeedbackGenerator().notificationOccurred(.success) }
        session.stopRunning()
        done?(code)
    }
    @objc private func close() { finish(nil) }

    // Photo: take one now (camera) or choose from the library, then read the barcode in it.
    @objc private func pickPhoto() {
        let sheet = UIAlertController(title: nil, message: nil, preferredStyle: .actionSheet)
        if UIImagePickerController.isSourceTypeAvailable(.camera) { sheet.addAction(UIAlertAction(title: "Take a photo", style: .default) { _ in self.present(.camera) }) }
        sheet.addAction(UIAlertAction(title: "Choose from photos", style: .default) { _ in self.present(.photoLibrary) })
        sheet.addAction(UIAlertAction(title: "Cancel", style: .cancel))
        present(sheet, animated: true)
    }
    private func present(_ src: UIImagePickerController.SourceType) {
        let p = UIImagePickerController(); p.sourceType = src; p.delegate = self; present(p, animated: true)
    }
    func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
        picker.dismiss(animated: true)
        guard let img = info[.originalImage] as? UIImage else { return }
        hint.text = "Reading the barcode…"
        readBarcode(in: img.normalized()) { code in
            if let c = code { self.finish(c) } else { self.hint.text = "No barcode found in that photo. Try again closer, with the bars sharp." }
        }
    }
    func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { picker.dismiss(animated: true) }
}

private extension UIImage {
    /// The photo upright, so Vision reads it the right way round.
    func normalized() -> UIImage {
        if imageOrientation == .up { return self }
        return UIGraphicsImageRenderer(size: size).image { _ in draw(in: CGRect(origin: .zero, size: size)) }
    }
}
