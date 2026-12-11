# iPad App Store checklist (free listing)

Scrappy Dog is already a universal iPhone + iPad binary (`TARGETED_DEVICE_FAMILY = 1,2`, landscape only, `UIRequiresFullScreen`).

Apple ID: `853865473`  
Bundle ID: `com.ChristianAppEmpire.scrappydog`

## Screenshots

In App Store Connect → Scrappy Dog → iOS App → prepare a version → **iPad** screenshots:

1. Capture landscape screenshots on iPad (13" preferred for the largest slot; also supply 12.9"/11" sizes App Store Connect requests).
2. Recommended frames: hangar/home, in-flight HUD, route cleared results, Settings with Remove Ads.
3. Do not crop to portrait; the app is landscape-only.

## Verification before upload

- [ ] Hangar layout looks correct on iPad (wide landscape).
- [ ] Banner sits under the home UI; flight is full screen (no banner).
- [ ] Interstitial after a real flight; Practice skips it.
- [ ] Remove Ads / Restore Purchases work (Sandbox or StoreKit config).
- [ ] Stage Manager / Split View cannot shrink the game (`UIRequiresFullScreen` stays true).
