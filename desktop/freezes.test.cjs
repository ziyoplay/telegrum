const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { setTimeout: sleep } = require('node:timers/promises');
const { createFreezeLog } = require('./freezes.cjs');

test('writes freezes and does not let the file grow', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'freezes-')), 'freezes.log');
  const log = createFreezeLog(file);
  const freeze = { duration: 1500.4, blocking: 1400, scripts: ['a.js onClick 1400'], text: 'secret' };

  log.addFromPage(freeze);
  await sleep(100);
  const { time, freeMemoryMb, ...entry } = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(entry, { source: 'page', duration: 1500, blocking: 1400, scripts: ['a.js onClick 1400'] });

  fs.writeFileSync(file, 'x'.repeat(300 * 1024));
  log.addFromPage(freeze);
  await sleep(100);
  assert.ok(fs.statSync(file).size < 1000);
});
