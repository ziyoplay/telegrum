// Makes the update that installed apps download from GitHub. Usage, after prepare.mjs: node makeUpdate.mjs <folder>
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const www = join(dirname(fileURLToPath(import.meta.url)), 'www');
const folder = process.argv[2];
const { version, shell, kept } = JSON.parse(readFileSync(join(www, 'build.json'), 'utf8'));

const files = readdirSync(www, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(www, join(entry.parentPath, entry.name)).split(sep).join('/'))
  // The API keys are among them: the update is public
  .filter((path) => !kept.includes(path.split('/')[0]))
  .sort()
  .map((path) => [path, readFileSync(join(www, path))]);
const list = Buffer.from(JSON.stringify(files.map(([path, data]) => [path, data.length])));
const length = Buffer.alloc(4);
length.writeUInt32BE(list.length);
const pack = gzipSync(Buffer.concat([length, list, ...files.map(([, data]) => data)]), { level: 9 });

const file = `mobile-${version}.pack`;
mkdirSync(folder, { recursive: true });
writeFileSync(join(folder, file), pack);
writeFileSync(join(folder, 'mobile.json'), JSON.stringify({
  version, shell, file, size: pack.length, sha256: createHash('sha256').update(pack).digest('hex'),
}));
