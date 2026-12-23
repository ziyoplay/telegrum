const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const UNPACKED = path.join(__dirname, 'release/win-unpacked');

test('the uninstaller knows every file of the packaged app', { skip: !fs.existsSync(UNPACKED) }, () => {
  const listed = [...fs.readFileSync(path.join(__dirname, 'installer.nsh'), 'utf8')
    .matchAll(/insertmacro \$\{ACTION\} "(.+)"/g)].map(([, name]) => name);
  assert.deepStrictEqual(listed.sort(), fs.readdirSync(UNPACKED).sort());
});
