const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');
const { getFreePath } = require('./downloads.cjs');

test('saves next to files with the same name and never outside the folder', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'telegrum-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));

  assert.equal(getFreePath(dir, 'a.pdf'), path.join(dir, 'a.pdf'));
  fs.writeFileSync(path.join(dir, 'a.pdf'), '');
  assert.equal(getFreePath(dir, 'a.pdf'), path.join(dir, 'a (1).pdf'));
  assert.equal(getFreePath(dir, 'a.pdf', new Set([path.join(dir, 'a (1).pdf')])), path.join(dir, 'a (2).pdf'));
  for (const name of ['../x', '..\\x', '/etc/x', '..', '', 'C:\\x']) {
    assert.equal(path.dirname(getFreePath(dir, name)), dir, name);
  }
});
