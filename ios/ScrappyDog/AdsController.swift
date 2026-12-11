import AppTrackingTransparency
import Foundation
import GoogleMobileAds
import UIKit

@MainActor
final class AdsController: NSObject {
    private weak var host: UIViewController?
    private let bannerContainer = UIView()
    private var bannerView: BannerView?
    private var interstitial: InterstitialAd?
    private var isSDKReady = false
    private var didStartSDK = false
    private var adsEnabled = true
    private var homeVisible = true
    private var lastInterstitialAt: Date?
    private var bannerHeightConstraint: NSLayoutConstraint?
    private var webViewAboveBannerConstraint: NSLayoutConstraint?
    private var webViewFullBottomConstraint: NSLayoutConstraint?

    let bannerHostView: UIView

    init(host: UIViewController) {
        self.host = host
        self.bannerHostView = bannerContainer
        super.init()
        bannerContainer.translatesAutoresizingMaskIntoConstraints = false
        bannerContainer.backgroundColor = UIColor(red: 16.0 / 255, green: 29.0 / 255, blue: 45.0 / 255, alpha: 1)
        bannerContainer.isHidden = true
    }

    func attach(to root: UIView, above bottomAnchor: NSLayoutYAxisAnchor, webView: UIView) {
        root.addSubview(bannerContainer)
        bannerHeightConstraint = bannerContainer.heightAnchor.constraint(equalToConstant: 0)
        webViewAboveBannerConstraint = webView.bottomAnchor.constraint(equalTo: bannerContainer.topAnchor)
        webViewFullBottomConstraint = webView.bottomAnchor.constraint(equalTo: root.bottomAnchor)
        webViewAboveBannerConstraint?.priority = .defaultHigh
        webViewFullBottomConstraint?.priority = .defaultLow

        NSLayoutConstraint.activate([
            bannerContainer.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            bannerContainer.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            bannerContainer.bottomAnchor.constraint(equalTo: bottomAnchor),
            bannerHeightConstraint!,
            webView.topAnchor.constraint(equalTo: root.topAnchor),
            webView.leadingAnchor.constraint(equalTo: root.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: root.trailingAnchor),
            webViewAboveBannerConstraint!,
            webViewFullBottomConstraint!,
        ])
    }

    func setAdsRemoved(_ removed: Bool) {
        adsEnabled = !removed
        if removed {
            bannerView?.removeFromSuperview()
            bannerView = nil
            interstitial = nil
            applyBannerVisibility()
        } else if isSDKReady {
            ensureBanner()
            loadInterstitialIfNeeded()
            applyBannerVisibility()
        }
    }

    func setHomeVisible(_ visible: Bool) {
        homeVisible = visible
        applyBannerVisibility()
    }

    func startIfNeeded() {
        guard adsEnabled else { return }
        Task { await prepareAds() }
    }

    func showInterstitialAfterFlight(practice: Bool) {
        guard adsEnabled, !practice else { return }
        if let last = lastInterstitialAt,
           Date().timeIntervalSince(last) < AdsConfig.interstitialCooldown {
            return
        }
        guard let interstitial, let host else {
            loadInterstitialIfNeeded()
            return
        }
        interstitial.present(from: host)
        self.interstitial = nil
        lastInterstitialAt = Date()
        loadInterstitialIfNeeded()
    }

    private func prepareAds() async {
        await requestTrackingIfNeeded()
        await startSDKIfNeeded()
        guard adsEnabled else { return }
        ensureBanner()
        loadInterstitialIfNeeded()
        applyBannerVisibility()
    }

    private func requestTrackingIfNeeded() async {
        try? await Task.sleep(for: .milliseconds(400))
        let status = ATTrackingManager.trackingAuthorizationStatus
        if status == .notDetermined {
            _ = await ATTrackingManager.requestTrackingAuthorization()
        }
    }

    private func startSDKIfNeeded() async {
        guard !didStartSDK else { return }
        didStartSDK = true
        await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
            MobileAds.shared.start { _ in
                Task { @MainActor in
                    self.isSDKReady = true
                    continuation.resume()
                }
            }
        }
    }

    private func ensureBanner() {
        guard adsEnabled, bannerView == nil else { return }
        let width = bannerContainer.bounds.width > 1
            ? bannerContainer.bounds.width
            : UIScreen.main.bounds.width
        let adSize = currentOrientationAnchoredAdaptiveBanner(width: width)
        let banner = BannerView(adSize: adSize)
        banner.adUnitID = AdsConfig.bannerUnitID
        banner.rootViewController = host
        banner.delegate = self
        banner.translatesAutoresizingMaskIntoConstraints = false
        bannerContainer.addSubview(banner)
        NSLayoutConstraint.activate([
            banner.centerXAnchor.constraint(equalTo: bannerContainer.centerXAnchor),
            banner.topAnchor.constraint(equalTo: bannerContainer.topAnchor),
            banner.bottomAnchor.constraint(equalTo: bannerContainer.bottomAnchor),
        ])
        bannerView = banner
        bannerHeightConstraint?.constant = adSize.size.height
        banner.load(Request())
    }

    private func loadInterstitialIfNeeded() {
        guard adsEnabled, interstitial == nil else { return }
        Task {
            do {
                let ad = try await InterstitialAd.load(
                    with: AdsConfig.interstitialUnitID,
                    request: Request()
                )
                ad.fullScreenContentDelegate = self
                self.interstitial = ad
            } catch {
                // Next flight end will try again.
            }
        }
    }

    private func applyBannerVisibility() {
        let show = adsEnabled && homeVisible && isSDKReady && bannerView != nil
        bannerContainer.isHidden = !show
        if !show {
            bannerHeightConstraint?.constant = 0
            webViewAboveBannerConstraint?.priority = .defaultLow
            webViewFullBottomConstraint?.priority = .required
        } else if let bannerView {
            bannerHeightConstraint?.constant = bannerView.adSize.size.height
            webViewAboveBannerConstraint?.priority = .required
            webViewFullBottomConstraint?.priority = .defaultLow
        }
        host?.view.layoutIfNeeded()
    }
}

extension AdsController: BannerViewDelegate {
    func bannerViewDidReceiveAd(_ bannerView: BannerView) {
        bannerHeightConstraint?.constant = bannerView.adSize.size.height
        applyBannerVisibility()
    }

    func bannerView(_ bannerView: BannerView, didFailToReceiveAdWithError error: Error) {
        bannerHeightConstraint?.constant = 0
        bannerContainer.isHidden = true
    }
}

extension AdsController: FullScreenContentDelegate {
    func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) {
        interstitial = nil
        loadInterstitialIfNeeded()
    }

    func ad(
        _ ad: FullScreenPresentingAd,
        didFailToPresentFullScreenContentWithError error: Error
    ) {
        interstitial = nil
        loadInterstitialIfNeeded()
    }
}
