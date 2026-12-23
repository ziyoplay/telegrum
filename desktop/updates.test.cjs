const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { build } = require('./package.json');

test('looks for releases where they are published', () => {
  const config = fs.readFileSync(path.join(__dirname, 'app-update.yml'), 'utf8');
  Object.entries(build.publish).forEach(([key, value]) => assert.ok(config.includes(`\n${key}: ${value}\n`), key));
});
