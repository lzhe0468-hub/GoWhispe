import { readFile, readdir, writeFile } from 'node:fs/promises';
import { buildMusicPacks } from './build-music.mjs';

await buildMusicPacks();

const dist = new URL('../dist/', import.meta.url);
const [html, assetNames, manifest, track] = await Promise.all([
  readFile(new URL('index.html', dist), 'utf8'),
  readdir(new URL('assets/', dist)),
  readFile(new URL('assets/data/desk_manifest.json', dist), 'utf8'),
  readFile(new URL('assets/data/track_spline.json', dist), 'utf8'),
]);

const scriptTag = /<script type="module"[^>]* src="\/(assets\/[\w.-]+\.js)"[^>]*><\/script>/;
const stylesheetTag = /<link rel="stylesheet"[^>]* href="\/(assets\/[\w.-]+\.css)"[^>]*>/;
const script = html.match(scriptTag);
const stylesheet = html.match(stylesheetTag);
if (!script || !stylesheet ||
    assetNames.filter((name) => name.endsWith('.js')).length !== 1 ||
    assetNames.filter((name) => name.endsWith('.css')).length !== 1) {
  throw new Error('Expected Vite to generate a single script and stylesheet.');
}

const [js, css] = await Promise.all([
  readFile(new URL(script[1], dist), 'utf8'),
  readFile(new URL(stylesheet[1], dist), 'utf8'),
]);
const data = JSON.stringify([JSON.parse(manifest), JSON.parse(track)]).replaceAll('<', '\\u003c');
const embeddedJs = js.replace(/<\/script/gi, (tag) => tag.replace('/', '\\/'));
const embeddedCss = css.replace(/<\/style/gi, (tag) => tag.replace('<', '\\3c '));

const standalone = html
  .replace('<html lang="en">', '<html lang="en" data-gowhispe-standalone>')
  .replace(/\s*<link\b[^>]*href="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>/g, '')
  .replace(scriptTag, () => (
    '<script id="gowhispe-scene-data" type="application/json">' + data + '</script>\n' +
    '    <script type="module">\n' + embeddedJs + '\n    </script>'
  ))
  .replace(stylesheetTag, () => '<style>\n' + embeddedCss + '\n    </style>');

const output = new URL('../../GoWhispe.html', import.meta.url);
await writeFile(output, standalone);
console.log('Wrote', output.pathname);
