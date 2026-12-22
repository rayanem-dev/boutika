// Génère web/naim-kb.json (base de connaissances de l'assistant Naïm, https://naim.jawladev.com/) depuis kit/aide.json — source unique
// (aide intégrée) ; jamais recopié à la main. Même « version » que web/version.json. Contrat : docs/CONTRAT-NAIM-KB.md (dépôt rayanem-dev/naim).
// Usage : node dev/gen-naim.js   (appelé aussi par node dev/gen-nouveautes.js ; un test vérifie que le fichier est à jour)
'use strict';
const fs = require('node:fs'); const path = require('node:path');
const RACINE = path.join(__dirname, '..'); const OUT = path.join(RACINE, 'web', 'naim-kb.json');
const LANGUES = ['fr', 'ar', 'en']; const SITE = 'https://boutika.jawladev.com/';
const PROFIL = { admin: ['responsable', ['gérant', 'المدير', 'manager']], agent: ['utilisateur', ['vendeur', 'البائع', 'seller']], livreur: ['utilisateur', ['livreur', 'الموزّع', 'delivery']] };
function generer() {
  const aide = JSON.parse(fs.readFileSync(path.join(RACINE, 'kit', 'aide.json'), 'utf8'));
  const version = JSON.parse(fs.readFileSync(path.join(RACINE, 'web', 'version.json'), 'utf8')).version; const passages = [];
  for (const [role, topics] of Object.entries(aide.roles)) {
    const [audience, noms] = PROFIL[role]; if (!audience) throw new Error('profil inconnu : ' + role);
    for (const tp of topics) LANGUES.forEach((langue, i) => {
      const li = { fr: 0, ar: 1, en: 2 }[langue]; const texte = tp.steps.map((s, k) => (k + 1) + '. ' + s[li].trim()).join(' ');
      passages.push({ id: 'aide-' + tp.id, langue, titre: tp.t[li].trim() + ' (' + noms[li] + ')', texte, url: SITE + '#/aide?s=' + tp.id, audience });
    });
  }
  return JSON.stringify({ schema: 1, appli: 'boutika', version, passages }) + '\n';
}
if (require.main === module) { fs.writeFileSync(OUT, generer()); console.log('web/naim-kb.json généré'); }
module.exports = { generer, OUT };
