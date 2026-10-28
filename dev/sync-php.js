// Génère php/src/modeles.json et php/src/changelog.json à partir des sources Apps Script (une seule source de vérité).
// Usage : node dev/sync-php.js        (un test vérifie que les fichiers générés sont à jour)
'use strict';
const fs = require('node:fs'); const path = require('node:path');
const { loadApp } = require('./load');
function generer() {
  const app = loadApp();
  const modeles = JSON.parse(app.run('JSON.stringify(Setup.MODELES)'));
  const changelog = JSON.parse(app.run('JSON.stringify(CHANGELOG)'));
  return { modeles: JSON.stringify(modeles, null, 1) + '\n', changelog: JSON.stringify(changelog, null, 1) + '\n' };
}
if (require.main === module) {
  const g = generer(); const d = path.join(__dirname, '..', 'php', 'src');
  fs.writeFileSync(path.join(d, 'modeles.json'), g.modeles); fs.writeFileSync(path.join(d, 'changelog.json'), g.changelog);
  console.log('php/src/modeles.json et changelog.json générés');
}
module.exports = { generer };
