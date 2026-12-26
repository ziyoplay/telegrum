# Telegrum

Unofficial Windows client that uses the Telegram API. A fork of [Telegram Web A](https://github.com/Ajaxy/telegram-tt)
at `ebbfd41` (GPL-3.0-or-later) in an Electron shell.

Changes to the web client: runtime API credentials, custom accent color, app icon picker, own name and icons,
docked desktop layout, creating and managing bots in windows (`My Bots`), settings in their own window,
switching photos with the mouse wheel, lighter default effects, four app designs (`src/util/designs.ts`,
`src/styles/_designs.scss`), profile in a window or at the side, media tiles sized with Ctrl + wheel, one download folder
with the path shown on each file, a click on a downloaded file opens it, updates from GitHub releases, local folder tags, sending without Premium-only formatting instead of a dialog,
higher priority for the window in use (`priority.cjs`), a local list of freezes (`freezes.cjs`, `%APPDATA%/telegrum/freezes.log`),
AI tools (`ai.cjs`, `src/util/telegrumAi`), headings and lists on the selection toolbar, message preview,
checklists kept as message text (`src/util/telegrumChecklist`), Russian and Uzbek texts (`src/assets/localization/telegrum.*.strings`).

## Build (Node 24, npm 12)

```sh
npm install
BASE_URL=http://localhost:17843/ APP_NAME=Telegrum APP_TITLE=Telegrum TELEGRAM_API_ID=0 TELEGRAM_API_HASH=runtime npm run build:production
cd desktop && npm install && npm test && npm start
npm run package   # Windows installer in desktop/release; on Linux needs 32-bit Wine
```

The placeholder credentials are never used: the setup window saves the user's own to `%APPDATA%/telegrum/config.json`.
To build an installer that skips the setup window, put your keys in the git-ignored `desktop/credentials.json`:
`{"apiId": 123, "apiHash": "…"}`. Anyone with that installer can read them. Keys saved by the user win over them.

## Releases

The app looks for new versions in the public repository named in `app-update.yml` and in `build.publish` of `package.json`.
To publish one: raise `version` in `package.json`, add what changed to `src/util/releaseNotes.ts`
(the app shows it once after the update), build, then create a release there with the tag `v<version>` and
attach `Telegrum-Setup-<version>.exe` and `latest.yml` from `desktop/release`. Take both from the same build.
The app checks at startup, hourly, on reconnect and on request in Settings. It downloads the update in the background
and installs it on restart or exit.
