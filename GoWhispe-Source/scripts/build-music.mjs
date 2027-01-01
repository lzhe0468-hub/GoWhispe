import { mkdir, readFile, writeFile } from 'node:fs/promises';

// Track stems under src/audio/music/ packed into external JS bundles under /music/ (and public/music/ for Vite dev).
const TRACKS = {
  suzuka_gp: {
    beat: 'suzuka-beat.mp3',
    melody: 'suzuka-melody.mp3',
    heat: 'suzuka-heat.mp3',
    intro: 'suzuka-intro.mp3',
  },
  apex_gp: {
    beat: 'apex-beat.mp3', melody: 'apex-melody.mp3',
    heat: 'apex-heat.mp3', intro: 'apex-intro.mp3',
  },
  shadow: {
    beat: 'shadow-beat.mp3', melody: 'shadow-melody.mp3',
    heat: 'shadow-heat.mp3', intro: 'shadow-intro.mp3',
  },
  winter: {
    beat: 'winter-beat.mp3', melody: 'winter-melody.mp3',
    heat: 'winter-heat.mp3', intro: 'winter-intro.mp3',
  },
  home: {
    main: 'home.mp3',
  },
};

const srcDir = new URL('../src/audio/music/', import.meta.url);
const outDirs = [
  new URL('../../music/', import.meta.url),
  new URL('../public/music/', import.meta.url),
];

export async function buildMusicPacks() {
  for (const dir of outDirs) await mkdir(dir, { recursive: true });
  for (const [track, stems] of Object.entries(TRACKS)) {
    const payload = {};
    for (const [stem, file] of Object.entries(stems)) {
      const buf = await readFile(new URL(file, srcDir));
      payload[stem] = buf.toString('base64');
    }
    const js =
      'window.__GOWHISPE_MUSIC__=window.__GOWHISPE_MUSIC__||{};\n' +
      `window.__GOWHISPE_MUSIC__[${JSON.stringify(track)}]=${JSON.stringify(payload)};\n`;
    for (const dir of outDirs) {
      // An unchanged pack is left alone: no needless writes, and no trouble when Windows has the file open.
      const file = new URL(`${track}.js`, dir), old = await readFile(file, 'utf8').catch(() => '');
      if (old.replaceAll('\r\n', '\n') !== js) await writeFile(file, js);
    }
    console.log(`Built music pack ${track}.js (${(js.length / 1024 / 1024).toFixed(2)} MB)`);
  }
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('build-music.mjs')) {
  await buildMusicPacks();
}
