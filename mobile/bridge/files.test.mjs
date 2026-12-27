import assert from 'node:assert';
import test from 'node:test';
import { getSafeName, parseBarColor } from './files.mjs';

test('keeps a downloaded file inside its folder', () => {
  assert.equal(getSafeName('../../a.txt').includes('/'), false);
  assert.equal(getSafeName('..').startsWith('.'), false);
  assert.equal(getSafeName(''), 'file');
  assert.equal(getSafeName(undefined), 'file');
  assert.equal(getSafeName('Hisobot 2026.pdf'), 'Hisobot 2026.pdf');
  // A reversed name would hide the real extension
  assert.equal(getSafeName('a\u202efdp.apk'), 'a_fdp.apk');
  assert.ok(getSafeName(`${'a'.repeat(500)}.pdf`).endsWith('a.pdf'));
});

test('picks readable icons for the system bars', () => {
  assert.deepEqual(parseBarColor('#fff'), { color: '#ffffff', isDark: false });
  assert.deepEqual(parseBarColor('#212121'), { color: '#212121', isDark: true });
  assert.deepEqual(parseBarColor('rgb(33, 33, 33)'), { color: '#212121', isDark: true });
  assert.equal(parseBarColor('red'), undefined);
});
