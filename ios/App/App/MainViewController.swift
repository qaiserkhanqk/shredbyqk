// Copy to ios/App/App/MainViewController.swift after `npx cap add ios`, add it to the App target, and set the
// Bridge View Controller's Custom Class to MainViewController in Main.storyboard. NOT YET COMPILED.
import Capacitor
import WebKit

/// Stands in front of Capacitor's own page handler and passes everything on. When iOS ends the page, Capacitor loads it again
/// and says nothing: this notes the time (js/cut-off.js reads it) and tells the pulse camera to stop (27 Dec 2026).
final class PageWatch: NSObject, WKNavigationDelegate {
    static let gone = Notification.Name("ShredPageGone")
    private static let key = "shredPageEnds"
    private let next: NSObject & WKNavigationDelegate
    init(_ next: NSObject & WKNavigationDelegate) { self.next = next }

    static func takeEnds() -> [Double] {
        let d = UserDefaults.standard, ends = d.array(forKey: key) as? [Double] ?? []
        d.removeObject(forKey: key); return ends
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        let d = UserDefaults.standard, ends = d.array(forKey: Self.key) as? [Double] ?? []
        d.set(Array((ends + [(Date().timeIntervalSince1970 * 1000).rounded()]).suffix(10)), forKey: Self.key)
        NotificationCenter.default.post(name: Self.gone, object: nil)
        next.webViewWebContentProcessDidTerminate?(webView)
    }
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        NotificationCenter.default.post(name: Self.gone, object: nil)
        next.webView?(webView, didStartProvisionalNavigation: navigation)
    }
    override func responds(to s: Selector!) -> Bool { super.responds(to: s) || next.responds(to: s) }
    override func forwardingTarget(for s: Selector!) -> Any? { next.responds(to: s) ? next : super.forwardingTarget(for: s) }
}

class MainViewController: CAPBridgeViewController {
    private var pageWatch: PageWatch?  // the web view does not keep its delegate, so it is kept here
    override open func capacitorDidLoad() {
        if let web = bridge?.webView, let own = web.navigationDelegate as? (NSObject & WKNavigationDelegate) {
            let w = PageWatch(own); pageWatch = w; web.navigationDelegate = w
        }
        bridge?.registerPluginInstance(PulseCameraPlugin())
        bridge?.registerPluginInstance(StepsPlugin())
        bridge?.registerPluginInstance(HealthPlugin())
        bridge?.registerPluginInstance(SpeechPlugin())
        bridge?.registerPluginInstance(BarcodePlugin())
        bridge?.registerPluginInstance(TextScanPlugin())
        bridge?.registerPluginInstance(Body3DPlugin())
        bridge?.registerPluginInstance(RestActivityPlugin())
        bridge?.registerPluginInstance(ARBodyLivePlugin())
        bridge?.registerPluginInstance(TwoPhonePlugin())
        bridge?.registerPluginInstance(FastCameraPlugin())
        bridge?.registerPluginInstance(FoodDepthPlugin())
        bridge?.registerPluginInstance(RunLocationPlugin())
        bridge?.registerPluginInstance(CalmHapticsPlugin())
    }
}
