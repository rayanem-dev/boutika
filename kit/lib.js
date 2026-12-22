// Éléments communs des générateurs du kit commercial : marque, coordonnées, polices (Inter + Cairo, fichiers locaux), QR code.
'use strict';
const path = require('node:path'); const fs = require('node:fs'); const { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..');
const SITE = 'https://jawladev.com/#boutika';            // vitrine : « Essayer gratuitement » (inscription, puis accès d'essai) ; plus de démo sans inscription
const B = { green: '#3F7D1E', deep: '#24470F', orange: '#F28C28', cream: '#F5F7F0', ink: '#1B2A1E', muted: '#67776A', pale: '#DCEBCB', line: '#DDE5D2', soft: '#A6C98A' };
const SIGN = { nom: 'JawlaDev', mail: 'boutika@jawladev.com', form: 'https://jawladev.com/#contact/boutika' };
const VERSION = /VERSION: '([\d.]+)'/.exec(fs.readFileSync(path.join(ROOT, 'serveur', 'Config.gs'), 'utf8'))[1];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Texte sûr pour du HTML ; en arabe, chaque suite de caractères latins est isolée (<bdi dir=ltr>) pour garder son ordre de lecture. */
const bidi = (s, rtl) => (rtl ? String(s).split(/([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_.\-\/]*(?: [A-Za-zÀ-ÿ0-9_.\-\/]+)*)/).map((x, i) => (i % 2 ? '<bdi dir="ltr">' + esc(x) + '</bdi>' : esc(x))).join('') : esc(s));
const file = (...p) => 'file://' + path.join(...p);
const AR = 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0898-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC';
const LA = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
function fontsCss() {
  const f = (fam, w, name, range) => `@font-face{font-family:'${fam}';font-weight:${w};src:url('${file(__dirname, 'fonts', name + '.woff2')}') format('woff2');unicode-range:${range}}`;
  const inter = [400, 600, 700, 800].map((w) => f('BkInter', w, 'inter-latin-' + w + '-normal', LA)).join('');
  const cairo = [[400, 400], [600, 600], [700, 800], [800, 800]].map(([w, k]) => f('BkCairo', w, 'cairo-arabic-' + k + '-normal', AR)).join('') + [[400, 400], [600, 700], [700, 700], [800, 800]].map(([w, k]) => f('BkCairo', w, 'cairo-latin-' + k + '-normal', LA)).join('');
  return inter + cairo + "body{font-family:'BkInter','BkCairo','DejaVu Sans',sans-serif}[dir=rtl],[dir=rtl] *{font-family:'BkCairo','BkInter','DejaVu Sans',sans-serif}";
}
function qrSvg(url, dark) {
  return execFileSync('python3', ['-I', '-c', `import segno,io;b=io.BytesIO();segno.make(${JSON.stringify(url)},error='m').save(b,kind='svg',scale=8,border=2,omitsize=True,dark=${JSON.stringify(dark || B.deep)},light='#ffffff',xmldecl=False,svgns=True);print(b.getvalue().decode())`]).toString();
}
module.exports = { ROOT, SITE, B, SIGN, VERSION, esc, bidi, file, fontsCss, qrSvg };
