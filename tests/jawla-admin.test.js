// API d'administration en lecture seule (console jawladev.com) : signature, rejeu, heure, clé absente, contenu limité au contrat. Version PHP uniquement.
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
if (process.env.BOUTIKA_BACKEND !== 'php') { test('API d\'administration : version PHP seulement', { skip: 'BOUTIKA_BACKEND=php' }, () => {}); } else {
  const { creer } = require('./aide');
  const app = creer(); const { call, ok, ctl } = app; const CLE = crypto.randomBytes(36).toString('base64'); const T = {};
  const sig = (cle, method, chemin, t, n, corps) => crypto.createHmac('sha256', cle).update([method, chemin, t, n, crypto.createHash('sha256').update(corps || '').digest('hex')].join('\n')).digest('hex');
  const appel = (chemin, o = {}) => {
    const now = Math.floor(Date.now() / 1000); const t = o.t === undefined ? now : o.t; const n = o.n || crypto.randomBytes(12).toString('hex'); const cle = o.cle === undefined ? CLE : o.cle;
    const headers = { 'x-jd-time': String(t), 'x-jd-nonce': n, 'x-jd-sig': o.sig || sig(CLE, o.method || 'GET', chemin, t, n, '') };
    return ctl({ op: 'jawla', method: o.method || 'GET', path: chemin, headers, body: '', key: cle, now });
  };
  test('préparation : éditeur, deux clients, une démonstration', () => {
    app.setProp('INSTALL_KEY', 'k'); ok(call(null, 'install', 'ed@t.fr', 'editeurpw1', 'Éditeur', 'k'));
    T.ed = ok(call(null, 'login', 'ed@t.fr', 'editeurpw1', 'ADMIN')).token;
    ok(call(T.ed, 'clientCreate', { code: 'ALPHA', nom: 'Superette Alpha', admin_email: 'gerant@alpha.dz', admin_password: 'alphapass12', fin_licence: '2099-12-31' }));
    ok(call(T.ed, 'clientCreate', { code: 'BETA', nom: 'Kiosque Beta', admin_email: 'gerant@beta.dz', admin_password: 'betapass123', statut: 'essai', fin_licence: '2020-01-01' }));
    ok(call(null, 'login', 'gerant@alpha.dz', 'alphapass12', 'ALPHA'));
    ok(call(null, 'login', 'demo', 'demo', ''));
  });
  test('ping et clients : signature correcte -> 200, contenu limité au contrat', () => {
    const p = appel('/jawla-admin/v1/ping'); assert.strictEqual(p.code, 200); assert.deepStrictEqual(p.body, { api: 1, app: 'boutika', version: app.version() });
    const r = appel('/jawla-admin/v1/clients'); assert.strictEqual(r.code, 200);
    assert.deepStrictEqual(Object.keys(r.body).sort(), ['api', 'app', 'clients', 'generated', 'version']);
    assert.deepStrictEqual(r.body.clients.map((c) => c.id).sort(), ['ALPHA', 'BETA'], 'ni la démonstration ni l\'espace de l\'éditeur');
    r.body.clients.forEach((c) => {
      assert.deepStrictEqual(Object.keys(c).sort(), ['contact_email', 'cree', 'derniere_connexion', 'id', 'licence', 'limite_utilisateurs', 'modules', 'nom', 'utilisateurs']);
      assert.deepStrictEqual(Object.keys(c.licence).sort(), ['debut', 'fin', 'statut', 'type']);
    });
    const a = r.body.clients.find((c) => c.id === 'ALPHA'); const b = r.body.clients.find((c) => c.id === 'BETA');
    assert.deepStrictEqual([a.nom, a.contact_email, a.licence.statut, a.licence.fin, a.utilisateurs, a.limite_utilisateurs, a.modules], ['Superette Alpha', 'gerant@alpha.dz', 'actif', '2099-12-31', 1, null, []]);
    assert.match(a.derniere_connexion, /^\d{4}-\d{2}-\d{2}T[\d:]+Z$/); assert.strictEqual(b.derniere_connexion, null);
    assert.deepStrictEqual([b.licence.type, b.licence.statut], ['essai', 'expire'], 'statut réel : licence échue');
    ok(call(T.ed, 'clientUpdate', 'ALPHA', { statut: 'suspendu' })); assert.strictEqual(appel('/jawla-admin/v1/clients').body.clients.find((c) => c.id === 'ALPHA').licence.statut, 'suspendu');
    ok(call(T.ed, 'clientUpdate', 'ALPHA', { statut: 'actif' }));
    const txt = JSON.stringify(r.body); assert.ok(!/hash|salt|password|token|alphapass/i.test(txt), 'aucun secret dans la réponse');
  });
  test('refus sans détail : mauvaise signature, heure périmée, nonce rejoué, nonce mal formé, clé absente ou courte', () => {
    const chemin = '/jawla-admin/v1/clients'; const refus = (r, code) => { assert.strictEqual(r.code, code); assert.deepStrictEqual(r.body, { ok: false }); };
    refus(appel(chemin, { sig: 'a'.repeat(64) }), 401);
    refus(appel(chemin, { t: Math.floor(Date.now() / 1000) - 200 }), 401);
    refus(appel(chemin, { n: 'xyz' }), 401);
    const n = crypto.randomBytes(12).toString('hex'); assert.strictEqual(appel(chemin, { n }).code, 200); refus(appel(chemin, { n }), 401);
    refus(appel(chemin, { cle: '' }), 503); refus(appel(chemin, { cle: 'trop-courte' }), 503);
    assert.strictEqual(appel('/jawla-admin/v1/autre').code, 404);
    assert.strictEqual(appel(chemin, { method: 'POST' }).code, 405);
  });
  test('journal des appels (sans clé) et limite de 30 appels par minute', () => {
    const l = ctl({ op: 'jawlaLog' }); assert.ok(l.length > 5 && l.every((e) => e.length === 3), 'date, chemin, résultat'); assert.ok(!JSON.stringify(l).includes(CLE));
    app.clearLimits(); let dernier; for (let i = 0; i < 32; i += 1) dernier = appel('/jawla-admin/v1/ping'); assert.strictEqual(dernier.code, 429); app.clearLimits();
  });
  test('le compte suprême fonctionne comme avant', () => {
    const me = ok(call(T.ed, 'me')); assert.strictEqual(me.owner, true); assert.ok(ok(call(T.ed, 'clients')).clients.length >= 3);
    assert.strictEqual(ok(call(null, 'login', 'ed@t.fr', 'editeurpw1', 'ADMIN')).user.role, 'admin');
  });
}
