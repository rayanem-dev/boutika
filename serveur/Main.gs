/**
 * Point d'entrée : doGet (sondes publiques et page), doPost (API pour la page hébergée ailleurs), rpc (google.script.run) et table des fonctions HANDLERS.
 * Chaque fonction déclare ses profils autorisés (roles) et si elle écrit (write : exécution sous verrou). Les fonctions « Éditeur » viennent de comptespreme.
 */
var STAFF_ = ['admin', 'chef']; var VENTE_ = ['admin', 'chef', 'agent']; var TOUS_ = ['admin', 'chef', 'agent', 'livreur'];

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function decode64_(s) { return Utilities.newBlob(Utilities.base64DecodeWebSafe(String(s || ''))).getDataAsString('UTF-8'); }

function doGet(e) {
  var q = (e && e.parameter) || {};
  try {
    Store.reset(); Store.setTenant('', '');
    if ('ping' in q) return json_({ ok: true, version: CFG.VERSION });
    if ('resolve' in q) { var r = Tenants.resolve(q.resolve); return json_({ ok: true, nom: r.nom, exec_url: r.exec_url }); }
    if ('entreprises' in q) return json_({ ok: true, entreprises: Tenants.vitrine() });
    if (q.prospect) return json_(Prospects.soumettre(JSON.parse(decode64_(q.prospect))));
  } catch (err) { return json_({ ok: false, error: err.message }); }
  return HtmlService.createHtmlOutputFromFile('Index').setTitle(CFG.NOM).addMetaTag('viewport', 'width=device-width, initial-scale=1').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
function doPost(e) {
  var b = {}; try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return json_({ ok: false, error: 'Requête illisible' }); }
  return json_(rpc(b.token, b.fn, b.args));
}
// Appel depuis la page (google.script.run.rpc(jeton, fonction, [arguments])) ou depuis doPost.
function rpc(token, fn, args) {
  try { return { ok: true, data: dispatch_(token, String(fn || ''), Array.isArray(args) ? args : []) }; }
  catch (e) { Logger.log('rpc ' + fn + ' : ' + (e && e.stack || e)); return { ok: false, error: e && e.message ? e.message : String(e), code: e && e.code || 'ERREUR' }; }
}
function dispatch_(token, fn, a) {
  Store.reset(); Store.setTenant('', '');
  if (PUBLIC_[fn]) return PUBLIC_[fn](a);
  var h = HANDLERS[fn]; if (!h) throw httpErr_('Fonction inconnue : ' + fn);
  var exec = function () {
    var u = Auth.resume(token);
    if (h.roles.indexOf(u.role) < 0) throw httpErr_('Accès refusé : ce profil n\'a pas ce droit', 'FORBIDDEN');
    return h.fn(u, a);
  };
  if (!h.write) return exec();
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { return exec(); } finally { lock.releaseLock(); }
}

// Fonctions publiques (sans session).
var PUBLIC_ = {
  appInfo: function (a) {
    var info = { installe: Setup.installed(), version: CFG.VERSION, shell: CFG.APP_SHELL_URL, copyright: CFG.COPYRIGHT, nom: CFG.NOM, multi: false, prestataire: '' };
    if (!info.installe) return info;
    info.multi = Tenants.multi(); var code = a[0];
    if (!info.multi || code) { Tenants.use(code); info.prestataire = Params.get().prestataire_nom; }
    Store.setTenant('', ''); return info;
  },
  login: function (a) { return Auth.login(a[0], a[1], a[2]); },
  install: function (a) {
    var cle = String(PropertiesService.getScriptProperties().getProperty('INSTALL_KEY') || '');
    if (!cle) throw httpErr_('Définissez d\'abord la propriété de script INSTALL_KEY (Paramètres du projet Apps Script)');
    if (Setup.installed()) throw httpErr_('L\'application est déjà installée');
    if (String(a[3] || '') !== cle) throw httpErr_('Clé d\'installation incorrecte');
    if (!validEmail_(a[0])) throw httpErr_('Email invalide'); if (String(a[1] || '').length < 8) throw httpErr_('Mot de passe : 8 caractères minimum');
    Setup.install(email_(a[0]), String(a[1]), clip_(a[2], 80)); PropertiesService.getScriptProperties().setProperty('OWNER_EMAILS', email_(a[0]));
    return { ok: true };
  },
  prospect: function (a) { return Prospects.soumettre(a[0]); },
  entreprises: function () { return { entreprises: Tenants.vitrine() }; },
  changelog: function () { return { version: CFG.VERSION, copyright: CFG.COPYRIGHT, versions: changelogView('tous') }; },
  charte: function () {
    return { editeur: Tenants.contact().nom, sections: [
      { titre: 'Qui est responsable ?', texte: 'L\'éditeur de ' + CFG.NOM + ' héberge le service ; chaque commerçant reste responsable des données de sa propre boutique (produits, ventes, clients).' },
      { titre: 'Quelles données ?', texte: 'Comptes des utilisateurs (nom, e-mail), catalogue, ventes, stocks, clients de la boutique (nom, téléphone, adresse de livraison), dépenses.' },
      { titre: 'Pourquoi ?', texte: 'Uniquement pour faire fonctionner la gestion de la boutique : caisse, stock, livraison, comptabilité simple.' },
      { titre: 'Où sont-elles ?', texte: 'Dans un classeur Google Sheets privé par boutique, sur le compte Google de l\'éditeur. Aucune donnée n\'est vendue ni partagée.' },
      { titre: 'Qui y accède ?', texte: 'Les utilisateurs de la boutique selon leur profil. L\'éditeur peut ouvrir un espace pour du support ; chaque accès est journalisé.' },
      { titre: 'Mots de passe', texte: 'Les mots de passe ne sont jamais stockés en clair : seule une empreinte salée est conservée.' },
      { titre: 'Durée de conservation', texte: 'Tant que la licence est active. À la fin du contrat, les données peuvent être exportées puis supprimées sur demande.' },
      { titre: 'Vos droits', texte: 'Chaque client peut demander l\'accès, la correction ou la suppression de ses données auprès du commerçant, ou de l\'éditeur.' },
      { titre: 'Cookies et stockage local', texte: 'Le navigateur mémorise seulement la langue, le thème et la session en cours. Aucun suivi publicitaire.' }
    ] };
  }
};

function me_(u) {
  var p = Params.get();
  return { user: Agents.publicAgent(u), code: Store.tenantCode(), owner: Tenants.isOwner(u), canSetup: u.role === 'admin', version: CFG.VERSION, params: Object.assign({ prestataire: p.prestataire_nom }, p), wilayas: Livraison.WILAYAS };
}
function agentsView_(list) { return list.map(function (a) { return { id: a.id, nom: a.nom, email: a.email, role: a.role, contrat: a.contrat, tel: a.tel, actif: a.actif === '1', cree_le: a.cree_le }; }); }

var HANDLERS = {
  // --- Session et profil
  me: { roles: TOUS_, fn: function (u) { return me_(u); } },
  logout: { roles: TOUS_, fn: function () { return true; } },
  badges: { roles: TOUS_, fn: function (u) { return Rapports.badges(u); } },
  monMotDePasse: { roles: TOUS_, write: true, fn: function (u, a) {
    var o = a[0] || {}; if (!Agents.verify(Agents.get(u.id), o.actuel)) throw httpErr_('Mot de passe actuel incorrect'); Agents.setPassword(u, u.id, o.nouveau); return true; } },
  // --- Tableau de bord et rapports
  dashboard: { roles: VENTE_, fn: function (u) { return Rapports.dashboard(u); } },
  rapport: { roles: STAFF_, fn: function (u, a) { return Rapports.rapport(u, a[0]); } },
  // --- Catalogue et stock
  catalogue: { roles: VENTE_, fn: function (u, a) { return Catalogue.liste(u, a[0]); } },
  produitParCode: { roles: VENTE_, fn: function (u, a) { return Catalogue.parCode(u, a[0]); } },
  produitSave: { roles: STAFF_, write: true, fn: function (u, a) { return Catalogue.produitSave(u, a[0]); } },
  produitArchiver: { roles: STAFF_, write: true, fn: function (u, a) { return Catalogue.archiver(u, a[0], a[1]); } },
  produitsImport: { roles: STAFF_, write: true, fn: function (u, a) { return Catalogue.importer(u, a[0]); } },
  categorieSave: { roles: STAFF_, write: true, fn: function (u, a) { return Catalogue.categorieSave(u, a[0]); } },
  categorieDelete: { roles: STAFF_, write: true, fn: function (u, a) { return Catalogue.categorieDelete(u, a[0]); } },
  stockAjuster: { roles: STAFF_, write: true, fn: function (u, a) { return Stock.ajuster(u, a[0]); } },
  mouvements: { roles: STAFF_, fn: function (u, a) { return Stock.mouvements(u, a[0]); } },
  alertes: { roles: STAFF_, fn: function () { return Stock.alertes(); } },
  // --- Ventes
  venteCreer: { roles: VENTE_, write: true, fn: function (u, a) { return Ventes.creer(u, a[0]); } },
  ventes: { roles: VENTE_, fn: function (u, a) { return Ventes.liste(u, a[0]); } },
  vente: { roles: TOUS_, fn: function (u, a) { return Ventes.get(u, a[0]); } },
  venteAnnuler: { roles: STAFF_, write: true, fn: function (u, a) { return Ventes.annuler(u, a[0], a[1]); } },
  // --- Livraison
  livraisons: { roles: TOUS_, fn: function (u, a) { return Livraison.liste(u, a[0]); } },
  livraisonStatut: { roles: TOUS_, write: true, fn: function (u, a) { return Livraison.statut(u, a[0], a[1], a[2]); } },
  livraisonVerser: { roles: STAFF_, write: true, fn: function (u, a) { return Livraison.verser(u, a[0] || []); } },
  livraisonRapport: { roles: STAFF_, fn: function (u, a) { return Livraison.rapportLivreurs(u, a[0]); } },
  livreurs: { roles: VENTE_, fn: function () { return Livraison.livreurs(); } },
  zones: { roles: TOUS_, fn: function () { return Livraison.zones(); } },
  zoneSave: { roles: STAFF_, write: true, fn: function (u, a) { return Livraison.zoneSave(u, a[0]); } },
  zoneDelete: { roles: STAFF_, write: true, fn: function (u, a) { return Livraison.zoneDelete(u, a[0]); } },
  // --- Clients de la boutique
  clienteleListe: { roles: VENTE_, fn: function (u, a) { return Clientele.liste(u, a[0]); } },
  clienteleSave: { roles: VENTE_, write: true, fn: function (u, a) { return Clientele.save(u, a[0]); } },
  clienteleDelete: { roles: STAFF_, write: true, fn: function (u, a) { return Clientele.supprimer(u, a[0]); } },
  clienteleFiche: { roles: VENTE_, fn: function (u, a) { return Clientele.fiche(u, a[0]); } },
  clienteleVersement: { roles: VENTE_, write: true, fn: function (u, a) { return Clientele.versement(u, a[0]); } },
  // --- Achats, fournisseurs, dépenses
  fournisseurs: { roles: STAFF_, fn: function () { return Achats.fournisseurs(); } },
  fournisseurSave: { roles: STAFF_, write: true, fn: function (u, a) { return Achats.fournisseurSave(u, a[0]); } },
  fournisseurDelete: { roles: STAFF_, write: true, fn: function (u, a) { return Achats.fournisseurDelete(u, a[0]); } },
  achatCreer: { roles: STAFF_, write: true, fn: function (u, a) { return Achats.creer(u, a[0]); } },
  achats: { roles: STAFF_, fn: function (u, a) { return Achats.liste(u, a[0]); } },
  achatPayer: { roles: STAFF_, write: true, fn: function (u, a) { return Achats.payer(u, a[0], a[1]); } },
  depenses: { roles: STAFF_, fn: function (u, a) { return Depenses.liste(u, a[0]); } },
  depenseSave: { roles: STAFF_, write: true, fn: function (u, a) { return Depenses.save(u, a[0]); } },
  depenseDelete: { roles: STAFF_, write: true, fn: function (u, a) { return Depenses.supprimer(u, a[0]); } },
  // --- Équipe et réglages
  agentsManage: { roles: ['admin'], fn: function () { return agentsView_(Agents.all()); } },
  agentCreate: { roles: ['admin'], write: true, fn: function (u, a) { return Agents.create(u, a[0]); } },
  agentUpdate: { roles: ['admin'], write: true, fn: function (u, a) { var x = Agents.update(u, a[0], a[1] || {}); return agentsView_([x])[0]; } },
  agentPassword: { roles: ['admin'], write: true, fn: function (u, a) { var p = String(a[1] || '') || Agents.genPassword(); Agents.setPassword(u, a[0], p); return { password: p }; } },
  paramsSave: { roles: ['admin'], write: true, fn: function (u, a) { return Params.save(u, a[0]); } },
  modeles: { roles: ['admin'], fn: function () { return Setup.modeles(); } },
  modeleAppliquer: { roles: ['admin'], write: true, fn: function (u, a) { return Setup.appliquerModele(u, a[0], bool_(a[1])); } },

  changelogMoi: { roles: ['agent', 'chef', 'admin', 'client'], fn: function (u) { return { version: CFG.VERSION, copyright: CFG.COPYRIGHT, versions: changelogView(Tenants.isOwner(u) ? 'proprio' : (u.role === 'admin' || u.role === 'chef') ? 'staff' : 'tous') }; } },
  connexions: { roles: ['admin'], fn: function (u) {
    var out = { maintenant: new Date().toISOString() };
    if (Tenants.isOwner(u)) { out.entreprises = Tenants.activityAll(u); out.journal = Auth.journal(); } else out.gens = Auth.activity(); // l'éditeur voit toutes les entreprises
    return out;
  } },
  clients: { roles: ['admin'], fn: function (u) { return Tenants.clients(u); } },
  clientCreate: { roles: ['admin'], write: true, fn: function (u, a) { return Tenants.create(u, a[0] || {}); } },
  prospects: { roles: ['admin'], fn: function (u) { return Prospects.list(u); } },
  prospectUpdate: { roles: ['admin'], write: true, fn: function (u, a) { return Prospects.update(u, a[0], a[1] || {}); } },
  prospectConvertir: { roles: ['admin'], write: true, fn: function (u, a) { return Prospects.convertir(u, a[0], a[1] || {}); } },
  clientAcces: { roles: ['admin'], fn: function (u, a) { return Tenants.access(u, a[0], a[1]); } },
  clientUtilisateurs: { roles: ['admin'], fn: function (u, a) { return Tenants.users(u, a[0]); } },
  clientAdmins: { roles: ['admin'], fn: function (u, a) { return Tenants.admins(u, a[0]); } },
  clientAdminUpdate: { roles: ['admin'], write: true, fn: function (u, a) { return Tenants.adminUpdate(u, a[0], a[1]); } },
  clientDelete: { roles: ['admin'], write: true, fn: function (u, a) { return Tenants.remove(u, a[0], a[1]); } },
  editeurContact: { roles: ['admin'], fn: function (u) { Tenants.requireOwner(u); return Tenants.contact(); } },
  editeurContactSave: { roles: ['admin'], write: true, fn: function (u, a) { return Tenants.setContact(u, a[0] || {}); } },
  apropos: { roles: ['admin'], fn: function (u) { return Tenants.apropos(u); } },
  commentaire: { roles: ['admin'], write: true, fn: function (u, a) { return Tenants.commentaire(u, a[0] || {}); } },
  clientEnvoyer: { roles: ['admin'], fn: function (u, a) { return Tenants.envoyerMessage(u, a[0], a[1], a[2]); } },
  clientTest: { roles: ['admin'], fn: function (u, a) { return Tenants.test(u, a[0]); } },
  clientUpdate: { roles: ['admin'], write: true, fn: function (u, a) { return Tenants.update(u, a[0], a[1] || {}); } },
};
