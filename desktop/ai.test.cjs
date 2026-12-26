const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createAi, parseBaseUrl } = require('./ai.cjs');

const safeStorage = {
  isEncryptionAvailable: () => true,
  encryptString: (value) => Buffer.from([...value].reverse().join('')),
  decryptString: (buffer) => [...buffer.toString()].reverse().join(''),
};

function setup(respond = () => ({}), storage = safeStorage) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-')), 'ai.json');
  const requests = [];
  const fetch = (url, options) => {
    requests.push({ url, ...options });
    const { status = 200, body } = respond(url);
    return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
  };
  const create = () => createAi({ file, safeStorage: storage, fetch });
  return {
    file, requests, create, ai: create(),
  };
}

test('sends a key only over an encrypted connection or to this computer', () => {
  assert.equal(parseBaseUrl('https://example.com/v1/'), 'https://example.com/v1');
  assert.equal(parseBaseUrl('http://localhost:1234/v1'), 'http://localhost:1234/v1');
  assert.equal(parseBaseUrl('http://example.com/v1'), undefined);
  assert.equal(parseBaseUrl('https://user:pass@example.com'), undefined);
  assert.equal(parseBaseUrl('file:///etc/passwd'), undefined);
});

test('keeps the key encrypted on the disk and away from the page', () => {
  const { ai, file, create } = setup();
  const saved = ai.save({ provider: 'openai', key: ' sk-secret ', model: 'm' });
  assert.deepEqual(saved.settings, {
    provider: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'm', host: 'api.openai.com', hasKey: true,
  });
  assert.ok(!fs.readFileSync(file, 'utf8').includes('sk-secret'));
  assert.deepEqual(create().getSettings(), saved.settings);

  ai.reset();
  assert.equal(ai.getSettings(), undefined);
  assert.equal(create().getSettings(), undefined);
});

test('refuses to store a key without encryption', () => {
  const { ai, file } = setup(undefined, { ...safeStorage, isEncryptionAvailable: () => false });
  assert.equal(ai.save({ provider: 'openai', key: 'sk' }).error, 'storage');
  assert.ok(!fs.existsSync(file));
});

test('does not give a saved key to another address', async () => {
  const { ai, requests } = setup(() => ({ body: { data: [] } }));
  ai.save({ provider: 'custom', baseUrl: 'https://one.example/v1', key: 'sk-one' });
  ai.save({ provider: 'custom', baseUrl: 'https://two.example/v1' });
  await ai.fetchModels();
  assert.equal(requests[0].url, 'https://two.example/v1/models');
  assert.equal(requests[0].headers.authorization, undefined);
  assert.equal(requests[0].redirect, 'error');
  assert.equal(ai.save({ provider: 'openai' }).error, 'auth');
});

test('talks to OpenAI-compatible providers', async () => {
  const { ai, requests } = setup((url) => ({
    body: url.endsWith('/models') ? { data: [{ id: 'models/chat' }, { id: 'text-embedding' }] }
      : { choices: [{ finish_reason: 'stop', message: { content: '<think>hm</think> Hello ' } }] },
  }));
  ai.save({ provider: 'gemini', key: 'k', model: 'chat' });
  assert.deepEqual(await ai.fetchModels(), { models: ['chat'] });
  assert.deepEqual(await ai.complete({ system: 's', text: 't' }), { text: 'Hello' });
  assert.equal(requests[1].headers.authorization, 'Bearer k');
  assert.deepEqual(JSON.parse(requests[1].body).messages.map(({ role }) => role), ['system', 'user']);
});

test('talks to Anthropic', async () => {
  let body = { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'Hi' }] };
  const { ai, requests } = setup(() => ({ body }));
  ai.save({ provider: 'anthropic', key: 'k', model: 'm' });
  assert.deepEqual(await ai.complete({ system: 's', text: 't' }), { text: 'Hi' });
  assert.equal(requests[0].url, 'https://api.anthropic.com/v1/messages');
  assert.equal(requests[0].headers['x-api-key'], 'k');
  assert.equal(JSON.parse(requests[0].body).system, 's');

  body = { stop_reason: 'refusal', content: [] };
  assert.deepEqual(await ai.complete({ system: 's', text: 't' }), { error: 'refusal' });
});

test('explains failures', async () => {
  let response = { status: 401, body: { error: { message: 'Bad key' } } };
  const { ai } = setup(() => response);
  assert.deepEqual(await ai.complete({ system: 's', text: 't' }), { error: 'settings' });
  ai.save({ provider: 'groq', key: 'k', model: 'm' });
  assert.deepEqual(await ai.complete({ system: 's', text: 't' }), { error: 'auth', message: 'Bad key' });
  response = { status: 429 };
  assert.deepEqual(await ai.complete({ system: 's', text: 't' }), { error: 'limit', message: 'HTTP 429' });
  response = { body: { choices: [{ finish_reason: 'length', message: { content: 'Half' } }] } };
  assert.deepEqual(await ai.complete({ system: 's', text: 't' }), { error: 'cutoff' });
});
