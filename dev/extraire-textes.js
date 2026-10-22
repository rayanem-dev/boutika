// Liste les textes français de l'interface (chaînes passées à tr(), field(), modal(), toast()…) pour vérifier la traduction (web/i18n.js).
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const vm = require('node:vm');
const web = path.join(__dirname, '..', 'web');
const fichiers = ['app.js', 'core.js', 'pages-ventes.js', 'pages-catalogue.js', 'pages-gestion.js'];
const f = new Set();
const re = /'((?:[^'\\\n]|\\.)*)'/g;
fichiers.forEach((n) => {
  const src = fs.readFileSync(path.join(web, n), 'utf8');
  let m; while ((m = re.exec(src))) {
    const t = m[1].replace(/\\'/g, "'"); if (!/[A-Za-zÀ-ÿ]/.test(t)) continue;
    if (/^[a-z_0-9-]+$/.test(t) && !/^(Tout|Total)$/.test(t)) continue;          // identifiants
    if (/^[#.\[]|^(https?:|\/|<|\.|data-|aria-|\d)|=|:\s*[a-z]|px|%;|\bfunction\b|\(\)/.test(t) && !/ /.test(t.replace(/[:;]/g, ''))) continue;
    if (!/[ A-ZÀ-Ý’…«»?!]/.test(t) && t.length < 4) continue;
    f.add(t);
  }
});
let dict = {}; try { const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(web, 'i18n.js'), 'utf8'), ctx); dict = ctx.window.I18N || {}; } catch (e) { /* vide */ }
const sans = process.argv.includes('--manquants');
const liste = [...f].filter((t) => !sans || !(dict.en && dict.en[t]) || !(dict.ar && dict.ar[t])).sort();
console.log(liste.join('\n')); console.error(liste.length + ' textes' + (sans ? ' sans traduction' : ''));
