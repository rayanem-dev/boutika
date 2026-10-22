// Génère les icônes de l'application (PNG) à partir de web/logo.svg avec Chromium (Playwright).   Usage : node dev/icons.js
'use strict';
const fs = require('node:fs');
const path = require('node:path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const svg = fs.readFileSync(path.join(__dirname, '..', 'web', 'logo.svg'), 'utf8');
const sortie = path.join(__dirname, '..', 'web', 'icons');
(async () => {
  fs.mkdirSync(sortie, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage();
  async function rendre(nom, taille, marge) {
    await p.setViewportSize({ width: taille, height: taille });
    await p.setContent(`<body style="margin:0;background:${marge ? '#3F7D1E' : 'transparent'}"><div style="width:${taille}px;height:${taille}px;display:grid;place-items:center">${svg.replace('<svg ', `<svg width="${Math.round(taille * (1 - marge * 2))}" height="${Math.round(taille * (1 - marge * 2))}" `)}</div>`);
    await p.screenshot({ path: path.join(sortie, nom), omitBackground: !marge });
  }
  await rendre('icon-192.png', 192, 0); await rendre('icon-512.png', 512, 0); await rendre('icon-maskable-512.png', 512, 0.12); await rendre('apple-touch-icon.png', 180, 0.04);
  await b.close(); console.log('Icônes créées.');
})();
