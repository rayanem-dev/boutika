/**
 * Authentification : connexion (e-mail + mot de passe + code entreprise), sessions (cache du script), présence « en ligne » et journal des connexions.
 * La seconde moitié (journal, activité, session support) vient de la brique comptespreme (lib/comptespreme/serveur/auth-support.gs), recopiée telle quelle.
 */
var Auth = (function () {
  function login(email, password, code) {
    Tenants.use(code);
    email = email_(email);
    var cache = CacheService.getScriptCache(); var key = 'LF_' + (Store.tenantCode() || 'MAIN') + '_' + email; var n = Number(cache.get(key) || 0);
    if (n >= 8) throw httpErr_('Trop de tentatives : réessayez dans 10 minutes');
    var a = Agents.byEmail(email);
    if (!Agents.verify(a, password)) { cache.put(key, String(n + 1), 600); throw httpErr_('E-mail ou mot de passe incorrect'); }
    cache.remove(key);
    noteLogin(Store.tenantCode(), a);
    return openSession(Tenants.normCode(code), a);
  }
  // Retrouve l'utilisateur d'une session et positionne la boutique correspondante (refuse un client suspendu ou à licence expirée).
  function resume(token) {
    if (!token) throw httpErr_('Session expirée : reconnectez-vous', 'AUTH');
    var v = CacheService.getScriptCache().get('S_' + token);
    if (!v) throw httpErr_('Session expirée : reconnectez-vous', 'AUTH');
    var p = v.split('|'); var code = p[0];
    if (!code && Tenants.multi()) code = CFG.CODE_EDITEUR;
    Tenants.use(code);
    var a = Agents.get(p[1]);
    if (!a || a.actif !== '1') throw httpErr_('Compte désactivé', 'AUTH');
    touch(Store.tenantCode(), a.id);
    return a;
  }
  function logout(token) { if (token) CacheService.getScriptCache().remove('S_' + token); return true; }


  function tkey(code) { return code || 'MAIN'; }

  function journalAdd(code, agent) {
    var props = PropertiesService.getScriptProperties(); var list = [];
    try { list = JSON.parse(props.getProperty('LOG_ALL') || '[]'); } catch (e) { list = []; }
    list.unshift([new Date().toISOString(), code || '', String(agent.nom || '').slice(0, 40), agent.role || '']);
    list = list.slice(0, 60); var s = JSON.stringify(list);
    while (s.length > 8500 && list.length > 5) { list.pop(); s = JSON.stringify(list); }
    props.setProperty('LOG_ALL', s);
  }

  function journalSupport(code, user, cible) { try { journalAdd(code, { nom: 'Support → ' + (cible && cible.nom || user && user.nom || 'éditeur'), role: 'support' }); } catch (e) { Logger.log('Accès support non journalisé : ' + e.message); } }

  function journal() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('LOG_ALL') || '[]'); } catch (e) { return []; } }

  function noteLogin(code, agent) {
    var agentId = agent.id;
    try {
      var props = PropertiesService.getScriptProperties(); var k = 'LC_' + tkey(code) + '_' + agentId; var v = {};
      try { v = JSON.parse(props.getProperty(k) || '{}'); } catch (e) { v = {}; }
      var now = new Date().toISOString();
      props.setProperty(k, JSON.stringify({ last: now, prev: v.last || '', n: (Number(v.n) || 0) + 1 }));
      touch(code, agentId, true); journalAdd(code, agent);
    } catch (e) { Logger.log('Connexion non notée : ' + e.message); }
  }

  function touch(code, agentId, force) {
    try {
      var cache = CacheService.getScriptCache(); var k = 'PRES_' + tkey(code); var m = {};
      try { m = JSON.parse(cache.get(k) || '{}'); } catch (e) { m = {}; }
      var now = Date.now();
      if (!force && m[agentId] && now - m[agentId] < 60000) return; // au plus une écriture par minute et par personne
      m[agentId] = now;
      Object.keys(m).forEach(function (id) { if (now - m[id] > 3600000) delete m[id]; });
      cache.put(k, JSON.stringify(m), 3600);
    } catch (e) { /* présence facultative */ }
  }

  function activity() {
    var code = Store.tenantCode(); var props = PropertiesService.getScriptProperties(); var all = props.getProperties(); var m = {};
    try { m = JSON.parse(CacheService.getScriptCache().get('PRES_' + tkey(code)) || '{}'); } catch (e) { m = {}; }
    var now = Date.now();
    return Store.readTable('Agents').filter(function (a) { return a.actif === '1' && a.type !== 'vehicule'; }).map(function (a) {
      var v = {}; try { v = JSON.parse(all['LC_' + tkey(code) + '_' + a.id] || '{}'); } catch (e) { v = {}; }
      var seen = m[a.id] || 0;
      return { id: a.id, nom: a.nom, role: a.role, contrat: a.contrat, email: a.email, en_ligne: !!seen && now - seen < ONLINE_SECONDS * 1000,
        vu: seen ? new Date(seen).toISOString() : '', derniere: v.last || '', precedente: v.prev || '', n: Number(v.n) || 0 };
    }).sort(function (x, y) { return (y.en_ligne - x.en_ligne) || (x.derniere < y.derniere ? 1 : x.derniere > y.derniere ? -1 : String(x.nom).localeCompare(String(y.nom), 'fr')); });
  }

  function openSession(code, agent) {
    var token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
    CacheService.getScriptCache().put('S_' + token, code + '|' + agent.id, CFG.SESSION_SECONDS);
    return { token: token, user: Agents.publicAgent(agent) };
  }


  return { login: login, resume: resume, logout: logout, openSession: openSession, journal: journal, journalSupport: journalSupport, activity: activity, touch: touch, noteLogin: noteLogin };
})();
