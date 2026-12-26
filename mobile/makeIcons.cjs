// Regenerates the app icons and launch images. Usage: node mobile/makeIcons.cjs (needs Playwright)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const RES = path.join(__dirname, 'android/app/src/main/res');
const IOS = path.join(__dirname, 'ios/App/App/Assets.xcassets');
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const BUBBLE = 'M36 26h48a14 14 0 0 1 14 14v32a14 14 0 0 1-14 14H60L42 100V86h-6a14 14 0 0 1-14-14V40a14 14 0 0 1 14-14z';
const LETTER = 'M42 41h36v10H65v25H55V51H42z';
const svg = ({ background, scale = 1, round = false }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8b5cf6"/><stop offset="1" stop-color="#5b21b6"/></linearGradient></defs>${background ? `<rect width="120" height="120" rx="${round ? 60 : 0}" fill="url(#g)"/>` : ''}<g transform="translate(60 60) scale(${scale}) translate(-60 -61)"><path fill="#fff" d="${BUBBLE}"/><path fill="#5b21b6" d="${LETTER}"/></g></svg>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const png = async (file, size, source, omitBackground = true) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${source}`);
    await page.screenshot({ path: file, omitBackground });
  };
  for (const [name, density] of Object.entries(DENSITIES)) {
    const folder = path.join(RES, `mipmap-${name}`);
    await png(path.join(folder, 'ic_launcher.png'), 48 * density, svg({ background: true, scale: 0.85 }));
    await png(path.join(folder, 'ic_launcher_round.png'), 48 * density, svg({ background: true, scale: 0.75, round: true }));
    await png(path.join(folder, 'ic_launcher_foreground.png'), 108 * density, svg({ scale: 0.6 }));
  }
  // The App Store rejects icons with transparency
  await png(path.join(IOS, 'AppIcon.appiconset/AppIcon-512@2x.png'), 1024, svg({ background: true, scale: 0.85 }), false);
  for (const suffix of ['', '-1', '-2']) {
    await png(path.join(IOS, `Splash.imageset/splash-2732x2732${suffix}.png`), 2732, `<style>body{background:#6d3fd4}</style>${svg({ scale: 0.12 })}`, false);
  }
  await browser.close();
  fs.writeFileSync(path.join(RES, 'drawable/ic_notification.xml'), `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp" android:viewportWidth="120" android:viewportHeight="120">
    <path android:fillColor="#fff" android:fillType="evenOdd" android:pathData="${BUBBLE}${LETTER}" />
</vector>
`);
})();
