// Regenerates every app icon from one drawing. Usage: node desktop/makeIcons.cjs (needs Playwright and ImageMagick)
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PUBLIC = path.join(__dirname, '../public');
const COLORS = {
  violet: ['#8b5cf6', '#5b21b6'],
  emerald: ['#34d399', '#047857'],
  sunset: ['#fb923c', '#db2777'],
  midnight: ['#475569', '#0f172a'],
};
const svg = ([from, to], { radius = 26, scale = 1, badge = '' } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="120" height="120" rx="${radius}" fill="url(#g)"/><g transform="translate(60 60) scale(${scale}) translate(-60 -60)"><path fill="#fff" d="M36 26h48a14 14 0 0 1 14 14v32a14 14 0 0 1-14 14H60L42 100V86h-6a14 14 0 0 1-14-14V40a14 14 0 0 1 14-14z"/><path fill="${to}" d="M42 41h36v10H65v25H55V51H42z"/></g>${badge}</svg>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const png = async (file, size, source) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${source}`);
    await page.screenshot({ path: path.join(PUBLIC, file), omitBackground: true });
  };
  fs.mkdirSync(path.join(PUBLIC, 'app-icons'), { recursive: true });
  for (const [name, colors] of Object.entries(COLORS)) await png(`app-icons/${name}.png`, 256, svg(colors));
  const main = COLORS.violet;
  for (const dev of ['', '-dev']) {
    await png(`apple-touch-icon${dev}.png`, 180, svg(main, { radius: 0 }));
    for (const size of [192, 512]) {
      await png(`icon${dev}-${size}x${size}.png`, size, svg(main));
      await png(`icon-square${dev}-${size}x${size}.png`, size, svg(main, { radius: 0 }));
    }
    await png(`icon-maskable${dev}-512x512.png`, 512, svg(main, { radius: 0, scale: 0.75 }));
  }
  await browser.close();
  fs.writeFileSync(path.join(PUBLIC, 'icon-maskable-dev.svg'), svg(main, { radius: 0, scale: 0.75 }));
  fs.writeFileSync(path.join(PUBLIC, 'favicon.svg'), svg(main));
  fs.writeFileSync(path.join(PUBLIC, 'favicon-unread.svg'), svg(main, {
    badge: '<circle cx="98" cy="22" r="20" fill="#f72a0f"/>',
  }));
  for (const file of ['telegram-logo.svg', 'telegram-logo-filled.svg']) {
    fs.writeFileSync(path.join(__dirname, '../src/assets', file), svg(main));
  }
  const source = path.join(PUBLIC, 'app-icons/violet.png');
  execFileSync('convert', [source, '-define', 'icon:auto-resize=48,32,16', path.join(PUBLIC, 'favicon.ico')]);
  execFileSync('convert', [source, '-define', 'icon:auto-resize=256,64,48,32,16', path.join(__dirname, 'icon.ico')]);
})();
