// iOS 27 refuses to launch apps without the UIScene life cycle ("UIScene life cycle is required for apps").
// Capacitor 7's template is AppDelegate-only, so this adds a scene that loads Main.storyboard (MainViewController).
import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        // The window and MainViewController come from UISceneStoryboardFile = Main in Info.plist.
        guard scene is UIWindowScene else { return }
        if let url = connectionOptions.urlContexts.first?.url { _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: [:]) }
    }

    // Links that open the app (for later sign-in links), handed to Capacitor as before.
    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        guard let url = URLContexts.first?.url else { return }
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: [:])
    }
}
