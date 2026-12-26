// Adds the API keys to an iPhone app built without them. Usage: node addCredentials.mjs <file.ipa>
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const { parseCredentials } = createRequire(import.meta.url)('../desktop/config.cjs');
const { apiId, apiHash } = JSON.parse(readFileSync(new URL('../desktop/credentials.json', import.meta.url), 'utf8'));
const credentials = parseCredentials(apiId, apiHash);
if (!credentials) throw new Error('desktop/credentials.json is not valid');

const ENTRY = 'Payload/App.app/public/credentials.js';
const folder = mkdtempSync(join(tmpdir(), 'ipa-'));
mkdirSync(join(folder, 'Payload/App.app/public'), { recursive: true });
writeFileSync(join(folder, ENTRY), `window.telegrumCredentials = ${JSON.stringify(credentials)};\n`);
execFileSync('zip', ['-q', resolve(process.argv[2]), ENTRY], { cwd: folder });
