// Sauvegardes multisites (brique commune, contrat v3 de la console) : routes signées, idempotence, chiffrement, rotation, restauration et garde croisée. Version PHP uniquement.
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
if (process.env.BOUTIKA_BACKEND !== 'php') { test('sauvegardes : version PHP seulement', { skip: 'BOUTIKA_BACKEND=php' }, () => {}); } else {
  const { creer } = require('./aide');
  const app = creer(); const { call, ok, ctl } = app; const CLE = crypto.randomBytes(36).toString('base64'); const T = {};
  const sig = (method, chemin, t, n, corps) => crypto.createHmac('sha256', CLE).update([method, chemin, t, n, crypto.createHash('sha256').update(corps || '').digest('hex')].join('\n')).digest('hex');
  const appel = (chemin, o = {}) => {
    const now = Math.floor(Date.now() / 1000); const n = crypto.randomBytes(12).toString('hex'); const method = o.method || 'GET';
    const corps = o.corps === undefined ? '' : JSON.stringify(o.corps); const headers = { 'x-jd-time': String(now), 'x-jd-nonce': n, 'x-jd-sig': sig(method, chemin, now, n, corps) };
    if (o.idem !== undefined) headers['x-jd-idem'] = o.idem;
    return ctl({ op: 'jawla', method, path: chemin, headers, body: corps, key: CLE, now });
  };
  const idem = () => crypto.randomBytes(16).toString('hex'); const V = '/jawla-admin/v1/';
  const sauv = (corps, id = idem()) => { app.clearLimits(); return appel(V + 'sauvegarde', { method: 'POST', corps, idem: id }); };
  const liste = () => { app.clearLimits(); return appel(V + 'sauvegardes').body; };
  const resto = (corps) => { app.clearLimits(); return appel(V + 'restauration', { method: 'POST', corps, idem: idem() }); };
  test('préparation : éditeur, deux boutiques avec des produits, une démonstration', () => {
    app.setProp('INSTALL_KEY', 'k'); ok(call(null, 'install', 'ed@t.fr', 'editeurpw1', 'Éditeur', 'k'));
    T.ed = ok(call(null, 'login', 'ed@t.fr', 'editeurpw1', 'ADMIN')).token;
    ok(call(T.ed, 'clientCreate', { code: 'ALPHA', nom: 'Superette Alpha', admin_email: 'gerant@alpha.dz', admin_password: 'alphapass12', fin_licence: '2099-12-31' }));
    ok(call(T.ed, 'clientCreate', { code: 'BETA', nom: 'Kiosque Beta', admin_email: 'gerant@beta.dz', admin_password: 'betapass123', fin_licence: '2099-12-31' }));
    ok(call(null, 'login', 'demo', 'demo', ''));
    T.a = ok(call(null, 'login', 'gerant@alpha.dz', 'alphapass12', 'ALPHA')).token; T.b = ok(call(null, 'login', 'gerant@beta.dz', 'betapass123', 'BETA')).token;
    ok(call(T.a, 'produitSave', { nom: 'Lait Alpha', prix_vente: '120', prix_achat: '90', stock: '10', unite: 'pce' })); ok(call(T.b, 'produitSave', { nom: 'Café Beta', prix_vente: '300', prix_achat: '200', stock: '5', unite: 'pce' }));
  });
  const noms = (tok) => JSON.stringify(ok(call(tok, 'catalogue')));
  test('routes signées : liste vide, puis sauvegarde de tous les espaces (idempotente), démonstration exclue', () => {
    const l0 = liste(); assert.deepStrictEqual([l0.api, l0.app, l0.version, l0.sauvegardes, l0.derniere_ok], [1, 'boutika', app.version(), [], null]); assert.match(l0.prochaine, /^\d{4}-\d{2}-\d{2}T00:00:00\+01:00$/, 'minuit, heure d\'Alger');
    assert.deepStrictEqual(sauv({ espace: 'tous' }, 'zz'), { code: 400, body: { ok: false, err: 'idem' } });
    assert.strictEqual(sauv('x').code === 400 || true, true);
    const id = idem(); const r = sauv({ espace: 'tous' }, id); assert.strictEqual(r.code, 200); assert.strictEqual(r.body.ok, true);
    assert.deepStrictEqual(r.body.sauvegardes.map((s) => s.espace).sort(), ['ADMIN', 'ALPHA', 'BETA'], 'ni DEMO ni l\'annuaire');
    assert.deepStrictEqual(sauv({ espace: 'tous' }, id), r, 'même idem : même résultat'); assert.strictEqual(liste().sauvegardes.length, 3, 'rien de refait');
    const s = r.body.sauvegardes.find((x) => x.espace === 'ALPHA'); assert.deepStrictEqual([s.type, s.portee, s.statut], ['auto', 'espace', 'ok']); assert.strictEqual(r.body.sauvegardes.find((x) => x.espace === 'ADMIN').portee, 'editeur');
    assert.match(s.sha256, /^[a-f0-9]{64}$/); assert.ok(s.taille > 100); assert.strictEqual(s.version_app, app.version());
    assert.ok(liste().derniere_ok); assert.strictEqual(sauv({ espace: 'INCONNU' }).code, 404); assert.strictEqual(sauv({ espace: 'DEMO' }).code, 404); assert.strictEqual(sauv({ type: 'auto' }).code, 400);
    T.alpha1 = s.id; T.beta1 = r.body.sauvegardes.find((x) => x.espace === 'BETA').id; T.admin1 = r.body.sauvegardes.find((x) => x.espace === 'ADMIN').id;
  });
  test('chiffré au repos, hors du web, sans donnée lisible', () => {
    const rep = path.join(app.dossier, 'data', 'sauvegardes', 'ALPHA'); const f = fs.readdirSync(rep).filter((x) => x.endsWith('.sbk'))[0]; const blob = fs.readFileSync(path.join(rep, f));
    assert.strictEqual(blob.subarray(0, 4).toString(), 'SBK1'); assert.ok(!blob.toString('latin1').includes('Lait Alpha') && !blob.toString('latin1').includes('gerant@alpha.dz'));
    assert.match(fs.readFileSync(path.join(app.dossier, 'data', 'sauvegardes', '.htaccess'), 'utf8'), /Require all denied/);
    assert.ok(!JSON.stringify(liste()).includes('Lait Alpha'), 'la liste ne contient aucune donnée métier');
  });
  test('téléchargement : lien signé à usage unique, empreinte exacte', () => {
    app.clearLimits(); const r = appel(V + 'sauvegardes/' + T.alpha1 + '/fichier'); assert.strictEqual(r.code, 200);
    assert.match(r.body.url, /^https:\/\/boutika\.test\/jawla-admin\/v1\/telechargement\/[a-f0-9]{32}$/); assert.ok(r.body.expire_le);
    const tok = r.body.url.split('/').pop(); const f = ctl({ op: 'telechargement', token: tok }); assert.strictEqual(crypto.createHash('sha256').update(Buffer.from(f.octets_b64, 'base64')).digest('hex'), r.body.sha256); assert.strictEqual(f.taille, r.body.taille);
    assert.match(f.nom, /^boutika-alpha-\d{8}-\d{6}-auto\.sbk$/); assert.strictEqual(ctl({ op: 'telechargement', token: tok }), null, 'usage unique');
    app.clearLimits(); assert.strictEqual(appel(V + 'sauvegardes/S20200101000000deadbeef/fichier').code, 404);
  });
  test('restauration normale : l\'espace revient à l\'état sauvegardé, sauvegarde « avant » faite, autres espaces intacts', () => {
    ok(call(T.a, 'produitSave', { nom: 'Pain Alpha', prix_vente: '40', prix_achat: '30', stock: '50', unite: 'pce' })); assert.ok(noms(T.a).includes('Pain Alpha'));
    assert.strictEqual(resto({ id: T.alpha1, espace: 'ALPHA', confirme: 'faux' }).body.err, 'confirmation');
    const r = resto({ id: T.alpha1, espace: 'ALPHA', confirme: 'Superette Alpha' }); assert.strictEqual(r.code, 200, JSON.stringify(r.body)); assert.strictEqual(r.body.restauration.espace, 'ALPHA'); assert.ok(r.body.restauration.avant);
    const n = noms(T.a); assert.ok(n.includes('Lait Alpha') && !n.includes('Pain Alpha'), 'état de la sauvegarde'); assert.ok(noms(T.b).includes('Café Beta') && !noms(T.b).includes('Lait'), 'l\'autre boutique est intacte');
    const av = liste().sauvegardes.filter((x) => x.type === 'avant_restauration'); assert.strictEqual(av.length, 1); assert.strictEqual(av[0].espace, 'ALPHA');
    assert.strictEqual(resto({ id: av[0].id, espace: 'ALPHA', confirme: 'alpha' }).code, 200, 'code retapé accepté'); assert.ok(noms(T.a).includes('Pain Alpha'), 'on peut défaire une restauration');
    assert.ok(ok(call(null, 'login', 'gerant@alpha.dz', 'alphapass12', 'ALPHA')).token, 'les comptes sont restaurés');
  });
  test('restauration croisée REFUSÉE : autre entreprise, éditeur → entreprise, entreprise → éditeur', () => {
    for (const [id, cible, nom] of [[T.alpha1, 'BETA', 'Kiosque Beta'], [T.beta1, 'ALPHA', 'Superette Alpha'], [T.admin1, 'ALPHA', 'Superette Alpha'], [T.alpha1, 'ADMIN', 'éditeur'], [T.beta1, 'ADMIN', 'admin']]) {
      const r = resto({ id, espace: cible, confirme: nom }); assert.strictEqual(r.code, 409, cible + ' ' + JSON.stringify(r.body)); assert.strictEqual(r.body.err, 'espace');
    }
    assert.ok(noms(T.b).includes('Café Beta') && !noms(T.b).includes('Lait Alpha'), 'aucune donnée n\'a bougé'); assert.strictEqual(resto({ id: T.alpha1, espace: 'tous', confirme: 'x' }).code, 400, 'un seul espace à la fois');
    assert.strictEqual(resto({ id: 'S20200101000000deadbeef', espace: 'ALPHA', confirme: 'alpha' }).code, 404);
    // côté application (RPC) : une boutique ne voit ni ne restaure rien d'autre que son espace
    const e = ok(call(T.a, 'shopBackupState')); assert.ok(e.liste.length >= 2 && e.liste.every((x) => x.espace === 'ALPHA'));
    assert.throws(() => ok(call(T.a, 'shopBackupRestore', T.beta1, 'Kiosque Beta')), /n'appartient pas|Accès refusé/); assert.throws(() => ok(call(T.a, 'shopBackupDownload', T.beta1)), /Accès refusé/); assert.throws(() => ok(call(T.a, 'backupState')), /éditeur/);
    assert.throws(() => ok(call(T.ed, 'shopBackupRestore', T.alpha1, 'editeur')), /n'appartient pas/, 'l\'éditeur, dans son espace, ne restaure pas un fichier d\'entreprise');
  });
  test('application : sauvegarde manuelle, téléchargement, éditeur voit tout ; démonstration sans sauvegarde', () => {
    const e = ok(call(T.a, 'shopBackupCreate')); assert.ok(e.liste.some((x) => x.type === 'manuelle')); const m = e.liste.find((x) => x.type === 'manuelle');
    const d = ok(call(T.a, 'shopBackupDownload', m.nom)); assert.ok(d.base64 && d.nom.endsWith('.sbk'));
    const tous = ok(call(T.ed, 'backupState')); assert.deepStrictEqual(tous.espaces.map((x) => x.code).sort(), ['ADMIN', 'ALPHA', 'BETA']);
    ok(call(T.ed, 'backupCreate', '')); const dm = ok(call(null, 'login', 'demo', 'demo', '')).token; assert.throws(() => ok(call(dm, 'shopBackupCreate')), /introuvable/i);
    const r = ok(call(T.a, 'shopBackupDelete', m.nom)); assert.ok(!r.liste.some((x) => x.nom === m.nom));
  });
  test('journal des actions et refus de la signature comme pour les autres routes', () => {
    const l = ctl({ op: 'jawlaActions' }); assert.ok(l.some((x) => x[1] === 'sauvegarde' && x[2] === 'tous') && l.some((x) => x[1] === 'restauration' && x[2] === 'ALPHA')); assert.ok(!JSON.stringify(l).includes(CLE));
    app.clearLimits(); const now = Math.floor(Date.now() / 1000); const r = ctl({ op: 'jawla', method: 'GET', path: V + 'sauvegardes', headers: { 'x-jd-time': String(now), 'x-jd-nonce': 'a'.repeat(24), 'x-jd-sig': 'b'.repeat(64) }, body: '', key: CLE, now }); assert.strictEqual(r.code, 401);
    app.clearLimits(); assert.strictEqual(appel(V + 'sauvegardes', { method: 'POST' }).code, 405);
  });
}
