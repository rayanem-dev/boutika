const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'); const path = require('node:path'); const vm = require('node:vm');
const { loadApp } = require('../dev/load');
const racine = path.join(__dirname, '..');

test('la version du site (version.json) est celle du serveur (CFG.VERSION) et du manifeste', () => {
  const v = JSON.parse(fs.readFileSync(path.join(racine, 'web', 'version.json'), 'utf8')).version;
  assert.strictEqual(v, loadApp().run('CFG.VERSION'));
  assert.strictEqual(v, JSON.parse(fs.readFileSync(path.join(racine, 'package.json'), 'utf8')).version);
  assert.strictEqual(loadApp().run('CHANGELOG[0].v'), v, 'la première entrée des nouveautés est la version courante');
});

test('tous les messages d\'erreur du serveur sont traduits en anglais et en arabe', () => {
  const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(racine, 'web', 'i18n.js'), 'utf8'), ctx);
  const dict = ctx.window.I18N; const manquants = [];
  ['Agents', 'Auth', 'Catalogue', 'Stock', 'Ventes', 'Livraison', 'Clientele', 'Achats', 'Depenses', 'Rapports', 'Params', 'Main'].forEach((f) => {
    const src = fs.readFileSync(path.join(racine, 'serveur', f + '.gs'), 'utf8'); const re = /httpErr_\('((?:[^'\\]|\\.)*)'/g; let m;
    while ((m = re.exec(src))) { const t = m[1].replace(/\\'/g, "'"); ['en', 'ar'].forEach((l) => { if (!dict[l][t]) manquants.push(l + ' : ' + t); }); }
  });
  assert.deepStrictEqual(manquants, []);
});

test('l\'anglais et l\'arabe ont exactement les mêmes clés', () => {
  const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(racine, 'web', 'i18n.js'), 'utf8'), ctx);
  assert.deepStrictEqual(Object.keys(ctx.window.I18N.en).sort(), Object.keys(ctx.window.I18N.ar).sort());
  Object.keys(ctx.window.I18N.ar).forEach((k) => assert.ok(ctx.window.I18N.ar[k] && ctx.window.I18N.en[k], 'traduction vide : ' + k));
  const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');
  Object.keys(ctx.window.I18N.en).forEach((k) => { assert.strictEqual(vars(ctx.window.I18N.en[k]), vars(k), 'variables différentes (en) : ' + k); assert.strictEqual(vars(ctx.window.I18N.ar[k]), vars(k), 'variables différentes (ar) : ' + k); });
});

test('les briques de lib sont recopiées telles quelles (seule la marque change)', { skip: !fs.existsSync('/home/user/lib') }, () => {
  const lib = '/home/user/lib'; const marque = (s) => s.replace(/Sijil/g, 'Boutika').replace(/classeur vierge/g, 'espace vierge');
  [['comptespreme/serveur/Tenants.gs', 'serveur/Tenants.gs'], ['comptespreme/serveur/Prospects.gs', 'serveur/Prospects.gs'], ['comptespreme/interface/comptespreme.js', 'web/lib/comptespreme.js']].forEach(([a, b]) => assert.strictEqual(fs.readFileSync(path.join(racine, b), 'utf8'), marque(fs.readFileSync(path.join(lib, a), 'utf8')), b));
  [['basdepage/basdepage.js', 'web/lib/basdepage.js'], ['boutoninstaller/boutoninstaller.js', 'web/lib/boutoninstaller.js'], ['boutoninstaller/sw.js', 'web/sw.js'], ['blocversion/blocversion.js', 'web/lib/blocversion.js'], ['naim/naim.js', 'web/lib/naim.js'], ['themedynamique/themedynamique.js', 'web/lib/themedynamique.js'], ['themedynamique/themedynamique.css', 'web/lib/themedynamique.css']].forEach(([a, b]) => assert.strictEqual(fs.readFileSync(path.join(racine, b), 'utf8'), fs.readFileSync(path.join(lib, a), 'utf8'), b));
  assert.match(fs.readFileSync(path.join(racine, 'serveur', 'Tenants.gs'), 'utf8'), /requireOwner\(user\)/);
});

test('le service worker ne met rien en cache (règle de boutoninstaller)', () => {
  assert.doesNotMatch(fs.readFileSync(path.join(racine, 'web', 'sw.js'), 'utf8'), /caches\./);
});

test('les fichiers du serveur se chargent dans n\'importe quel ordre (Apps Script les charge par ordre alphabétique)', () => {
  const { creerEnv } = require('../dev/mock'); const env = creerEnv(); const ctx = vm.createContext(Object.assign({ console }, env.globals));
  fs.readdirSync(path.join(racine, 'serveur')).filter((f) => f.endsWith('.gs')).sort().forEach((f) => vm.runInContext(fs.readFileSync(path.join(racine, 'serveur', f), 'utf8'), ctx, { filename: f }));
  assert.strictEqual(ctx.rpc(null, 'appInfo', []).ok, true);
  assert.strictEqual(vm.runInContext('typeof doGet + typeof doPost + typeof rpc', ctx), 'functionfunctionfunction');
});

test('version PHP : même numéro, mêmes fonctions et mêmes droits que la version Apps Script, fichiers générés à jour', () => {
  const php = fs.readFileSync(path.join(racine, 'php', 'src', 'Cfg.php'), 'utf8'); assert.strictEqual(/VERSION = '([\d.]+)'/.exec(php)[1], loadApp().run('CFG.VERSION'));
  const { generer } = require('../dev/sync-php'); const g = generer();
  assert.strictEqual(fs.readFileSync(path.join(racine, 'php', 'src', 'modeles.json'), 'utf8'), g.modeles, 'php/src/modeles.json périmé : node dev/sync-php.js');
  assert.strictEqual(fs.readFileSync(path.join(racine, 'php', 'src', 'changelog.json'), 'utf8'), g.changelog, 'php/src/changelog.json périmé : node dev/sync-php.js');
  const gs = fs.readFileSync(path.join(racine, 'serveur', 'Main.gs'), 'utf8'); const pm = fs.readFileSync(path.join(racine, 'php', 'src', 'Main.php'), 'utf8');
  const roles = { 'STAFF_': 'S', 'VENTE_': 'V', 'TOUS_': 'T', "['admin']": 'A' }; const a = {}; const b = {};
  for (const m of gs.matchAll(/^\s+(\w+): \{ roles: (STAFF_|VENTE_|TOUS_|\['admin'\]|\[[^\]]*\])(,\s*write: true)?/gm)) a[m[1]] = [roles[m[2]] || '?', !!m[3]];
  for (const m of pm.matchAll(/^\s+'(\w+)' => \[\$([SVTA]),.*?(, true\])?,?$/gm)) b[m[1]] = [m[2], !!m[3]];
  const PHP_SEULEMENT = /^(backup|shopBackup)(State|Create|Download|Delete|Restore)$/;   // Apps Script est gelé (25/11/2026) : les sauvegardes multisites n'existent que côté PHP
  Object.keys(b).filter((k) => PHP_SEULEMENT.test(k)).forEach((k) => delete b[k]);
  assert.deepStrictEqual(Object.keys(b).sort(), Object.keys(a).sort(), 'mêmes fonctions exposées');
  Object.keys(a).filter((k) => k !== 'changelogMoi').forEach((k) => assert.deepStrictEqual(b[k], a[k], 'droits ou écriture différents : ' + k));
});

test('tous les messages d\'erreur de la version PHP sont traduits en anglais et en arabe', () => {
  const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(racine, 'web', 'i18n.js'), 'utf8'), ctx); const dict = ctx.window.I18N; const manquants = [];
  ['Agents', 'Auth', 'Catalogue', 'Stock', 'Ventes', 'Livraison', 'Clientele', 'Achats', 'Depenses', 'Rapports', 'Params', 'Main'].forEach((f) => {
    const src = fs.readFileSync(path.join(racine, 'php', 'src', f + '.php'), 'utf8'); const re = /httpErr_\((?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g; let m;
    while ((m = re.exec(src))) { const t = (m[1] !== undefined ? m[1].replace(/\\'/g, "'") : m[2].replace(/\\"/g, '"')); if (/\$/.test(t)) continue; ['en', 'ar'].forEach((l) => { if (!dict[l][t]) manquants.push(l + ' : ' + t); }); }
  });
  assert.deepStrictEqual(manquants, []);
});

test('aide intégrée : guides complets en trois langues, captures présentes, fichier généré à jour', () => {
  const d = JSON.parse(fs.readFileSync(path.join(racine, 'kit', 'aide.json'), 'utf8')); const gen = require('../dev/gen-aide');
  assert.strictEqual(fs.readFileSync(gen.OUT, 'utf8'), gen.contenu(d), 'web/aide-data.js périmé : node dev/gen-aide.js');
  assert.deepStrictEqual(Object.keys(d.roles).sort(), ['admin', 'agent', 'livreur']);
  assert.ok(!/Console éditeur|Pour l.éditeur|ADMIN/.test(JSON.stringify(d)), 'aucun guide éditeur dans l\'aide publique');
  const manquantes = [];
  Object.values(d.roles).forEach((topics) => topics.forEach((tp) => { assert.ok(tp.steps.length >= 3, 'trop peu d\'étapes : ' + tp.id); tp.img.forEach((n) => ['fr', 'ar', 'en'].forEach((l) => { if (!fs.existsSync(path.join(racine, 'web', 'aide', l, n + '.webp'))) manquantes.push(l + '/' + n); })); }));
  assert.deepStrictEqual(manquantes, [], 'captures manquantes : node dev/kit-shots.js <langue> puis python3 -I kit/gen-aide-images.py');
  const ids = Object.values(d.roles).flat().map((t) => t.id); assert.strictEqual(new Set(ids).size, ids.length, 'identifiants de sujets uniques');
});

test('nouveautes.json (vitrine) : à jour, même version que version.json, trois langues, 1 à 2 phrases, 20 versions au plus', () => {
  const f = path.join(racine, 'web', 'nouveautes.json'); const n = JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.strictEqual(fs.readFileSync(f, 'utf8'), require('../dev/gen-nouveautes').generer(), 'node dev/gen-nouveautes.js');
  assert.strictEqual(n.versions[0].version, JSON.parse(fs.readFileSync(path.join(racine, 'web', 'version.json'), 'utf8')).version);
  assert.ok(n.versions.length >= 1 && n.versions.length <= 20);
  n.versions.forEach((v) => { assert.match(v.date, /^\d{4}-\d{2}-\d{2}$/); ['fr', 'en', 'ar'].forEach((l) => { assert.ok(v[l].length >= 1 && v[l].length <= 2); v[l].forEach((x) => assert.ok(!/éditeur|console|sécurité|serveur|base de données|\bclé\b|\bAPI\b|HMAC/i.test(x), 'pas de détail technique : ' + x)); }); });
});

test('cœur des sauvegardes : copie exacte de la brique commune (lib)', { skip: !fs.existsSync('/home/user/lib/sauvegardes/serveur/Sauvegardes.php') }, () => {
  assert.strictEqual(fs.readFileSync(path.join(racine, 'php', 'src', 'Sauvegardes.php'), 'utf8'), fs.readFileSync('/home/user/lib/sauvegardes/serveur/Sauvegardes.php', 'utf8'));
});

test('naim-kb.json (assistant Naïm) : généré depuis l\'aide, même version que version.json, contrat respecté, rien de confidentiel', () => {
  const f = path.join(racine, 'web', 'naim-kb.json'); const txt = fs.readFileSync(f, 'utf8');
  assert.strictEqual(txt, require('../dev/gen-naim').generer(), 'web/naim-kb.json périmé : node dev/gen-nouveautes.js');
  const kb = JSON.parse(txt); assert.strictEqual(kb.schema, 1); assert.strictEqual(kb.appli, 'boutika');
  assert.strictEqual(kb.version, JSON.parse(fs.readFileSync(path.join(racine, 'web', 'version.json'), 'utf8')).version);
  assert.ok(kb.passages.length > 0 && kb.passages.length <= 600 && Buffer.byteLength(txt) <= 400 * 1024);
  const ids = {}; kb.passages.forEach((p) => {
    assert.ok(['fr', 'en', 'ar'].includes(p.langue) && ['utilisateur', 'responsable'].includes(p.audience), p.id);
    assert.ok(p.titre.length >= 3 && p.titre.length <= 120 && p.texte.length >= 40 && p.texte.length <= 1200, p.id);
    assert.ok(/^https:\/\/boutika\.jawladev\.com\//.test(p.url), p.url);
    assert.ok(!/@|github|raw\.githubusercontent|https?:\/\/(?!boutika\.jawladev\.com)|\b0[5-7][\d ]{8,}|éditeur|console|compte suprême|ADMIN\b|api\.php|token|jeton/i.test(p.titre + ' ' + p.texte), 'contenu interdit : ' + p.id + ' ' + p.langue);
    (ids[p.id] = ids[p.id] || new Set()).add(p.langue);
  });
  Object.entries(ids).forEach(([id, l]) => assert.deepStrictEqual([...l].sort(), ['ar', 'en', 'fr'], 'id présent dans les trois langues : ' + id));
});
