import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var game: GameViewController?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let controller = GameViewController()
        let window = UIWindow(windowScene: scene)
        window.rootViewController = controller
        window.makeKeyAndVisible()
        game = controller
        self.window = window
    }

    func sceneWillResignActive(_ scene: UIScene) {
        game?.setActive(false)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        game?.setActive(true)
    }
}

final class GameViewController: UIViewController, WKNavigationDelegate {
    private static let entry = URL(string: "blindzone://game/index.html")!
    private var webView: WKWebView!
    private var active = true

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.setURLSchemeHandler(GameAssets(), forURLScheme: "blindzone")
        let web = WKWebView(frame: .zero, configuration: config)
        let paper = UIColor(red: 220 / 255, green: 235 / 255, blue: 211 / 255, alpha: 1)
        web.isOpaque = false
        web.backgroundColor = paper
        web.scrollView.backgroundColor = paper
        web.scrollView.bounces = false
        // The game uses CSS safe areas while the web view fills the window.
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.navigationDelegate = self
        view = web
        webView = web
        web.load(URLRequest(url: Self.entry))
    }

    func setActive(_ active: Bool) {
        self.active = active
        guard isViewLoaded else { return }
        webView.evaluateJavaScript("window.blindZoneSetActive?.(\(active))", completionHandler: nil)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        setActive(active)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.load(URLRequest(url: Self.entry))
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url == Self.entry ? .allow : .cancel)
    }
}

// A stable, app-local origin lets the WebKit data store keep game progress
// across launches. The handler serves files from the signed bundle only.
private final class GameAssets: NSObject, WKURLSchemeHandler {
    private let types = [
        "html": "text/html", "css": "text/css", "js": "application/javascript",
        "webp": "image/webp", "png": "image/png", "svg": "image/svg+xml",
        "woff2": "font/woff2", "ttf": "font/ttf", "txt": "text/plain"
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.scheme == "blindzone", url.host == "game",
              url.port == nil, task.request.httpMethod == "GET",
              let resources = Bundle.main.resourceURL else {
            task.didFailWithError(URLError(.unsupportedURL))
            return
        }
        let path = url.pathComponents.dropFirst()
        guard !path.isEmpty, path.allSatisfy({ $0 != "." && $0 != ".." && !$0.contains("/") && !$0.contains("\\") }),
              let type = types[url.pathExtension.lowercased()] else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let file = path.reduce(resources.appendingPathComponent("www", isDirectory: true)) {
            $0.appendingPathComponent($1)
        }
        do {
            let data = try Data(contentsOf: file, options: .mappedIfSafe)
            let encoding = type.hasPrefix("text/") || type == "application/javascript" ? "utf-8" : nil
            task.didReceive(URLResponse(url: url, mimeType: type, expectedContentLength: data.count,
                                        textEncodingName: encoding))
            task.didReceive(data)
            task.didFinish()
        } catch {
            task.didFailWithError(error)
        }
    }

    // Reads are synchronous and never leave callbacks queued after this call.
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
