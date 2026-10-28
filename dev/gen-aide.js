// Génère web/aide-data.js (guides de l'aide intégrée) depuis kit/aide.json — source unique, aussi utilisée par le manuel PDF et la présentation.
// Usage : node dev/gen-aide.js      (un test vérifie que le fichier généré est à jour)
'use strict';
const fs = require('node:fs'); const path = require('node:path');
const SRC = path.join(__dirname, '..', 'kit', 'aide.json'); const OUT = path.join(__dirname, '..', 'web', 'aide-data.js');
function source() { return JSON.parse(fs.readFileSync(SRC, 'utf8')); }
function contenu(d) {
  for (const [role, topics] of Object.entries(d.roles)) for (const tp of topics) for (const x of [tp.t, ...tp.steps]) if (!Array.isArray(x) || x.length !== 3 || x.some((s) => !String(s).trim())) throw new Error('Triplet [français, arabe, anglais] incomplet : ' + role + '/' + tp.id);
  return '/* Généré par dev/gen-aide.js depuis kit/aide.json — ne pas modifier à la main. Triplets : [français, arabe, anglais]. */\nwindow.AIDE = ' + JSON.stringify({ roles: d.roles }).replace(/</g, '\\u003c') + ';\n';
}
if (require.main === module) { fs.writeFileSync(OUT, contenu(source())); console.log('web/aide-data.js généré'); }
module.exports = { source, contenu, OUT };
