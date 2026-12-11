# Scrappy Dog 2.0 (build 4)

Native iOS shell with the bundled HTML5 game. Open the workspace in Xcode and run — no Metro or Node packager.

## Run in Xcode

1. Open `ScrappyDog.xcworkspace` on your Mac (not the `.xcodeproj` alone).
2. Select the **ScrappyDog** scheme.
3. Choose an iPhone simulator or a connected iPhone.
4. Press **Command-R**. The game assets are already inside the app.

## Run on your iPhone

1. Unlock the iPhone, connect it to the Mac, and trust the Mac when prompted.
2. Enable Developer Mode on the phone if iOS asks.
3. Signing is Automatic with team **Christian App Empire LLC** (`Z96AAJY9NG`).
4. Select your iPhone as the destination and press **Command-R**.

The app targets iOS 16+, landscape only, bundle id `com.ChristianAppEmpire.scrappydog`.

[Apple’s guide to running apps on simulators and devices](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices)

## Ads and Remove Ads

- Free build shows a bottom AdMob banner on the home screen and an interstitial after a real flight ends.
- Settings includes **Remove Ads** (non-consumable `com.ChristianAppEmpire.scrappydog.removeads`) and **Restore Purchases**.
- Debug runs use Google test ad units. Release uses the live Scrappy Dog iOS units.
- Local StoreKit testing uses `ios/ScrappyDog.storekit` attached to the scheme. Create the same product in App Store Connect (Apple ID `853865473`) before Sandbox or TestFlight purchases.

## TestFlight through Expo EAS (optional)

The folder still has Expo project metadata for cloud builds. Local device testing does not need it.

```sh
npx --yes eas-cli@28.2.0 login
npx --yes eas-cli@28.2.0 build --platform ios --profile testflight
npx --yes eas-cli@28.2.0 submit --platform ios --profile testflight --id <eas-build-id>
```

[Expo project](https://expo.dev/accounts/christappsfamily/projects/scrappy-dog)
