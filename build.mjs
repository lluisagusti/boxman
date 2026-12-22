import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const publishBuild = Boolean(process.argv[2]);
const outputDir = publishBuild ? path.resolve(root, process.argv[2]) : root;

const result = await esbuild.build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  format: 'iife',
  minify: !process.env.BOXMAN_DEBUG,
  write: false,
  target: ['es2020'],
  loader: { '.glb': 'dataurl' },
  logLevel: 'info',
  legalComments: 'none'
});
let js = result.outputFiles[0].text;
js = js.replace(/<\/script/gi, '<\\/script');

let css = read('src/styles.css');
const fonts = {
  __FONT_SERIF__: 'instrument-serif-normal-400.woff2',
  __FONT_SERIF_ITALIC__: 'instrument-serif-italic-400.woff2',
  __FONT_SANS__: 'space-grotesk-normal-300-700.woff2',
  __FONT_PIXEL__: 'press-start-2p-normal-400.woff2'
};
for (const [token, file] of Object.entries(fonts)) {
  const b64 = fs.readFileSync(path.join(root, 'assets', file)).toString('base64');
  css = css.split(token).join(`data:font/woff2;base64,${b64}`);
}

// Flux-generated art (optimised web copies in art/web/)
const artDir = path.join(root, 'art', 'web');
const dataUrl = (file) => {
  const f = path.join(artDir, file);
  if (!fs.existsSync(f)) return '';
  return 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64');
};
const art = {
  keyart: dataUrl('keyart.jpg'),
  octo: dataUrl('enemy-octo.jpg'), soldier: dataUrl('enemy-soldier.jpg'), hound: dataUrl('enemy-hound.jpg'), ram: dataUrl('enemy-ram.jpg'), boss: dataUrl('enemy-boss.jpg')
};
const blank = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
css = css.split('__KEYART__').join(art.keyart || blank);

// Flux sector cards become data URLs for the sector map.
const thumbs = {};
for (const id of ['cove', 'frost', 'swamp', 'caldera']) {
  const f = path.join(artDir, `sector-${id}.jpg`);
  const fallback = path.join(root, 'screenshots', `level-${id}.jpg`);
  const use = fs.existsSync(f) ? f : (fs.existsSync(fallback) ? fallback : null);
  if (use) thumbs[id] = 'data:image/jpeg;base64,' + fs.readFileSync(use).toString('base64');
}

const favicon = 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#0a0e18"/><path d="M8 12h48v34H8z" fill="#f5eddb"/><path d="M8 12h48v8H8z" fill="#ff5a2c"/><circle cx="24" cy="30" r="3" fill="#0a0e18"/><circle cx="40" cy="30" r="3" fill="#0a0e18"/><path d="M24 39c5 5 11 5 16 0" stroke="#0a0e18" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M49 42l4 14 4-14z" fill="#ffcf3e"/></svg>`
);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0a0e18">
<title>BOXMAN: Operation Starfall — a low-poly 3D platform shooter</title>
<meta name="description" content="BOXMAN: OPERATION STARFALL — a Mario 64-style low-poly 3D platform shooter starring a cigar-chomping cardboard soldier. Four climate zones, three difficulties, six Star Cores per sector, octopus sentries, android soldiers, box beasts, a boss and a live-synthesized soundtrack.">
<link rel="icon" href="${favicon}">
<style>${css}</style>
</head>
<body>
<div id="app"><canvas id="game-canvas" tabindex="0" aria-label="BoxMan: Operation Starfall game viewport"></canvas></div>
<noscript><div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0a0e18;color:#f5eddb;font-family:sans-serif;text-align:center;padding:24px">BOXMAN: OPERATION STARFALL needs JavaScript and WebGL. Please enable JavaScript in a modern browser.</div></noscript>
<script>window.__BOXMAN_THUMBS__=${JSON.stringify(thumbs)};window.__BOXMAN_ART__=${JSON.stringify(art)};</script>
<script>${js}</script>
</body>
</html>
`;

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(path.join(outputDir, 'index.html'), html);
if (publishBuild) fs.writeFileSync(path.join(outputDir, '.nojekyll'), '');
console.log('Built index.html:', (Buffer.byteLength(html) / 1024).toFixed(1), 'KB', '| thumbnails:', Object.keys(thumbs).join(', ') || 'none');
