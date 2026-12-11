# Play Store — Scrappy Dog Android

Package: `com.christianappempire.scrappydog`

## In-app products

Create these one-time (non-consumable) products in Play Console:

| Product id | Price | Effect |
| --- | --- | --- |
| `com.christianappempire.scrappydog.removeads` | $4.99 | Removes banner + interstitial ads |
| `com.christianappempire.scrappydog.pro` | $9.99 | Removes ads **and** unlocks all cities and dogs |

Pro ownership implies ads removed in the app.

## Free vs Pro content

- Free: Scrappy Dog + New York (endless run)
- Pro: Los Angeles, London, Hawaii, Tokyo, Alphabet City + all other dogs

## Build / upload

```sh
cd android
./gradlew :app:bundleRelease
```

Upload the AAB from `android/app/build/outputs/bundle/release/`. Create the IAP products before testing purchases on a licensed tester account.
