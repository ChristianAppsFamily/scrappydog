package com.christianappempire.scrappydog

import android.annotation.SuppressLint
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.isVisible
import androidx.webkit.WebViewAssetLoader
import com.christianappempire.scrappydog.databinding.ActivityMainBinding
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var purchases: PurchaseController
    private var bannerView: AdView? = null
    private var interstitial: InterstitialAd? = null
    private var homeVisible = true
    private var adsEnabled = true
    private var lastInterstitialAt = 0L
    private var pendingPurchaseStatus: String? = null

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler(
                "/scrappy/",
                WebViewAssetLoader.AssetsPathHandler(this)
            )
            .build()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        purchases = PurchaseController(this) { removed, _ ->
            runOnUiThread {
                adsEnabled = !removed
                if (removed) {
                    hideBanner()
                    interstitial = null
                } else {
                    ensureBanner()
                    loadInterstitialIfNeeded()
                }
                applyBannerVisibility()
                pushHostState(pendingPurchaseStatus)
                pendingPurchaseStatus = null
            }
        }
        purchases.start()
        adsEnabled = !purchases.adsRemoved

        val webView = binding.gameWebView
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.mediaPlaybackRequiresUserGesture = false
        webView.settings.allowFileAccess = false
        webView.addJavascriptInterface(ScrappyBridge(), "ScrappyAndroid")
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest,
            ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

            override fun onPageFinished(view: WebView?, url: String?) {
                view?.evaluateJavascript(
                    "window.scrappySetPlatform && window.scrappySetPlatform('android');",
                    null
                )
                pushHostState()
            }
        }

        // Assets live under assets/scrappy-redesign → /scrappy/scrappy-redesign/...
        webView.loadUrl("https://appassets.androidplatform.net/scrappy/scrappy-redesign/index.html")

        if (adsEnabled) {
            ensureBanner()
            loadInterstitialIfNeeded()
        }

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    binding.gameWebView.evaluateJavascript(
                        "(function(){ return window.scrappyBack ? window.scrappyBack() : false; })();"
                    ) { result ->
                        if (result != "true") {
                            isEnabled = false
                            onBackPressedDispatcher.onBackPressed()
                            isEnabled = true
                        }
                    }
                }
            }
        )
    }

    override fun onResume() {
        super.onResume()
        binding.gameWebView.evaluateJavascript(
            "window.dispatchEvent(new Event('scrappy:resume'));",
            null
        )
        bannerView?.resume()
    }

    override fun onPause() {
        binding.gameWebView.evaluateJavascript(
            "window.dispatchEvent(new Event('scrappy:pause'));",
            null
        )
        bannerView?.pause()
        super.onPause()
    }

    override fun onDestroy() {
        bannerView?.destroy()
        binding.gameWebView.destroy()
        super.onDestroy()
    }

    private inner class ScrappyBridge {
        @JavascriptInterface
        fun postMessage(raw: String) {
            val body = runCatching { JSONObject(raw) }.getOrNull() ?: return
            val type = body.optString("type")
            runOnUiThread {
                when (type) {
                    "ready" -> pushHostState()
                    "phase" -> {
                        homeVisible = body.optString("value") != "flight"
                        applyBannerVisibility()
                    }
                    "flightEnded" -> {
                        val practice = body.optBoolean("practice", false)
                        showInterstitialAfterFlight(practice)
                    }
                    "purchaseRemoveAds" -> {
                        pendingPurchaseStatus = "purchased"
                        purchases.purchaseRemoveAds(this@MainActivity)
                    }
                    "purchasePro" -> {
                        pendingPurchaseStatus = "purchased"
                        purchases.purchasePro(this@MainActivity)
                    }
                    "restorePurchases" -> {
                        pendingPurchaseStatus = "restored"
                        purchases.restore()
                    }
                }
            }
        }
    }

    private fun ensureBanner() {
        if (!adsEnabled || bannerView != null) return
        val adView = AdView(this)
        adView.setAdSize(AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(this, adWidthDp()))
        adView.adUnitId = AdsConfig.bannerUnitId
        binding.adContainer.removeAllViews()
        binding.adContainer.addView(
            adView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT
            )
        )
        bannerView = adView
        adView.loadAd(AdRequest.Builder().build())
        applyBannerVisibility()
    }

    private fun hideBanner() {
        bannerView?.destroy()
        bannerView = null
        binding.adContainer.removeAllViews()
        binding.adContainer.isVisible = false
    }

    private fun applyBannerVisibility() {
        val show = adsEnabled && homeVisible && bannerView != null
        binding.adContainer.visibility = if (show) View.VISIBLE else View.GONE
    }

    private fun loadInterstitialIfNeeded() {
        if (!adsEnabled || interstitial != null) return
        InterstitialAd.load(
            this,
            AdsConfig.interstitialUnitId,
            AdRequest.Builder().build(),
            object : InterstitialAdLoadCallback() {
                override fun onAdLoaded(ad: InterstitialAd) {
                    interstitial = ad
                    ad.fullScreenContentCallback = object : FullScreenContentCallback() {
                        override fun onAdDismissedFullScreenContent() {
                            interstitial = null
                            loadInterstitialIfNeeded()
                        }

                        override fun onAdFailedToShowFullScreenContent(error: AdError) {
                            interstitial = null
                            loadInterstitialIfNeeded()
                        }
                    }
                }

                override fun onAdFailedToLoad(error: LoadAdError) {
                    interstitial = null
                }
            }
        )
    }

    private fun showInterstitialAfterFlight(practice: Boolean) {
        if (!adsEnabled || practice) return
        val now = System.currentTimeMillis()
        if (now - lastInterstitialAt < AdsConfig.INTERSTITIAL_COOLDOWN_MS) return
        val ad = interstitial ?: run {
            loadInterstitialIfNeeded()
            return
        }
        lastInterstitialAt = now
        interstitial = null
        ad.show(this)
        loadInterstitialIfNeeded()
    }

    private fun pushHostState(status: String? = null) {
        val effectiveStatus = status
            ?: purchases.lastErrorMessage?.takeIf { it == "cancelled" || it == "none" || it.contains(" ") }
        val price = purchases.displayPrice
            .replace("\\", "\\\\")
            .replace("'", "\\'")
        val proPrice = purchases.proDisplayPrice
            .replace("\\", "\\\\")
            .replace("'", "\\'")
        val statusJs = effectiveStatus?.let {
            "'${it.replace("\\", "\\\\").replace("'", "\\'")}'"
        } ?: "null"
        val script = """
            window.__scrappyHost = {
              adsRemoved: ${purchases.adsRemoved},
              isPro: ${purchases.isPro},
              removeAdsPrice: '$price',
              proPrice: '$proPrice',
              status: $statusJs
            };
            window.dispatchEvent(new CustomEvent('scrappy:host', { detail: window.__scrappyHost }));
        """.trimIndent()
        binding.gameWebView.evaluateJavascript(script, null)
        purchases.lastErrorMessage = null
    }

    private fun adWidthDp(): Int {
        val metrics = resources.displayMetrics
        return (metrics.widthPixels / metrics.density).toInt().coerceAtLeast(320)
    }
}
