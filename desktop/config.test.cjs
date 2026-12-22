const assert = require('node:assert');
const test = require('node:test');
const { parseCredentials, readConfig } = require('./config.cjs');

test('accepts only well-formed credentials', () => {
  const hash = 'A'.repeat(32);
  assert.deepEqual(parseCredentials(' 12345 ', ` ${hash} `), { apiId: 12345, apiHash: 'a'.repeat(32) });
  assert.equal(parseCredentials('0', hash), undefined);
  assert.equal(parseCredentials('12x', hash), undefined);
  assert.equal(parseCredentials('123', 'short'), undefined);
  assert.equal(readConfig('/nonexistent').apiId, undefined);
});
