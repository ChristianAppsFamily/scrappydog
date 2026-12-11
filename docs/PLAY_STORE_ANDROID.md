# Android / Play Console checklist

Package: `com.christianappempire.scrappydog`  
AdMob app: `ca-app-pub-3002325591150738~8639378408`

## In-app product

Create a non-consumable (or one-time) product:

- Product id: `com.christianappempire.scrappydog.removeads`
- Title: Remove Ads

## Build

```sh
cd android
./gradlew :app:assembleDebug    # test units
./gradlew :app:bundleRelease    # Play upload (needs signing config)
```

`preBuild` copies `../scrappy-redesign` into `app/src/main/assets/scrappy-redesign` (gitignored).

## Store listing notes

- Landscape phone + tablet screenshots.
- Privacy policy must mention ads and purchases.
- Debug builds use Google test ad units; release uses the live Android banner/interstitial IDs.
