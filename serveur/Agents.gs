/** Utilisateurs d'une boutique : gérant (admin), responsable (chef), vendeur (agent), livreur. Mots de passe : empreinte salée, jamais en clair. */
var Agents = (function () {
  var TOURS = 60; // nombre de passes de l'empreinte (Apps Script est lent : compromis)

  function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join(''); }
  function hash(password, salt) {
    var h = salt + '|' + password;
    for (var i = 0; i < TOURS; i += 1) h = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt));
    return h;
  }
  function publicAgent(a) { return { id: a.id, nom: a.nom, email: a.email, role: a.role, contrat: a.contrat, tel: a.tel, actif: a.actif }; }
  function all() { return Store.readTable('Agents'); }
  function get(id) { return all().filter(function (a) { return a.id === id; })[0]; }
  function byEmail(email) { email = email_(email); return all().filter(function (a) { return a.email === email; })[0]; }
  function genPassword() { return Utilities.getUuid().replace(/-/g, '').slice(0, 10); }

  function checkPassword(p) { if (String(p || '').length < 8) throw httpErr_('Mot de passe : 8 caractères minimum'); }
  function create(user, o) {
    o = o || {}; var email = email_(o.email); var nom = clip_(o.nom, 80); var role = o.role || 'agent';
    if (nom.length < 2) throw httpErr_('Nom obligatoire');
    if (!validEmail_(email)) throw httpErr_('Email invalide');
    if (CFG.ROLES.indexOf(role) < 0) throw httpErr_('Profil invalide');
    if (role === 'admin' && user && user.role !== 'admin') throw httpErr_('Seul un gérant peut créer un gérant', 'FORBIDDEN');
    if (byEmail(email)) throw httpErr_('Cet email est déjà utilisé');
    var password = String(o.password || '') || genPassword(); checkPassword(password);
    var salt = Utilities.getUuid().replace(/-/g, '');
    var a = { id: newId_('A'), nom: nom, email: email, hash: hash(password, salt), salt: salt, role: role, actif: '1', type: 'personne', contrat: clip_(o.contrat, 40), tel: clip_(o.tel, 30), cree_le: Dates.today() };
    Store.append('Agents', a);
    return { agent: publicAgent(a), password: password };
  }
  // Premier gérant d'un espace (création d'une boutique, installation) : crée ou remet à jour le compte.
  function ensureAdmin(email, password, nom) {
    var a = byEmail(email);
    if (a) { var s = Utilities.getUuid().replace(/-/g, ''); a.role = 'admin'; a.actif = '1'; a.salt = s; a.hash = hash(password, s); if (nom) a.nom = nom; Store.upsert('Agents', a); return a; }
    return create(null, { nom: nom || 'Gérant', email: email, password: password, role: 'admin' }).agent;
  }
  function update(user, id, data) {
    data = data || {}; var a = get(id); if (!a) throw httpErr_('Utilisateur introuvable');
    if (data.email !== undefined) {
      var e = email_(data.email); if (!validEmail_(e)) throw httpErr_('Email invalide');
      var other = byEmail(e); if (other && other.id !== a.id) throw httpErr_('Cet email est déjà utilisé'); a.email = e;
    }
    if (data.nom !== undefined) { var n = clip_(data.nom, 80); if (n.length < 2) throw httpErr_('Nom obligatoire'); a.nom = n; }
    if (data.role !== undefined) {
      if (CFG.ROLES.indexOf(data.role) < 0) throw httpErr_('Profil invalide');
      if (a.role === 'admin' && data.role !== 'admin' && all().filter(function (x) { return x.role === 'admin' && x.actif === '1'; }).length < 2) throw httpErr_('Il doit rester au moins un gérant actif');
      a.role = data.role;
    }
    if (data.actif !== undefined) {
      var on = bool_(data.actif);
      if (!on && a.role === 'admin' && all().filter(function (x) { return x.role === 'admin' && x.actif === '1'; }).length < 2) throw httpErr_('Il doit rester au moins un gérant actif');
      if (!on && user && user.id === a.id) throw httpErr_('Vous ne pouvez pas désactiver votre propre compte');
      a.actif = on ? '1' : '0';
    }
    if (data.contrat !== undefined) a.contrat = clip_(data.contrat, 40);
    if (data.tel !== undefined) a.tel = clip_(data.tel, 30);
    Store.upsert('Agents', a);
    return a;
  }
  function setPassword(user, id, password) {
    var a = get(id); if (!a) throw httpErr_('Utilisateur introuvable'); checkPassword(password);
    a.salt = Utilities.getUuid().replace(/-/g, ''); a.hash = hash(password, a.salt); Store.upsert('Agents', a); return true;
  }
  function verify(a, password) { return !!a && a.actif === '1' && a.hash === hash(String(password || ''), a.salt); }
  return { hash: hash, publicAgent: publicAgent, all: all, get: get, byEmail: byEmail, create: create, ensureAdmin: ensureAdmin, update: update, setPassword: setPassword, verify: verify, genPassword: genPassword };
})();
