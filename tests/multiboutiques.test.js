const test = require('node:test');
const assert = require('node:assert');
const { creer } = require('./aide');
const app = creer(); const { call, ok, fail, get, b64 } = app; const T = {};
// Apps Script (gelé) : dépôt public par GET ; PHP : plus de dépôt public (1.2.12), on dépose par le code serveur
const depot = (o) => (app.backend === 'php' ? app.depotProspect(o) : get({ prospect: b64(o) }));

test('installation : clé obligatoire, un seul compte éditeur', () => {
  assert.strictEqual(ok(call(null, 'appInfo')).installe, false);
  fail(call(null, 'install', 'ed@t.fr', 'editeurpw1', 'Éditeur', 'x'), /INSTALL_KEY/);
  app.setProp('INSTALL_KEY', 'secret-123');
  fail(call(null, 'install', 'ed@t.fr', 'editeurpw1', 'Éditeur', 'mauvaise'), /incorrecte/);
  fail(call(null, 'install', 'pas-un-mail', 'editeurpw1', 'Éditeur', 'secret-123'), /Email invalide/);
  ok(call(null, 'install', 'ed@t.fr', 'editeurpw1', 'Éditeur', 'secret-123'));
  fail(call(null, 'install', 'autre@t.fr', 'editeurpw1', 'Pirate', 'secret-123'), /déjà installée/);
  assert.strictEqual(ok(call(null, 'appInfo')).installe, true);
  app.setParams({ prestataire_nom: 'MA BOUTIQUE' });
  fail(call(null, 'login', 'ed@t.fr', 'faux-mot-de-passe', 'ADMIN'), /incorrect/);
  T.owner = ok(call(null, 'login', 'ed@t.fr', 'editeurpw1', 'ADMIN')).token;
  assert.strictEqual(ok(call(T.owner, 'me')).owner, true);
});

test('blocage après trop d\'échecs de connexion', () => {
  for (let i = 0; i < 8; i += 1) call(null, 'login', 'ed@t.fr', 'mauvais' + i, 'ADMIN');
  fail(call(null, 'login', 'ed@t.fr', 'editeurpw1', 'ADMIN'), /Trop de tentatives/);
  app.clearLimits();
  T.owner = ok(call(null, 'login', 'ed@t.fr', 'editeurpw1', 'ADMIN')).token;
});

test('création d\'une boutique cliente : espace vierge, annuaire, séparation des données', () => {
  fail(call(T.owner, 'clientCreate', { code: 'X', nom: 'Court', admin_email: 'a@b.fr' }), /Code/);
  fail(call(T.owner, 'clientCreate', { code: 'ALPHA', nom: 'Alpha', admin_email: 'pas-un-mail' }), /invalide/);
  const r = ok(call(T.owner, 'clientCreate', { code: ' alpha ', nom: 'SUPERETTE ALPHA', admin_email: 'gerant@alpha.dz', admin_nom: 'Karim', fin_licence: '2099-12-31' }));
  assert.strictEqual(r.client.code, 'ALPHA'); assert.match(r.message, /Code entreprise : ALPHA/); assert.match(r.message, /Boutika/);
  T.alphaPw = r.admin.password;
  const b = ok(call(T.owner, 'clientCreate', { code: 'BETA', nom: 'KIOSQUE BETA', admin_email: 'gerant@beta.dz', admin_password: 'betapass12' }));
  assert.ok(b.admin.password);
  fail(call(T.owner, 'clientCreate', { code: 'ALPHA', nom: 'Doublon', admin_email: 'x@y.fr' }), /existe déjà/);
  fail(call(null, 'login', 'ed@t.fr', 'editeurpw1', ''), /Code entreprise requis/);
  fail(call(null, 'login', 'gerant@alpha.dz', T.alphaPw, 'BETA'), /incorrect/);
  T.alpha = ok(call(null, 'login', 'gerant@alpha.dz', T.alphaPw, 'ALPHA')).token;
  T.beta = ok(call(null, 'login', 'gerant@beta.dz', 'betapass12', 'beta')).token;
  assert.strictEqual(ok(call(T.alpha, 'me')).owner, false);
  assert.strictEqual(ok(call(T.alpha, 'me')).params.prestataire, 'SUPERETTE ALPHA');
  // les données d'une boutique n'apparaissent jamais dans une autre
  ok(call(T.alpha, 'modeleAppliquer', 'cosmetique', true)); ok(call(T.beta, 'modeleAppliquer', 'kiosque', true));
  const ca = ok(call(T.alpha, 'catalogue')); const cb = ok(call(T.beta, 'catalogue'));
  assert.ok(ca.produits.some((p) => /Rouge à lèvres/.test(p.nom)) && !cb.produits.some((p) => /Rouge à lèvres/.test(p.nom)));
  assert.ok(cb.produits.some((p) => /Recharge/.test(p.nom)) && !ca.produits.some((p) => /Recharge/.test(p.nom)));
  // un même e-mail peut exister dans deux boutiques
  ok(call(T.alpha, 'agentCreate', { nom: 'Vendeur A', email: 'v@commun.dz', password: 'vendeurpw1', role: 'agent' }));
  ok(call(T.beta, 'agentCreate', { nom: 'Vendeur B', email: 'v@commun.dz', password: 'vendeurpw2', role: 'agent' }));
  assert.strictEqual(ok(call(null, 'login', 'v@commun.dz', 'vendeurpw1', 'ALPHA')).user.nom, 'Vendeur A');
  assert.strictEqual(ok(call(null, 'login', 'v@commun.dz', 'vendeurpw2', 'BETA')).user.nom, 'Vendeur B');
});

test('seul l\'éditeur gère les boutiques ; suspension et licence', () => {
  fail(call(T.alpha, 'clients'), /éditeur/); fail(call(T.alpha, 'clientCreate', { code: 'G', nom: 'G', admin_email: 'g@g.fr' }), /éditeur/);
  fail(call(T.alpha, 'clientUpdate', 'BETA', { statut: 'suspendu' }), /éditeur/);
  fail(call(T.owner, 'clientUpdate', 'ZZZ', { statut: 'actif' }), /introuvable/); fail(call(T.owner, 'clientUpdate', 'ALPHA', { statut: 'bizarre' }), /invalide/);
  ok(call(T.owner, 'clientUpdate', 'ALPHA', { statut: 'suspendu' }));
  fail(call(T.alpha, 'me'), /suspendu/); fail(call(null, 'login', 'gerant@alpha.dz', T.alphaPw, 'ALPHA'), /suspendu/);
  assert.strictEqual(ok(call(T.beta, 'me')).code, 'BETA', 'les autres boutiques ne sont pas touchées');
  ok(call(T.owner, 'clientUpdate', 'ALPHA', { statut: 'actif', fin_licence: '2020-01-01' }));
  fail(call(null, 'login', 'gerant@alpha.dz', T.alphaPw, 'ALPHA'), /Licence expirée le 01\/01\/2020/);
  ok(call(T.owner, 'clientUpdate', 'ALPHA', { fin_licence: '2099-01-01' }));
  T.alpha = ok(call(null, 'login', 'gerant@alpha.dz', T.alphaPw, 'ALPHA')).token;
});

test('sondes publiques : ping, resolve, vitrine, demande d\'essai', () => {
  assert.deepStrictEqual(get({ ping: '1' }), { ok: true, version: app.version() });
  assert.strictEqual(get({ resolve: 'beta' }).nom, 'KIOSQUE BETA'); assert.strictEqual(get({ resolve: 'inconnu' }).ok, false);
  assert.deepStrictEqual(get({ entreprises: '' }).entreprises, []);
  ok(call(T.owner, 'clientUpdate', 'BETA', { vitrine: true }));
  assert.deepStrictEqual(get({ entreprises: '' }).entreprises, [{ code: 'BETA', nom: 'KIOSQUE BETA' }]);
  if (app.backend === 'php') { fail(call(null, 'prospect', { societe: 'Robot', email: 'r@r.fr' }), /inconnue/); assert.strictEqual(get({ prospect: b64({ societe: 'Robot', email: 'r@r.fr' }) }).ok, false); }
  assert.strictEqual(ok(call(T.owner, 'prospects')).length, 0, 'aucune fiche créée par les appels publics');
  assert.strictEqual(depot({ societe: 'X', email: 'a@b.fr' }).ok, false);
  assert.strictEqual(depot({ societe: 'Robot', email: 'r@r.fr', site: 'http://spam' }).ok, true);
  assert.strictEqual(ok(call(T.owner, 'prospects')).length, 0, 'champ piège : non enregistré');
  ok(call(T.owner, 'editeurContactSave', { nom: 'Éditeur', email: 'contact@editeur.dz', tel: '0555' })); app.clearMails();
  assert.strictEqual(depot({ societe: 'Cosmetix', nom: 'Sara', email: 'Sara@cosmetix.dz', tel: '0666', message: 'Parfumerie à Oran' }).ok, true);
  assert.strictEqual(depot({ societe: 'Cosmetix', email: 'sara@cosmetix.dz', message: 'Mise à jour' }).ok, true);
  const l = ok(call(T.owner, 'prospects')); assert.strictEqual(l.length, 1); assert.strictEqual(app.mails().length, 1);
  fail(call(T.alpha, 'prospects'), /éditeur|Réservé/i);
  const c = ok(call(T.owner, 'prospectConvertir', l[0].id, { code: 'COSMETIX', jours: 14, envoyer: true }));
  assert.strictEqual(c.client.statut, 'essai'); assert.ok(app.mails().some((m) => m.to === 'sara@cosmetix.dz' && /Code entreprise : COSMETIX/.test(m.body)));
});

test('accès support : connexion à la place d\'un utilisateur, journalisée, sans droits d\'éditeur', () => {
  const adm = ok(call(T.owner, 'clientAcces', 'ALPHA')); const me = ok(call(adm.token, 'me'));
  assert.deepStrictEqual([me.user.role, me.code, me.owner], ['admin', 'ALPHA', false]);
  const liste = ok(call(T.owner, 'clientUtilisateurs', 'ALPHA')); assert.ok(liste.length >= 2 && !liste.some((u) => 'hash' in u || 'salt' in u));
  const v = liste.find((u) => u.role === 'agent'); const s = ok(call(T.owner, 'clientAcces', 'ALPHA', v.id));
  assert.strictEqual(ok(call(s.token, 'me')).user.role, 'agent'); fail(call(s.token, 'clientUtilisateurs', 'ALPHA'), /éditeur|refusé/i);
  assert.ok(ok(call(T.owner, 'connexions')).journal.some((j) => j[1] === 'ALPHA' && /Support/.test(j[2]) && j[3] === 'support'));
  ok(call(T.owner, 'clientUpdate', 'ALPHA', { statut: 'suspendu' })); fail(call(T.owner, 'clientAcces', 'ALPHA'), /suspendu/i); ok(call(T.owner, 'clientUpdate', 'ALPHA', { statut: 'actif' }));
});

test('connexions : l\'éditeur voit toutes les boutiques, un client voit les siennes', () => {
  const ent = () => ok(call(T.owner, 'connexions'));
  const avant = ent().entreprises.find((e) => e.code === 'BETA').gens.find((g) => g.email === 'gerant@beta.dz').n;
  const b = ok(call(null, 'login', 'gerant@beta.dz', 'betapass12', 'BETA')).token; ok(call(b, 'badges'));
  const g = ent().entreprises.find((e) => e.code === 'BETA').gens.find((x) => x.email === 'gerant@beta.dz');
  assert.strictEqual(g.en_ligne, true); assert.strictEqual(g.n, avant + 1);
  const own = ok(call(b, 'connexions')); assert.ok(own.gens && !own.entreprises);
});

test('console : gérant d\'un client, suppression, nouveautés par profil, charte', () => {
  const adm = ok(call(T.owner, 'clientAdmins', 'BETA')); assert.strictEqual(adm.length, 1);
  const r = ok(call(T.owner, 'clientAdminUpdate', 'BETA', { id: adm[0].id, email: 'Nouveau@Beta.dz', password: 'nouveaupw1' }));
  assert.strictEqual(r.email, 'nouveau@beta.dz'); ok(call(null, 'login', 'nouveau@beta.dz', 'nouveaupw1', 'BETA'));
  fail(call(T.owner, 'clientAdminUpdate', 'BETA', { id: adm[0].id, email: 'pas-un-mail' }), /Email invalide/);
  fail(call(T.owner, 'clientDelete', 'COSMETIX', 'oups'), /Confirmation incorrecte/);
  assert.strictEqual(ok(call(T.owner, 'clientDelete', 'cosmetix', 'cosmetix')).supprime, 'COSMETIX');
  assert.strictEqual(get({ resolve: 'COSMETIX' }).ok, false);
  const pub = JSON.stringify(ok(call(null, 'changelog')).versions); assert.ok(!/éditeur|Réglages|CSV/.test(pub));
  const staff = JSON.stringify(ok(call(T.alpha, 'changelogMoi')).versions); assert.ok(/Réglages/.test(staff) && !/éditeur/.test(staff));
  assert.ok(/éditeur/.test(JSON.stringify(ok(call(T.owner, 'changelogMoi')).versions)));
  const c = ok(call(null, 'charte')); assert.ok(c.sections.length >= 8 && c.sections.every((s) => s.titre && s.texte));
});
