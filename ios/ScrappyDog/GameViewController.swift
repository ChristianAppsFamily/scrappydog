import UIKit
import WebKit

final class GameViewController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    private var webView: WKWebView!
    private var gameIsActive = false
    private var adsController: AdsController!
    private let purchases = PurchaseController()
    private lazy var scriptProxy = WeakScriptMessageHandler(target: self)

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }

    deinit {
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "scrappy")
    }

    override func loadView() {
        let root = UIView(frame: .zero)
        root.backgroundColor = UIColor(red: 16.0 / 255, green: 29.0 / 255, blue: 45.0 / 255, alpha: 1)

        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.userContentController.add(scriptProxy, name: "scrappy")

        let bundleRoot = Bundle.main.resourceURL ?? Bundle.main.bundleURL
        let gameRoot = bundleRoot.appendingPathComponent("scrappy-redesign", isDirectory: true)
        configuration.setURLSchemeHandler(
            BundledGameSchemeHandler(root: gameRoot),
            forURLScheme: BundledGameSchemeHandler.scheme
        )

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = root.backgroundColor
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        webView.allowsLinkPreview = false
        webView.translatesAutoresizingMaskIntoConstraints = false
        self.webView = webView

        adsController = AdsController(host: self)
        root.addSubview(webView)
        adsController.attach(
            to: root,
            above: root.safeAreaLayoutGuide.bottomAnchor,
            webView: webView
        )
        view = root
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        purchases.onEntitlementsChanged = { [weak self] removed, _ in
            self?.applyAdsRemoved(removed)
        }
        purchases.start()
        if !purchases.adsRemoved {
            adsController.startIfNeeded()
        }
        loadGame()
    }

    func setGameActive(_ active: Bool) {
        gameIsActive = active
        if isViewLoaded {
            sendGameActivity()
        }
    }

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage
    ) {
        guard message.name == "scrappy",
              let body = message.body as? [String: Any],
              let type = body["type"] as? String
        else { return }

        switch type {
        case "ready":
            pushHostState()
        case "phase":
            let value = body["value"] as? String
            adsController.setHomeVisible(value != "flight")
        case "flightEnded":
            let practice = body["practice"] as? Bool ?? false
            adsController.showInterstitialAfterFlight(practice: practice)
        case "purchaseRemoveAds":
            Task { await handlePurchaseRemoveAds() }
        case "purchasePro":
            Task { await handlePurchasePro() }
        case "restorePurchases":
            Task { await handleRestore() }
        default:
            break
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
        let platform = UIDevice.current.userInterfaceIdiom == .pad ? "ipad" : "ios"
        webView.evaluateJavaScript(
            "window.scrappySetPlatform && window.scrappySetPlatform('\(platform)');",
            completionHandler: nil
        )
        sendGameActivity()
        pushHostState()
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

    private func applyAdsRemoved(_ removed: Bool) {
        adsController.setAdsRemoved(removed)
        if !removed {
            adsController.startIfNeeded()
        }
        pushHostState()
    }

    private func handlePurchaseRemoveAds() async {
        let ok = await purchases.purchaseRemoveAds()
        pushHostState(status: ok ? "purchased" : (purchases.lastErrorMessage ?? "cancelled"))
    }

    private func handlePurchasePro() async {
        let ok = await purchases.purchasePro()
        pushHostState(status: ok ? "purchased" : (purchases.lastErrorMessage ?? "cancelled"))
    }

    private func handleRestore() async {
        let ok = await purchases.restore()
        pushHostState(status: ok ? "restored" : (purchases.lastErrorMessage ?? "none"))
    }

    private func pushHostState(status: String? = nil) {
        let price = purchases.removeAdsDisplayPrice
            .replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "'", with: "\\'")
        let proPrice = purchases.proDisplayPrice
            .replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "'", with: "\\'")
        let statusJS = status.map {
            "'\($0.replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(of: "'", with: "\\'"))'"
        } ?? "null"
        let script = """
        window.__scrappyHost = {
          adsRemoved: \(purchases.adsRemoved ? "true" : "false"),
          isPro: \(purchases.isPro ? "true" : "false"),
          removeAdsPrice: '\(price)',
          proPrice: '\(proPrice)',
          status: \(statusJS)
        };
        window.dispatchEvent(new CustomEvent('scrappy:host', { detail: window.__scrappyHost }));
        """
        webView.evaluateJavaScript(script, completionHandler: nil)
    }
}

private final class WeakScriptMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?

    init(target: WKScriptMessageHandler) {
        self.target = target
    }

    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage
    ) {
        target?.userContentController(userContentController, didReceive: message)
    }
}
