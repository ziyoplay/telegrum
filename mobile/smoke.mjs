// Checks a debug build on a connected Android phone or emulator. Usage: node smoke.mjs <file.apk> <folder for screenshots>
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';

const [apk, folder] = process.argv.slice(2);
const APP = 'uz.telegrum.mobile';
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 2 ** 26 });
const screenshot = (name) => writeFileSync(
  join(folder, `${name}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 2 ** 26 }),
);

async function connect() {
  const pid = adb('shell', 'pidof', APP).trim();
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
  const pages = await (await fetch('http://127.0.0.1:9333/json')).json();
  const { webSocketDebuggerUrl } = pages.find(({ type, url }) => type === 'page' && url.startsWith('https://localhost'));
  const socket = new WebSocket(webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  const waiting = new Map();
  let lastId = 0;
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    waiting.get(id)?.(error ? { exceptionDetails: error } : result);
    waiting.delete(id);
  };
  // Otherwise the script waits for an answer that never comes and ends without a log
  socket.onclose = () => {
    waiting.forEach((resolve) => resolve({ exceptionDetails: 'The page is gone' }));
    waiting.clear();
  };
  return async (expression) => {
    if (socket.readyState !== WebSocket.OPEN) throw new Error('The page is gone');
    const id = ++lastId;
    const response = await new Promise((resolve) => {
      waiting.set(id, resolve);
      socket.send(JSON.stringify({
        id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true },
      }));
    });
    if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
    return response.result.value;
  };
}

async function waitFor(run, message) {
  for (let attempt = 0; attempt < 45; attempt++) {
    const value = await Promise.resolve().then(run).catch(() => undefined);
    if (value) return value;
    await pause(2000);
  }
  throw new Error(`Timed out: ${message}`);
}

const checks = {
  async 'opens and connects to Telegram'(evaluate) {
    console.log(adb('shell', 'dumpsys', 'webviewupdate').match(/Current WebView package.*/)?.[0]);
    await waitFor(() => evaluate('window.isCompatTestPassed'), 'the page');
    await waitFor(() => evaluate('Boolean(document.querySelector("#auth-qr-form canvas, #auth-qr-form svg, #sign-in-phone-number"))'), 'sign-in page');
    await pause(5000);
    screenshot('sign-in');
  },
  async 'has a service worker, so videos play while they load'(evaluate) {
    await waitFor(() => evaluate('Boolean(navigator.serviceWorker.controller)'), 'service worker');
  },
  // The checked build calls itself 0.0.1, so it always finds a newer version
  async 'updates itself from GitHub and keeps the new version'(evaluate) {
    const version = await evaluate('window.telegrumMobile.checkUpdate()');
    assert.ok(version);
    await evaluate('void window.telegrumMobile.installUpdate()');
    const isUpdated = `fetch('./build.json').then((response) => response.json()).then((build) => build.version === '${version}')`;
    await pause(20000);
    adb('shell', 'am', 'force-stop', APP);
    adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`);
    const evaluateUpdated = await waitFor(connect, 'the web view');
    // The setting of the updated page is read, not the one of the update that is still waiting
    assert.equal(await evaluateUpdated('localStorage.getItem("updateTries")'), `${version} 1`);
    assert.ok(await waitFor(() => evaluateUpdated(isUpdated), 'the new version'));
    screenshot('updated');
  },
  async 'saves a file unchanged and finds it again'(evaluate) {
    const result = await evaluate(`new Promise((resolve) => {
      const bytes = new Uint8Array(2500000).map((_, i) => i % 251);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      window.telegrumMobile.onDownloadDone(resolve);
      window.telegrumMobile.saveFile(url, '../Hisobot 1.pdf');
    })`);
    assert.equal(result.state, 'completed');
    assert.match(result.path, /^Download\/Telegrum\/[^/]*Hisobot 1\.pdf$/);
    const saved = execFileSync('adb', ['exec-out', `cat '/sdcard/${result.path}'`], { maxBuffer: 2 ** 26 });
    assert.equal(saved.length, 2500000);
    assert.ok(saved.every((byte, i) => byte === i % 251));
    assert.equal(await evaluate('window.telegrumMobile.openFile("Download/Telegrum/yoq.pdf")'), false);
    assert.equal(await evaluate(`window.telegrumMobile.openFile(${JSON.stringify(result.path)})`), true);
    await pause(3000);
    screenshot('opened-file');
  },
  async 'stays connected in the background and shows a notification'(evaluate) {
    adb('shell', 'input', 'keyevent', 'KEYCODE_HOME');
    await pause(20000);
    assert.match(adb('shell', 'dumpsys', 'activity', 'services', APP), /isForeground=true/);
    assert.equal(await evaluate('Notification.permission'), 'granted');
    await evaluate('void new Notification("Ali", { body: "Salom" })');
    await waitFor(() => /Salom/.test(adb('shell', 'dumpsys', 'notification', '--noredact')), 'notification');
    adb('shell', 'cmd', 'statusbar', 'expand-notifications');
    await pause(3000);
    screenshot('notification');
    adb('shell', 'cmd', 'statusbar', 'collapse');
  },
  async 'keeps the text field above the keyboard'(evaluate) {
    const before = await evaluate('window.innerHeight');
    await evaluate(`(() => {
      const input = document.createElement('input');
      input.id = 'smoke';
      input.style.cssText = 'position:fixed;bottom:0;left:0;z-index:9999;height:60px;width:100%';
      document.body.append(input);
    })()`);
    const [width, height] = adb('shell', 'wm', 'size').match(/(\d+)x(\d+)/).slice(1).map(Number);
    const bottom = await evaluate('window.innerHeight / window.screen.height');
    adb('shell', 'input', 'tap', String(width / 2), String(Math.round(height * Math.min(bottom, 0.97)) - 20));
    await waitFor(async () => await evaluate('window.innerHeight') < before - 100, 'the page to shrink');
    await pause(2000);
    screenshot('keyboard');
    await evaluate('document.getElementById("smoke").remove()');
  },
  async 'colors the system bars'(evaluate) {
    await evaluate('document.querySelector(\'meta[name="theme-color"]\').content = "#212121"');
    await pause(2000);
    screenshot('dark-bars');
  },
};

mkdirSync(folder, { recursive: true });
// The system UI of a slow emulator hangs at times, and its window covers the app
adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
adb('install', '-r', '-g', apk);
adb('logcat', '-c');
adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`);
let evaluate = await waitFor(connect, 'the web view');
let failed = 0;
for (const [name, check] of Object.entries(checks)) {
  try {
    adb('shell', 'am', 'start', '-n', `${APP}/.MainActivity`);
    await pause(3000);
    evaluate = await waitFor(connect, 'the web view');
    await check(evaluate);
    console.log(`ok    ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name}\n${err.stack}`);
    console.log(adb('logcat', '-d', '-b', 'crash,events,main,system').split('\n')
      .filter((line) => /am_(kill|crash|proc_died|anr|low_memory)|lowmemorykiller|Render process|FATAL|Fatal signal/.test(line))
      .slice(-25).join('\n'));
    screenshot(`fail-${failed}`);
  }
}
writeFileSync(join(folder, 'logcat.txt'), adb('logcat', '-d'));
process.exit(failed ? 1 : 0);
