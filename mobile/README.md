# Telegrum for Android and iPhone

The web client from this repository in a [Capacitor](https://capacitorjs.com/docs) shell. `bridge/` is the glue between them:
API keys, saving files, notifications, back button and the colors of the system bars. The web app sees it as `window.telegrumMobile`.

Put your keys in the git-ignored `../desktop/credentials.json` first, see `../desktop/README.md`.

## Android (Android 10 and newer, Node 24+, JDK 21, Android SDK 37)

```sh
# in the root: npm install, then the web build command from desktop/README.md with BASE_URL=http://localhost/
cd mobile && npm install && npm test && npm run sync
cd android && ./gradlew assembleRelease   # app/build/outputs/apk/release
```

The build is signed when `android/keystore.properties` (`storeFile`, `password`, `alias`) is there. Android installs an update only
over an app with the same signature, so keep the key.

Check a debug build on a phone or an emulator: `node smoke.mjs <file.apk> <folder for screenshots>`. GitHub does it for
branches named `mobile-*` (`mobile-android.yml`).

## iPhone (iOS 17 and newer)

`.github/workflows/mobile-ios.yml` builds an unsigned `.ipa` on GitHub's Mac for branches named `mobile-*`, without API keys.
Add them to the file, then install it with Sideloadly:

```sh
node addCredentials.mjs Telegrum-<version>-unsigned.ipa   # needs `zip`
```

## Updates

Installed apps (0.6.8 and newer) download a new web build from the release `mobile` of `ziyoplay/telegrum-releases` and open it after
a restart (`bridge/updates.mjs`). A version that does not show the app is not kept: the next start opens the previous one.

`mobile-ios.yml` makes the update (artifact `update`) and waits until it is in that release: upload the `.pack` first, then `mobile.json`.

The release must not become the latest one, the Windows app looks there. The update has no API keys, the app keeps its own.
Raise `shell` in `package.json` when the web build needs a new native part: apps then ask for a new `.ipa` or `.apk`.

## Limits

- There is no push server. Android keeps a connection in the background and shows it as a silent notification;
  iOS stops the app soon after it is closed, so an iPhone gets notifications only while the app is open.
- An iPhone downloads a video fully before it plays, because the web view of iOS has no service worker.
- Own AI provider and app icon picker are only in the desktop app. One account per app.
