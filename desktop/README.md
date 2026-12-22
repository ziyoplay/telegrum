# Telegrum

Unofficial Windows client that uses the Telegram API. A fork of [Telegram Web A](https://github.com/Ajaxy/telegram-tt)
at `ebbfd41` (GPL-3.0-or-later) in an Electron shell.

Changes to the web client: runtime API credentials, custom accent color, app icon picker, own name and icons,
docked desktop layout, creating and managing bots in windows (`My Bots`), settings in their own window,
switching photos with the mouse wheel, lighter default effects.

## Build (Node 24, npm 12)

```sh
npm install
BASE_URL=http://localhost:17843/ APP_NAME=Telegrum APP_TITLE=Telegrum TELEGRAM_API_ID=0 TELEGRAM_API_HASH=runtime npm run build:production
cd desktop && npm install && npm test && npm start
npm run package   # Windows installer in desktop/release; on Linux needs 32-bit Wine
```

The placeholder credentials are never used: the setup window saves the user's own to `%APPDATA%/telegrum/config.json`.
