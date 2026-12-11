# Scrappy Dog 2.0 (build 4)

## Run in Xcode

1. Unzip this folder and open `ScrappyDog.xcworkspace` on your Mac.
2. Select the **ScrappyDog** scheme and an iPhone simulator.
3. Press **Command-R** to build and run. The game assets are bundled. The workspace has no package dependencies.

## Run on your iPhone

Connect the unlocked iPhone to the Mac and trust the Mac when prompted. In the **ScrappyDog** target’s **Signing & Capabilities**, choose **Christian App Empire LLC** and keep automatic signing enabled. Select your iPhone as the destination and press **Command-R**. Follow any Developer Mode prompt on the iPhone.

The workspace targets iOS 16 and later and uses `com.ChristianAppEmpire.scrappydog`. Expo compiled and signed build 4 with Xcode 26.4. The packaged workspace still needs a local run on your Mac or iPhone.

[Apple’s guide to running apps on simulators and devices](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices)

## TestFlight through Expo EAS

The source is linked to the existing Expo project and the TestFlight profile targets the same App Store Connect listing.

```sh
npx --yes eas-cli@28.2.0 login
npx --yes eas-cli@28.2.0 build --platform ios --profile testflight
npx --yes eas-cli@28.2.0 submit --platform ios --profile testflight --id <eas-build-id>
```

EAS uses the project’s managed signing and submission credentials and increments the remote build number. [Expo project](https://expo.dev/accounts/christappsfamily/projects/scrappy-dog)
