# Submit The Blind Zone

This release contains the eight-level offline campaign. It has a game menu, saved level progression, sound controls, and a built-in privacy page. The site’s research article, camera features, AR mode, and packing sandbox stay on the website.

| Setting | Release value |
|---|---|
| App name | The Blind Zone |
| Android application ID and Apple bundle ID | `com.heyvian.blindzone` |
| Store version and first build number | `1.0.0`, build `1` |
| Android | Android 10 and later, target API 36 |
| Apple | iPhone, iOS 17 and later |
| Suggested category | Games · Puzzle |
| Accounts, ads, purchases and analytics | None |

Confirm the display name and both identifiers are available in your developer accounts. Decide on price, regions, and target audience in the consoles. Keep the published identifiers stable and increase the build numbers for subsequent uploads.

## Android

The kit includes `BlindZone-1.0.0-play.aab`, signed with a new upload key for a first Play listing, and an installable debug APK for testing. Save the separately provided PKCS#12 upload key and its password securely for future updates. The public certificate is `BlindZone-android-upload-cert.pem`. Connect an Android phone with USB debugging enabled and run the command below to test the APK, or open it from the phone’s file manager.

```sh
adb install BlindZone-1.0.0-test.apk
```

For a Play record with an already registered upload key, sign `BlindZone-1.0.0-unsigned.aab` with that key. You can also choose your own key before first upload. Keep keys and passwords outside the repository. The commands prompt for the passwords.

```sh
keytool -genkeypair -v -keystore blindzone-upload.jks -alias blindzone-upload -keyalg RSA -keysize 2048 -validity 10000
jarsigner -keystore blindzone-upload.jks -signedjar BlindZone-1.0.0-play.aab BlindZone-1.0.0-unsigned.aab blindzone-upload
jarsigner -verify BlindZone-1.0.0-play.aab
```

1. In [Play Console](https://play.google.com/console), create the game, let Play App Signing manage the distribution key, and upload the signed `.aab` to an internal testing release. For an app already in Play Console, use its existing registered upload key. [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756)
2. Complete the store listing and App content forms. Based on this build, players have full access through ordinary level progression, the app has no advertising, and the app collects or shares no data. Play still requires the Data safety form and public privacy-policy URL. Review the actual app and answer the age and target-audience questions in the console. [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469)
3. If your personal developer account was created after November 13, 2023, plan for at least 12 continuously opted-in testers in a closed test for at least 14 days before applying for production access. [Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)
4. Use the included Play icon and feature graphic. For screenshots, start with the included game captures and confirm them against the installed app. [Play preview asset requirements](https://support.google.com/googleplay/android-developer/answer/9866151)

The release targets API 36, the current Google Play requirement for ordinary new Android apps and updates. [Target API requirements](https://support.google.com/googleplay/android-developer/answer/11926878)

To rebuild, install JDK 17 or 21 and Android Studio with Android SDK Platform 36. Set `ANDROID_HOME` or let Android Studio create the local SDK settings. From the repository root, run the commands below. Use `gradlew.bat` from Windows.

```sh
npm --prefix mobile ci
npm --prefix mobile run build
cd mobile/android
./gradlew :app:bundleRelease :app:assembleDebug
```

The bundle is under `app/build/outputs/bundle/release/`. The test APK is under `app/build/outputs/apk/debug/`.

## iPhone

The iPhone source kit includes the offline game assets and an Xcode project. The separate `.xcarchive.zip` contains the unsigned iPhone build verified with Xcode 26.6. To prepare a submission, build a signed archive from the source kit using your Apple Developer team. Apple requires Xcode 26 or later with the iOS 26 SDK or later for App Store uploads. The iOS 17 deployment target is the oldest runtime supported by this project. [Apple SDK requirements](https://developer.apple.com/support/upcoming-requirements/requirement-20260428a)

1. On a Mac with Xcode, unzip the kit and open `mobile/ios/BlindZone.xcodeproj`. If building from Git, prepare the shared assets first with `npm --prefix mobile ci` and `npm --prefix mobile run build` from the repository root.
2. Sign in to Xcode with the Apple Developer account that will own the app. Register the bundle ID under that team and create the matching iOS app record in [App Store Connect](https://appstoreconnect.apple.com/). In the BlindZone target’s **Signing & Capabilities**, select your team and leave automatic signing enabled.
3. Run it on an iPhone, then select **Any iOS Device** and choose **Product → Archive**. In Organizer choose **Distribute App → App Store Connect** to upload it under your team. You can also export the signed distribution package where Xcode offers it. Select the processed build in App Store Connect and send it to TestFlight first. [Apple upload steps](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds)
4. Fill the privacy, export compliance, age-rating, support and review fields. This build has no accounts or tracking, and its privacy manifest declares no collected data. It performs no app-level encryption requiring export-compliance documentation. Confirm your answers for the actual submitted build. [App privacy](https://developer.apple.com/app-store/app-privacy-details/) · [App review](https://developer.apple.com/app-store/review/guidelines/)
5. Add landscape captures in an accepted iPhone size. The kit includes draft `2868 × 1320` game captures. Confirm the submission set in App Store Connect and replace any capture that differs from the signed app. [Apple screenshot sizes](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)

## Listing text

- **Name** — The Blind Zone
- **Apple subtitle** — A driveway-sized blind spot
- **Play short description** — Set off ridiculous chain reactions to get an oblivious driver to look.

**Full description**

A driveway full of kids. One driver who thinks it’s empty.

In The Blind Zone, tap nearby kids to pass along a chain reaction. A paper plane can set off a block tower. A toy catapult can put mud on the windshield. A very unimpressed cat can end up on the hood. Follow the clues, backtrack when a branch fizzles, and get the driver’s attention before the car moves.

Start with a guided tutorial and work through eight vehicles, from a compact car to a lifted pickup. Find out how many kids the driver can’t see. The Blind Zone uses slapstick and toy-box chaos to make a point about the size of modern vehicles. Play offline and pick up where you left off.

**Apple keywords** — puzzle,chain reaction,blind spots,traffic,slapstick,vehicles

**Review notes**

The full campaign runs offline. Open **Play tutorial**, tap **Start tutorial**, then follow the four marked targets. Completing that level unlocks the CR-V, and subsequent levels unlock in order. Portrait is supported, and landscape gives the board more room. The result dialog lists the chain and provides a hint after a stalled attempt. The fictional loss animation uses inflatable stand-ins for the kids. There is no login or reviewer account.

## Public URLs and final checks

- Privacy policy — [The Blind Zone game privacy policy](https://heyvian.github.io/blindzone/mobile/privacy.html).
- Support — [The Blind Zone game support](https://heyvian.github.io/blindzone/mobile/support.html). Verify both public URLs after GitHub Pages deploys the new files. Add the developer contact details or support email you want the stores to display.
- Review the fictional vehicle slapstick and character dialogue when answering each rating questionnaire. A cast of children does not determine the intended audience on its own.
- On one iPhone and one Android phone, test the tutorial and one timed level in airplane mode. Rotate the screen, switch apps and return during the countdown, turn sound off and relaunch, and verify Continue campaign restores the unlocked level.
- Store screenshots in this kit are renders of the offline game at the requested pixel sizes in a browser harness. Check the installed app before submitting.
