// Génère web/nouveautes.json (notes de version publiques lues par la vitrine) à partir de CHANGELOG (champ « pub » : fr / en / ar).
// Usage : node dev/gen-nouveautes.js [--check]   (--check : échoue si le fichier n'est pas à jour)
const fs = require('fs'); const path = require('path');
const { loadApp } = require('./load');
const MAX = 20;
function generer() {
  const app = loadApp(); const log = JSON.parse(app.run('JSON.stringify(CHANGELOG)'));
  const versions = log.slice(0, MAX).map((e) => {
    if (!e.pub || !['fr', 'en', 'ar'].every((l) => Array.isArray(e.pub[l]) && e.pub[l].length >= 1 && e.pub[l].length <= 2)) throw new Error('CHANGELOG ' + e.v + ' : « pub » doit avoir 1 ou 2 phrases en fr, en et ar');
    return { version: e.v, date: e.date, fr: e.pub.fr, en: e.pub.en, ar: e.pub.ar };
  });
  return JSON.stringify({ versions }, null, 1) + '\n';
}
if (require.main === module) {
  const f = path.join(__dirname, '..', 'web', 'nouveautes.json'); const txt = generer();
  if (process.argv.includes('--check')) { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== txt) { console.error('web/nouveautes.json n\'est pas à jour : node dev/gen-nouveautes.js'); process.exit(1); } } else { fs.writeFileSync(f, txt); console.log('web/nouveautes.json généré'); const nk = require('./gen-naim'); fs.writeFileSync(nk.OUT, nk.generer()); console.log('web/naim-kb.json généré'); }
}
module.exports = { generer };
