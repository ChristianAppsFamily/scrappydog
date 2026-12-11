# Scrappy Dog 2.0 (build 4)

Native shells around the shared HTML5 game in `scrappy-redesign/`. Open the Xcode workspace for iPhone/iPad/tvOS. Use the `android/` project for Google Play. No Metro or Node packager.

## Platforms

| Platform | Project | Notes |
| --- | --- | --- |
| iPhone + iPad | `ScrappyDog.xcworkspace` → **ScrappyDog** | Universal, landscape, AdMob + Remove Ads |
| Apple TV | Same workspace → **ScrappyDogTV** | Native SpriteKit (no WKWebView on tvOS), remote controls, **no AdMob** |
| Android | `android/` | WebView shell, AdMob + Play Billing Remove Ads |

## Run on iPhone / iPad (Xcode)

1. Open `ScrappyDog.xcworkspace`.
2. Select the **ScrappyDog** scheme and an iPhone or iPad.
3. Signing is Automatic with team **Christian App Empire LLC** (`Z96AAJY9NG`).
4. Press **Command-R**.

Bundle id: `com.ChristianAppEmpire.scrappydog`. iPad App Store screenshot checklist: [docs/APP_STORE_IPAD.md](docs/APP_STORE_IPAD.md).

## Run on Apple TV

1. Install the **tvOS** platform in Xcode (Settings → Platforms / Components), or run `xcodebuild -downloadPlatform tvOS`.
2. Open `ScrappyDog.xcworkspace`.
3. Select the **ScrappyDogTV** scheme and an Apple TV simulator or device.
4. Press **Command-R**.
5. Controls: **Select** / Play-Pause = flap or confirm, **Menu** = pause / back.

tvOS has no public WebKit, so TV is a native SpriteKit flight that reuses the shared art. No AdMob. Details: [docs/APP_STORE_TV.md](docs/APP_STORE_TV.md).

## Run on Android

```sh
cd android
./gradlew :app:assembleDebug
```

Install the debug APK from `android/app/build/outputs/apk/debug/`. Or open `android/` in Android Studio and Run.

Package: `com.christianappempire.scrappydog`.  
Play product: `com.christianappempire.scrappydog.removeads` (create in Play Console).

Game assets are copied from `scrappy-redesign/` into the APK on each build.

## Ads and IAP (phone / tablet)

- Free content: **Scrappy Dog** + **New York** (endless). Other dogs/cities need **Pro**.
- **Remove Ads** `$4.99` — ads only (`…scrappydog.removeads`).
- **Pro** `$9.99` — unlocks all dogs/cities **and** removes ads (`…scrappydog.pro`).
- Settings → Flight difficulty: Easy (no NY ramp) / Normal / Hard.
- Local StoreKit: `ios/ScrappyDog.storekit`. Practice flights skip interstitials. Banner hides during flight.
- tvOS is ad-free; hangar gates content behind the same Pro product.

## TestFlight through Expo EAS (optional, iOS only)

```sh
npx --yes eas-cli@28.2.0 login
npx --yes eas-cli@28.2.0 build --platform ios --profile testflight
npx --yes eas-cli@28.2.0 submit --platform ios --profile testflight --id <eas-build-id>
```

[Expo project](https://expo.dev/accounts/christappsfamily/projects/scrappy-dog)
