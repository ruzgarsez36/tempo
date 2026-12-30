// Builds the app and writes the offline service worker for it.
import { build } from 'vite';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import config from './vite.config.js';

await build({ ...config, configFile: false });
const hash = data => createHash('sha256').update(data).digest('hex').slice(0, 16);
async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory()
    ? filesIn(path.join(directory, entry.name)) : [path.join(directory, entry.name)]))).flat();
}
// Videos are downloaded on request; the calendar feeds are read by the Calendar app, not by Tempo.
const files = (await filesIn('dist')).filter(file => path.basename(file) !== 'sw.js' && !/\.(mp4|ics)$/.test(file)).sort();
const url = file => path.relative('dist', file).split(path.sep).join('/');
const version = hash((await Promise.all(files.map(async file => url(file) + hash(await readFile(file))))).join('\n'));
// The page carries the same version as its worker, so it can tell "I am new already" from "a newer version is waiting".
const page = await readFile('dist/index.html', 'utf8');
if (!page.includes('__TEMPO_VERSION__')) throw new Error('index.html has no version placeholder.');
await writeFile('dist/index.html', page.replace('__TEMPO_VERSION__', version), 'utf8');
const assets = Object.fromEntries(await Promise.all(files.map(async file => [url(file), hash(await readFile(file))])));
const worker = (await readFile('src/sw.template.js', 'utf8')).replace('__VERSION__', version).replace('/*__ASSETS__*/{}', JSON.stringify(assets));
await writeFile('dist/sw.js', worker, 'utf8');
console.log(`Offline cache ${version}: ${files.length} files.`);
