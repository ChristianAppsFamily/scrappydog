import UIKit
import WebKit

final class GameViewController: UIViewController, WKNavigationDelegate {
    private var webView: WKWebView!
    private var gameIsActive = false

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }

    override func loadView() {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []

        let bundleRoot = Bundle.main.resourceURL ?? Bundle.main.bundleURL
        let gameRoot = bundleRoot.appendingPathComponent("scrappy-redesign", isDirectory: true)
        configuration.setURLSchemeHandler(
            BundledGameSchemeHandler(root: gameRoot),
            forURLScheme: BundledGameSchemeHandler.scheme
        )

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 16.0 / 255, green: 29.0 / 255, blue: 45.0 / 255, alpha: 1)
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        webView.allowsLinkPreview = false
        self.webView = webView
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        loadGame()
    }

    func setGameActive(_ active: Bool) {
        gameIsActive = active
        if isViewLoaded {
            sendGameActivity()
        }
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        let isGamePage = navigationAction.targetFrame?.isMainFrame == true
            && BundledGameSchemeHandler.owns(navigationAction.request.url)
        decisionHandler(isGamePage ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        sendGameActivity()
    }

    func webView(
        _ webView: WKWebView,
        didFailProvisionalNavigation navigation: WKNavigation!,
        withError error: Error
    ) {
        let urlError = error as NSError
        if urlError.domain == NSURLErrorDomain && urlError.code == NSURLErrorCancelled { return }
        guard presentedViewController == nil else { return }

        let alert = UIAlertController(
            title: "Scrappy Dog",
            message: "The game couldn’t load.",
            preferredStyle: .alert
        )
        alert.addAction(UIAlertAction(title: "Try Again", style: .default) { [weak self] _ in
            self?.loadGame()
        })
        present(alert, animated: true)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loadGame()
    }

    private func loadGame() {
        webView.load(URLRequest(url: BundledGameSchemeHandler.entryURL))
    }

    private func sendGameActivity() {
        let event = gameIsActive ? "scrappy:resume" : "scrappy:pause"
        webView.evaluateJavaScript("window.dispatchEvent(new Event('\(event)'));", completionHandler: nil)
    }
}
