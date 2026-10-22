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
  [['basdepage/basdepage.js', 'web/lib/basdepage.js'], ['boutoninstaller/boutoninstaller.js', 'web/lib/boutoninstaller.js'], ['boutoninstaller/sw.js', 'web/sw.js'], ['blocversion/blocversion.js', 'web/lib/blocversion.js']].forEach(([a, b]) => assert.strictEqual(fs.readFileSync(path.join(racine, b), 'utf8'), fs.readFileSync(path.join(lib, a), 'utf8'), b));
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
