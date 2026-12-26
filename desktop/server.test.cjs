const assert = require('node:assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const test = require('node:test');
const { createServer } = require('./server.cjs');

test('serves the app and nothing outside it', async (t) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'telegrum-'));
  const root = path.join(base, 'dist');
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, 'index.html'), 'app');
  fs.writeFileSync(path.join(base, 'secret.txt'), 'secret');
  const port = 17844;
  const server = createServer(root, port);
  await new Promise((resolve) => {
    server.listen(port, '127.0.0.1', resolve);
  });
  t.after(() => {
    server.close();
    fs.rmSync(base, { recursive: true });
  });

  const get = (url, host = `localhost:${port}`) => new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: url, headers: { host }, agent: false }, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      }).on('end', () => resolve([res.statusCode, body]));
    }).on('error', reject);
  });

  assert.deepEqual(await get('/?account=2'), [200, 'app']);
  assert.equal((await get('/missing.js'))[0], 404);
  assert.equal((await get('/', 'evil.example'))[0], 403);
  assert.equal((await get('/%zz'))[0], 400);
  for (const url of ['/../secret.txt', '/..%2fsecret.txt', '/..%5csecret.txt']) {
    assert.notEqual((await get(url))[0], 200, url);
  }
});
