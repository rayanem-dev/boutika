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
    const corps = o.corps === undefined ? '' : (typeof o.corps === 'string' ? o.corps : JSON.stringify(o.corps));
    const headers = { 'x-jd-time': String(t), 'x-jd-nonce': n, 'x-jd-sig': o.sig || sig(CLE, o.method || 'GET', chemin, t, n, corps) };
    if (o.idem !== undefined) headers['x-jd-idem'] = o.idem;
    return ctl({ op: 'jawla', method: o.method || 'GET', path: chemin, headers, body: corps, key: cle, now });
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
  const idem = () => crypto.randomBytes(16).toString('hex');
  const act = (chemin, corps, id = idem()) => appel('/jawla-admin/v1/' + chemin, { method: 'POST', corps, idem: id });
  const fiche = (id) => appel('/jawla-admin/v1/clients').body.clients.find((c) => c.id === id);
  test('actions : en-tête d\'idempotence, corps invalide, client inconnu', () => {
    assert.deepStrictEqual(appel('/jawla-admin/v1/licence', { method: 'POST', corps: { id: 'ALPHA', action: 'suspendre' } }).body, { ok: false, err: 'idem' });
    assert.strictEqual(appel('/jawla-admin/v1/licence', { method: 'POST', corps: {}, idem: 'zz' }).code, 400);
    assert.deepStrictEqual(act('licence', 'pas du json'), { code: 400, body: { ok: false, err: 'corps' } });
    assert.strictEqual(act('licence', { action: 'fin' }).code, 400);
    assert.deepStrictEqual(act('licence', { id: 'NOPE', action: 'suspendre' }), { code: 404, body: { ok: false, err: 'client' } });
    assert.strictEqual(act('licence', { id: 'ADMIN', action: 'suspendre' }).code, 404, 'jamais l\'espace de l\'éditeur');
    assert.strictEqual(act('licence', { id: 'DEMO', action: 'suspendre' }).code, 404);
    assert.strictEqual(appel('/jawla-admin/v1/licence').code, 405);
  });
  test('actions : prolonger, fin, suspendre, réactiver, convertir ; rien ne touche les autres clients', () => {
    const avant = fiche('ALPHA'); const b0 = fiche('BETA');
    assert.strictEqual(act('licence', { id: 'ALPHA', action: 'prolonger', jours: 0 }).code, 422);
    const p = act('licence', { id: 'ALPHA', action: 'prolonger', jours: 30 }); assert.strictEqual(p.code, 200); assert.strictEqual(p.body.ok, true);
    assert.ok(p.body.client.licence.fin > avant.licence.fin && p.body.client.id === 'ALPHA');
    assert.strictEqual(act('licence', { id: 'ALPHA', action: 'fin', date: '2031-02-30' }).code, 422);
    assert.strictEqual(act('licence', { id: 'ALPHA', action: 'fin', date: '2031-06-30' }).body.client.licence.fin, '2031-06-30');
    assert.strictEqual(act('licence', { id: 'ALPHA', action: 'reactiver' }).code, 409);
    assert.strictEqual(act('licence', { id: 'ALPHA', action: 'suspendre' }).body.client.licence.statut, 'suspendu');
    assert.strictEqual(act('licence', { id: 'ALPHA', action: 'suspendre' }).code, 409);
    assert.strictEqual(act('licence', { id: 'ALPHA', action: 'reactiver' }).body.client.licence.statut, 'actif');
    assert.strictEqual(act('licence', { id: 'ALPHA', action: 'convertir', type: 'annuel', fin: '2032-01-01' }).code, 409, 'déjà payant');
    assert.strictEqual(act('licence', { id: 'BETA', action: 'convertir', type: 'gratuit', fin: '2032-01-01' }).code, 422);
    assert.strictEqual(act('licence', { id: 'BETA', action: 'convertir', type: 'annuel', fin: '2020-01-01' }).code, 422);
    const c = act('licence', { id: 'BETA', action: 'convertir', type: 'annuel', fin: '2099-01-01', limite_utilisateurs: 5 }); assert.strictEqual(c.code, 200);
    assert.deepStrictEqual([c.body.client.licence.type, c.body.client.licence.statut, c.body.client.limite_utilisateurs], ['annuel', 'actif', 5]);
    assert.strictEqual(act('licence', { id: 'ALPHA', action: 'inconnue' }).code, 422);
    assert.deepStrictEqual(fiche('ALPHA').utilisateurs, avant.utilisateurs); assert.notDeepStrictEqual(fiche('BETA'), b0);
  });
  test('actions : une action déjà vue renvoie le même résultat sans rien refaire', () => {
    const id = idem(); const fin0 = fiche('ALPHA').licence.fin;
    const a = act('licence', { id: 'ALPHA', action: 'prolonger', jours: 10 }, id); const b = act('licence', { id: 'ALPHA', action: 'prolonger', jours: 10 }, id);
    assert.deepStrictEqual(b, a); assert.ok(a.body.client.licence.fin > fin0); assert.strictEqual(fiche('ALPHA').licence.fin, a.body.client.licence.fin, 'prolongé une seule fois');
    const s = idem(); act('licence', { id: 'ALPHA', action: 'suspendre' }, s); assert.strictEqual(act('licence', { id: 'ALPHA', action: 'suspendre' }, s).code, 200, 'rejeu = même réponse, pas 409');
    act('licence', { id: 'ALPHA', action: 'reactiver' });
  });
  test('évaluation : espace créé, invitation par e-mail, aucun mot de passe dans la réponse, rejeu sans doublon', () => {
    app.clearLimits();
    assert.strictEqual(act('evaluation', { nom: '', contact_email: 'a@b.dz', jours: 14 }).code, 422);
    assert.strictEqual(act('evaluation', { nom: 'X', contact_email: 'pas-un-mail', jours: 14 }).code, 422);
    assert.strictEqual(act('evaluation', { nom: 'X', contact_email: 'a@b.dz', jours: 400 }).code, 422);
    assert.strictEqual(act('evaluation', { nom: 'X' }).code, 400);
    const id = idem(); const corps = { nom: 'Épicerie Zéphyr', contact_email: 'zephyr@essai.dz', jours: 14 };
    const r = act('evaluation', corps, id); assert.strictEqual(r.code, 200, JSON.stringify(r.body));
    const c = r.body.client; assert.strictEqual(c.licence.type, 'essai'); assert.strictEqual(c.licence.statut, 'essai'); assert.strictEqual(c.contact_email, 'zephyr@essai.dz'); assert.strictEqual(c.utilisateurs, 1);
    assert.ok(!/pass|hash|token|mot_de/i.test(JSON.stringify(r.body)), 'pas de secret dans la réponse');
    assert.deepStrictEqual(act('evaluation', corps, id), r); assert.strictEqual(appel('/jawla-admin/v1/clients').body.clients.filter((x) => x.nom === corps.nom).length, 1);
    const mails = ctl({ op: 'mails' }).filter((m) => m.to === 'zephyr@essai.dz'); assert.strictEqual(mails.length, 1, 'un seul e-mail malgré le rejeu');
    const lien = mails[0].body.match(/#\/invitation\/([a-f0-9]{48})/); assert.ok(lien, 'lien pour choisir le mot de passe'); assert.ok(/^https:\/\//.test(mails[0].body.match(/https:\S+/)[0]));
    assert.ok(!/mot de passe provisoire/i.test(mails[0].body));
    assert.throws(() => ok(call(null, 'login', 'zephyr@essai.dz', 'nimporte', c.id)));
    const info = ok(call(null, 'invitationInfo', lien[1])); assert.strictEqual(info.nom, corps.nom);
    assert.throws(() => ok(call(null, 'invitationAccepter', lien[1], 'court')));
    const s = ok(call(null, 'invitationAccepter', lien[1], 'motdepasse-choisi')); assert.ok(s.token);
    assert.throws(() => ok(call(null, 'invitationAccepter', lien[1], 'autremotdepasse')), 'lien à usage unique');
    assert.ok(ok(call(null, 'login', 'zephyr@essai.dz', 'motdepasse-choisi', c.id)).token);
    assert.throws(() => ok(call(null, 'invitationInfo', 'f'.repeat(48))));
  });
  test('journal des actions : date, action, client, idem', () => {
    const l = ctl({ op: 'jawlaActions' }); assert.ok(l.length >= 10 && l.every((e) => e.length === 5)); assert.ok(l.some((e) => e[1] === 'evaluation') && l.some((e) => e[1] === 'prolonger' && e[2] === 'ALPHA'));
    assert.ok(!JSON.stringify(l).includes(CLE));
  });
  test('le compte suprême fonctionne comme avant', () => {
    const me = ok(call(T.ed, 'me')); assert.strictEqual(me.owner, true); assert.ok(ok(call(T.ed, 'clients')).clients.length >= 3);
    assert.strictEqual(ok(call(null, 'login', 'ed@t.fr', 'editeurpw1', 'ADMIN')).user.role, 'admin');
  });
}
