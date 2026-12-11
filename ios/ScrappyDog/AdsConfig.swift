import Foundation

/// AdMob unit IDs for Scrappy Dog.
///
/// Debug builds always use Google's test units. Release builds use the live
/// Scrappy Dog iOS units. Android IDs are recorded for a future Android shell.
enum AdsConfig {
    static let iosAppID = "ca-app-pub-3002325591150738~2592844809"

    // Android (not built in this project):
    // app: ca-app-pub-3002325591150738~8639378408
    // banner: ca-app-pub-3002325591150738/1116111607
    // interstitial: ca-app-pub-3002325591150738/3159280566

    private static let testBannerUnitID = "ca-app-pub-3940256099942544/2934735716"
    private static let testInterstitialUnitID = "ca-app-pub-3940256099942544/4411468910"

    private static let productionBannerUnitID = "ca-app-pub-3002325591150738/4069578000"
    private static let productionInterstitialUnitID = "ca-app-pub-3002325591150738/7300163568"

    static var bannerUnitID: String {
        #if DEBUG
        testBannerUnitID
        #else
        productionBannerUnitID
        #endif
    }

    static var interstitialUnitID: String {
        #if DEBUG
        testInterstitialUnitID
        #else
        productionInterstitialUnitID
        #endif
    }

    /// Minimum gap between interstitial presentations.
    static let interstitialCooldown: TimeInterval = 45
}
