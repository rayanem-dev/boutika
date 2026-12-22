// Démonstration en un clic (version PHP uniquement) : demo / demo, trois profils, données du jour, remise à zéro.
const test = require('node:test');
const assert = require('node:assert');
if (process.env.BOUTIKA_BACKEND !== 'php') { test('démo en un clic : version PHP seulement', { skip: 'BOUTIKA_BACKEND=php' }, () => {}); } else {
  const { creer } = require('./aide');
  const app = creer(); const { call, ok, fail } = app;
  test('demo / demo : gérant, vendeur, livreur ; données du jour ; mauvais mot de passe refusé', () => {
    app.setProp('INSTALL_KEY', 'k'); ok(call(null, 'install', 'ed@t.fr', 'editeurpw1', 'Éditeur', 'k'));
    assert.strictEqual(ok(call(null, 'appInfo')).demo, true);
    const g = ok(call(null, 'login', 'demo', 'demo', ''));
    assert.strictEqual(g.user.role, 'admin');
    assert.strictEqual(ok(call(null, 'login', 'demo-vendeur', 'demo', '')).user.role, 'agent');
    assert.strictEqual(ok(call(null, 'login', 'demo-livreur', 'demo', '')).user.role, 'livreur');
    assert.ok(ok(call(g.token, 'dashboard')).mois.ventes > 20);
    assert.ok(ok(call(g.token, 'livraisons', {})) !== null);
    fail(call(null, 'login', 'demo', 'autre', ''), /incorrect|requis/);
  });
  test('plus de demande d\'essai publique : « prospect » est refusé (RPC et GET), aucune fiche créée', () => {
    fail(call(null, 'prospect', { societe: 'Robot', nom: 'N', email: 'r@r.fr' }), /inconnue/);
    const b64 = Buffer.from(JSON.stringify({ societe: 'Robot', email: 'r@r.fr' })).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
    assert.strictEqual(app.get({ prospect: b64 }).ok, false);
  });
}
