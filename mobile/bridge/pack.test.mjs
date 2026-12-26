import assert from 'node:assert';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { isNewer, unpack } from './pack.mjs';

const makePack = (list, content) => {
  const json = Buffer.from(JSON.stringify(list));
  const length = Buffer.alloc(4);
  length.writeUInt32BE(json.length);
  return new Blob([gzipSync(Buffer.concat([length, json, Buffer.from(content)]))]);
};

test('offers only newer versions', () => {
  assert.equal(isNewer('0.6.10', '0.6.9'), true);
  assert.equal(isNewer('0.7.0', '0.6.9'), true);
  assert.equal(isNewer('0.6.9', '0.6.9'), false);
  assert.equal(isNewer('0.6.9', '0.7.0'), false);
  assert.equal(isNewer('0.6', '0.5.0'), false);
  assert.equal(isNewer('../1.0.0', '0.5.0'), false);
  assert.equal(isNewer(undefined, '0.5.0'), false);
});

test('unpacks files', async () => {
  const files = await unpack(makePack([['index.html', 2], ['assets/a-1.js', 3]], 'abcde'));
  assert.deepEqual(await Promise.all(files.map(async ({ path, blob }) => [path, await blob.text()])),
    [['index.html', 'ab'], ['assets/a-1.js', 'cde']]);
});

test('refuses cut updates and paths out of the folder', async () => {
  await assert.rejects(unpack(makePack([['a', 5]], 'abc')));
  await assert.rejects(unpack(makePack([['../a', 3]], 'abc')));
  await assert.rejects(unpack(makePack([['/a', 3]], 'abc')));
});
