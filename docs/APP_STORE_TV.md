# Apple TV App Store checklist

Scrappy Dog on tvOS is a **separate target** (`ScrappyDogTV`), bundle id `com.ChristianAppEmpire.scrappydog.tv`.

## Why native SpriteKit (not the HTML shell)

tvOS has **no public `WKWebView` / WebKit framework**. The phone/tablet HTML game cannot be wrapped the same way. The TV app is a native hangar + SpriteKit flight that reuses art from `scrappy-redesign/assets` (backgrounds, dogs, bones, buildings).

## Xcode setup

Install the tvOS simulator runtime if needed:

```sh
xcodebuild -downloadPlatform tvOS
```

Open `ScrappyDog.xcworkspace` → scheme **ScrappyDogTV** → Apple TV simulator or device → Run.

## Controls

- **Select** / **Play-Pause**: flap
- **Menu**: leave flight / return to hangar
- Hangar buttons: change route/dog, Fly Now, Practice

## Listing

1. App Store Connect → New App → Platforms: **tvOS**
2. Bundle ID: `com.ChristianAppEmpire.scrappydog.tv`
3. Capture 1920×1080 screenshots (hangar + in-flight)

No AdMob on TV (unsupported). No Remove Ads IAP on TV.
