package com.christianappempire.scrappydog

object AdsConfig {
    const val APP_ID = "ca-app-pub-3002325591150738~8639378408"

    private const val TEST_BANNER = "ca-app-pub-3940256099942544/6300978111"
    private const val TEST_INTERSTITIAL = "ca-app-pub-3940256099942544/1033173712"

    private const val PROD_BANNER = "ca-app-pub-3002325591150738/1116111607"
    private const val PROD_INTERSTITIAL = "ca-app-pub-3002325591150738/3159280566"

    const val INTERSTITIAL_COOLDOWN_MS = 45_000L

    val bannerUnitId: String
        get() = if (BuildConfig.USE_TEST_ADS) TEST_BANNER else PROD_BANNER

    val interstitialUnitId: String
        get() = if (BuildConfig.USE_TEST_ADS) TEST_INTERSTITIAL else PROD_INTERSTITIAL
}
