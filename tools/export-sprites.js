// Saves the ice sprites that live in index.html (ICE_ART) as SVG files in assets/ice/.
// Run: node tools/export-sprites.js
// The game does not read these files: it draws straight from ICE_ART. They are here so
// the team can open, edit or reuse the art. Change a sprite in index.html, then run this again.
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const mod = { exports: {} };
new Function('module', code)(mod);
const art = mod.exports.ICE_ART;

const out = path.join(root, 'assets', 'ice');
fs.mkdirSync(out, { recursive: true });
const names = Object.keys(art);
for (const name of names) fs.writeFileSync(path.join(out, name + '.svg'), art[name] + '\n');

// A page that shows them all, large, on the cave colour.
const cards = names.map((name) => {
  const w = +/width="(\d+)"/.exec(art[name])[1], h = +/height="(\d+)"/.exec(art[name])[1];
  return '<figure><img src="' + name + '.svg" width="' + w * 4 + '" height="' + h * 4 + '" alt="' + name + '"><figcaption>' + name + '.svg<br>' + w + ' × ' + h + '</figcaption></figure>';
}).join('\n');
fs.writeFileSync(path.join(out, 'preview.html'),
  '<!doctype html>\n<meta charset="utf-8">\n<title>Ice sprites</title>\n' +
  '<style>body{background:#0e2c50;color:#eaf9ff;font:14px system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:28px;padding:28px;align-items:flex-end}' +
  'figure{margin:0;text-align:center}img{image-rendering:auto;display:block;margin:0 auto 8px}</style>\n' + cards + '\n');
console.log('wrote ' + names.length + ' sprites and preview.html to ' + out);
