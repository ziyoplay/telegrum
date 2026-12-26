// Copies the web build into the apps and adds the native bridge. Usage: node prepare.mjs [--without-credentials]
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, '../dist');
const www = join(root, 'www');
const credentialsFile = join(root, '../desktop/credentials.json');
const { parseCredentials } = createRequire(import.meta.url)('../desktop/config.cjs');

let credentials;
if (existsSync(credentialsFile)) {
  const { apiId, apiHash } = JSON.parse(readFileSync(credentialsFile, 'utf8'));
  credentials = parseCredentials(apiId, apiHash);
}
if (!credentials && !process.argv.includes('--without-credentials')) {
  throw new Error('No valid desktop/credentials.json. Without it nobody can sign in');
}

rmSync(www, { recursive: true, force: true });
cpSync(dist, www, { recursive: true, filter: (file) => !file.endsWith('.map') });
writeFileSync(join(www, 'credentials.js'), `window.telegrumCredentials = ${JSON.stringify(credentials || {})};\n`);

// An installed app can take a new web build only while its native part and these images stay the same.
// Raise the number `shell` in package.json when the web build starts to need something new from the native part
const images = ['img-apple-64', 'img-apple-160'];
const imagesHash = createHash('sha256');
images.forEach((folder) => readdirSync(join(www, folder)).sort().forEach((file) => {
  imagesHash.update(`${folder}/${file}`).update(readFileSync(join(www, folder, file)));
}));
const appBuild = {
  version: JSON.parse(readFileSync(join(root, '../desktop/package.json'), 'utf8')).version,
  shell: `${JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).shell}-${imagesHash.digest('hex').slice(0, 12)}`,
  kept: ['credentials.js', ...images],
};
writeFileSync(join(www, 'build.json'), JSON.stringify(appBuild));

await build({
  entryPoints: [join(root, 'bridge/index.mjs')],
  outfile: join(www, 'telegrum-mobile.js'),
  bundle: true,
  minify: true,
  target: ['chrome120', 'safari17'],
  define: { APP_BUILD: JSON.stringify(appBuild) },
});

// Must run before the app and its compatibility test

const anchor = /<script[^>]*src="\.\/redirect\.js"><\/script>/;
const html = readFileSync(join(www, 'index.html'), 'utf8');
if (!anchor.test(html)) throw new Error('index.html changed: redirect.js is not there');
writeFileSync(join(www, 'index.html'), html.replace(
  anchor,
  (tag) => `<script src="./credentials.js"></script><script src="./telegrum-mobile.js"></script>${tag}`,
));
