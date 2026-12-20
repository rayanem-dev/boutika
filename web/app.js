/* Boutika — coque de l'application : menu, routes, page d'accueil / connexion, démarrage. */
'use strict';
var NAV = [
  ['/', '🏠', 'Accueil', ['admin', 'chef', 'agent']],
  ['/caisse', '🧾', 'Caisse', ['admin', 'chef', 'agent']],
  ['/livraisons', '🚚', 'Livraisons', ['admin', 'chef', 'agent', 'livreur'], 'livraisons'],
  ['/produits', '📦', 'Produits', ['admin', 'chef', 'agent']],
  ['/stock', '📊', 'Stock', ['admin', 'chef'], 'stock'],
  ['/ventes', '🧮', 'Ventes', ['admin', 'chef', 'agent']],
  ['/clientele', '👥', 'Clients', ['admin', 'chef', 'agent']],
  ['/achats', '🛒', 'Achats', ['admin', 'chef']],
  ['/depenses', '💸', 'Dépenses', ['admin', 'chef']],
  ['/rapports', '📈', 'Rapports', ['admin', 'chef']],
  ['/equipe', '🧑‍🤝‍🧑', 'Équipe', ['admin']],
  ['/connexions', '🟢', 'Connexions', ['admin']],
  ['/reglages', '⚙️', 'Réglages', ['admin']],
  ['/apropos', 'ℹ️', 'À propos', ['admin'], null, 'client']
];
var OWNER_NAV = [['/clients', '🏬', 'Boutiques'], ['/prospects', '📨', 'Prospects'], ['/sauvegardes', '💾', 'Sauvegardes'], ['/version', '🏷️', 'Version']];
var PAGES_PUBLIQUES = { '/charte': function () { return CharteHtml(); }, '/nouveautes': function () { return NouveautesPage(); } };

function currentPath() { var p = (location.hash || '#/').slice(1) || '/'; return p.split('?')[0]; }
function go(path) { if (currentPath() === path) render(); else location.hash = '#' + path; }
function navClick(path) { return function (ev) { ev.preventDefault(); go(path); }; }
function role() { return S.user ? S.user.role : ''; }
function isStaff() { return role() === 'admin' || role() === 'chef'; }
function routeOk(path) {
  if (!S.user) return false; var all = NAV.concat(OWNER_NAV.map(function (n) { return [n[0], n[1], n[2], ['admin']]; }));
  if (OWNER_NAV.some(function (n) { return n[0] === path; })) return S.owner;
  var n = all.filter(function (x) { return x[0] === path; })[0];
  if (path === '/nouveautes' || path === '/charte' || path === '/aide') return true;
  if (path === '/apropos' && S.owner) return false;
  return !!n && n[3].indexOf(role()) >= 0;
}
function titleFor(path) { var n = NAV.concat(OWNER_NAV).filter(function (x) { return x[0] === path; })[0]; return n ? n[2] : path === '/nouveautes' ? 'Nouveautés' : path === '/aide' ? 'Aide' : 'Boutika'; }
function menuFor() {
  var items = NAV.filter(function (n) { return n[3].indexOf(role()) >= 0 && !(n[0] === '/apropos' && S.owner); });
  return S.owner ? items.concat(OWNER_NAV) : items;
}

function badgeDot(key) { var n = S.badges && key ? S.badges[key] : 0; return n ? h('span', { class: 'dot' }, n > 99 ? '99+' : n) : null; }
function loadBadges() { if (!S.user) return; call('badges').then(function (b) { var ch = JSON.stringify(b) !== JSON.stringify(S.badges); S.badges = b; if (ch) refreshDots(); }).catch(function () { /* silencieux */ }); }
function refreshDots() {
  document.querySelectorAll('[data-badge]').forEach(function (el) { var n = S.badges ? S.badges[el.getAttribute('data-badge')] : 0; var d = el.querySelector('.dot'); if (d) d.remove(); if (n) el.append(h('span', { class: 'dot' }, n > 99 ? '99+' : n)); });
}

/* ---------- Coque ---------- */
function Shell(path) {
  var items = menuFor(); var title = tr(titleFor(path));
  var link = function (n) { return h('a', { class: 'navlink' + (n[0] === path ? ' on' : ''), href: '#' + n[0], 'data-badge': n[4] || null, onclick: navClick(n[0]) }, h('span', { class: 'e' }, n[1]), tr(n[2]), badgeDot(n[4])); };
  var side = h('aside', { class: 'side' }, h('div', { class: 'brand' }, h('img', { src: 'logo.svg', alt: '' }), 'Boutika'),
    items.filter(function (n) { return !OWNER_NAV.some(function (o) { return o[0] === n[0]; }); }).map(link),
    S.owner ? [h('div', { class: 'navgroup' }, tr('Console éditeur')), OWNER_NAV.map(link)] : null);
  var ent = typeof entSelect === 'function' ? entSelect() : null;
  var top = h('header', { class: 'top' }, h('img', { class: 'brand-m', src: 'logo.svg', alt: '' }), h('h1', null, title), ent, S.installBtn || null, h('a', { class: 'helpbtn' + (path === '/aide' ? ' on' : ''), href: '#/aide', title: tr('Aide'), 'aria-label': tr('Aide'), onclick: navClick('/aide') }, '?'),
    h('button', { class: 'who ghost', type: 'button', 'aria-label': tr('Mon compte'), onclick: compteBox }, h('span', { class: 'nm muted' }, S.me.params.prestataire_nom || ''), h('span', { class: 'avatar' }, initials(S.user.nom))));
  var banner = S.back ? h('div', { class: 'banner' }, '🛟 ' + trf('Support : vous êtes dans l’espace de {nom}', { nom: S.back.societe }), h('button', { class: 'sm', type: 'button', onclick: function () { enterClient('', ''); } }, tr('Retour à l’administration'))) : null;
  var page = ROUTES[path] ? ROUTES[path]() : empty('🤔', 'Page introuvable');
  return h('div', { class: 'app' }, side, h('div', { class: 'shell-main' }, top, banner, h('main', { id: 'page' }, page)), tabbar(items, path));
}
function tabbar(items, path) {
  var r = role(); var primary = r === 'livreur' ? ['/livraisons'] : r === 'agent' ? ['/', '/caisse', '/ventes', '/livraisons'] : ['/', '/caisse', '/livraisons', '/produits'];
  var els = primary.map(function (p) { var n = items.filter(function (x) { return x[0] === p; })[0]; return n ? h('a', { href: '#' + n[0], class: n[0] === path ? 'on' : '', 'data-badge': n[4] || null, onclick: navClick(n[0]) }, h('span', { class: 'e' }, n[1]), tr(n[2]), badgeDot(n[4])) : null; }).filter(Boolean);
  els.push(h('button', { type: 'button', onclick: function () { plusBox(items, path); } }, h('span', { class: 'e' }, '☰'), tr('Plus')));
  return h('nav', { class: 'tabbar', style: 'grid-template-columns:repeat(' + els.length + ',1fr)' }, els);
}
function plusBox(items, path) {
  var m; var list = h('div', { class: 'list' }, items.map(function (n) { return h('a', { class: 'item click', href: '#' + n[0], style: 'text-decoration:none;color:inherit', onclick: function (ev) { ev.preventDefault(); m.close(); go(n[0]); } }, h('span', { class: 'ico' }, n[1]), h('div', { class: 'main' }, h('b', null, tr(n[2]))), badgeDot(n[4])); }),
    h('a', { class: 'item click', href: '#/aide', style: 'text-decoration:none;color:inherit', onclick: function (ev) { ev.preventDefault(); m.close(); go('/aide'); } }, h('span', { class: 'ico' }, '❓'), h('div', { class: 'main' }, h('b', null, tr('Aide')))),
    h('button', { class: 'item click', type: 'button', style: 'text-align:start', onclick: function () { m.close(); compteBox(); } }, h('span', { class: 'ico' }, '👤'), h('div', { class: 'main' }, h('b', null, tr('Mon compte')))));
  // Langue et thème (sur téléphone, les boutons flottants de basdepage sont masqués : ils gênaient la barre du bas)
  var lang = h('select', { 'aria-label': tr('Langue') }, [['fr', 'Français'], ['ar', 'العربية'], ['en', 'English']].map(function (l) { return h('option', { value: l[0] }, l[1]); })); lang.value = S.lang;
  lang.onchange = function () { BasDePage.langue(lang.value); m.close(); setLang(lang.value); if (window.BoutonInstaller) BoutonInstaller.maj({ langue: lang.value }); if (window.ThemeDynamique) ThemeDynamique.maj({ langue: lang.value }); };
  var theme = h('button', { type: 'button', onclick: function () { BasDePage.theme(BasDePage.theme() === 'dark' ? 'light' : 'dark'); theme.textContent = BasDePage.theme() === 'dark' ? '☀️ ' + tr('Mode clair') : '🌙 ' + tr('Mode sombre'); } }, BasDePage.theme() === 'dark' ? '☀️ ' + tr('Mode clair') : '🌙 ' + tr('Mode sombre'));
  m = modal('Menu', h('div', { class: 'stack' }, list, h('div', { class: 'card compact stack' }, h('b', null, tr('Préférences')), h('div', { class: 'row' }, field('Langue', lang), h('div', { class: 'auto', style: 'align-self:flex-end' }, theme)))));
}
function compteBox() {
  var m; var u = S.user; var a = h('input', { type: 'password', autocomplete: 'current-password' }); var b = h('input', { type: 'password', autocomplete: 'new-password' }); var box = msgBox(); var btn = h('button', { class: 'primary', type: 'submit' }, tr('Changer le mot de passe'));
  var form = h('form', { onsubmit: function (e) { e.preventDefault(); act(btn, box, function () { return call('monMotDePasse', { actuel: a.value, nouveau: b.value }); }, 'Mot de passe modifié').then(function (r) { if (r) { a.value = ''; b.value = ''; } }); } },
    h('div', { class: 'item', style: 'margin-bottom:12px' }, h('span', { class: 'ico' }, initials(u.nom)), h('div', { class: 'main' }, h('b', null, u.nom), h('small', null, u.email + ' · ' + tr(ROLE_LIB[u.role] || u.role)))),
    h('div', { class: 'stack' }, field('Mot de passe actuel', a), field('Nouveau mot de passe (8 caractères minimum)', b), box, btn),
    h('div', { class: 'foot' }, h('button', { type: 'button', class: 'danger', onclick: function () { m.close(); logout(); } }, tr('Se déconnecter'))));
  m = modal('Mon compte', form);
}
function logout() { call('logout').catch(function () {}).then(function () { sessionEnd(); }); }

/* ---------- Public : accueil, connexion, essai ---------- */
var MODELES_PUB = [['🏪', 'Kiosque', 'Boissons, snacks, recharges, presse'], ['💄', 'Cosmétique', 'Soins, maquillage, parfums, teintes et péremption'], ['🛒', 'Alimentation', 'Épicerie, vente au poids, dates limites'], ['🛍️', 'Commerce général', 'Tout autre commerce de détail']];
var FONCTIONS = [['🧾', 'Caisse rapide', 'Scan, recherche, remises, ticket imprimable, espèces, CCP ou crédit.'], ['🚚', 'Livraison', 'Tarifs par wilaya, livreurs, paiement à la livraison et remise des fonds.'], ['📦', 'Stock intelligent', 'Alertes de rupture et de péremption, inventaire, achats et fournisseurs.'],
  ['📈', 'Chiffres clairs', 'Chiffre d’affaires, bénéfice, produits les plus vendus, dépenses.'], ['🌍', 'Français · العربية · English', 'Interface multilingue, de droite à gauche en arabe, thème clair ou sombre.'], ['📱', 'Installable', 'Fonctionne sur téléphone, tablette et ordinateur, comme une vraie application.']];

function InvitationPage(token) {
  var box = msgBox(); var pw = h('input', { type: 'password', autocomplete: 'new-password', minlength: 8 }); var btn = h('button', { class: 'orange big', type: 'submit' }, tr('Enregistrer et entrer'));
  return asyncBlock(function () { return call('invitationInfo', token).then(function (i) {
    return h('form', { class: 'card auth', onsubmit: function (e) {
      e.preventDefault();
      act(btn, box, function () { return call('invitationAccepter', token, pw.value); }).then(function (r) { if (r) { saveSession(r.token); S.back = null; history.replaceState(null, '', '#/'); boot(); } });
    } }, h('h2', null, '🎁 ' + tr('Bienvenue') + ' — ' + i.nom), h('p', { class: 'muted' }, tr('Choisissez votre mot de passe pour ouvrir votre espace d’essai.')), h('p', null, h('b', null, i.email)),
      field('Mot de passe', pw), h('p', { class: 'muted', style: 'font-size:.82rem' }, tr('8 caractères minimum.')), box, btn);
  }).catch(function (e) { return h('section', { class: 'card' }, h('p', { class: 'msg err' }, tr(e.message))); }); });
}
function Public(path) {
  var inv = /^\/invitation\/([a-f0-9]{48})$/.exec(path);
  if (inv) return h('div', { class: 'landing' }, h('div', { class: 'wrap', style: 'padding-top:20px' }, h('button', { class: 'sm', onclick: function () { go('/'); } }, '← ' + tr('Retour')), InvitationPage(inv[1])));
  if (PAGES_PUBLIQUES[path]) return h('div', { class: 'landing' }, h('div', { class: 'wrap', style: 'padding-top:20px' }, h('button', { class: 'sm', onclick: function () { go('/'); } }, '← ' + tr('Retour')), PAGES_PUBLIQUES[path]()));
  var info = S.info; var barre = h('div', { class: 'row', style: 'justify-content:flex-end;padding:12px 16px 0' }, S.installBtn || null);
  var hero = h('section', { class: 'hero' }, h('img', { class: 'logo', src: 'logo.svg', alt: 'Boutika' }), h('h1', null, h('b', null, 'Boutika')), h('p', { class: 'lead' }, tr('La gestion de votre commerce, simple et belle : caisse, stock, livraison et chiffres.')),
    h('div', { class: 'pill-row', style: 'justify-content:center;margin-top:12px;flex-wrap:wrap' }, MODELES_PUB.map(function (m) { return h('span', { class: 'badge', style: 'font-size:.9rem;padding:5px 14px' }, m[0] + ' ' + tr(m[1])); })));
  var body = [];
  body.push(!info.installe ? InstallCard() : h('div', { class: 'auth' }, LoginCard()));
  if (info.installe) {
    body.push(h('div', { class: 'types' }, MODELES_PUB.map(function (m) { return h('div', { class: 'card type' }, h('div', { class: 'e' }, m[0]), h('h3', null, tr(m[1])), h('p', { class: 'muted' }, tr(m[2]))); })));
    body.push(h('div', { class: 'feat' }, FONCTIONS.map(function (f) { return h('div', { class: 'card' }, h('div', { class: 'e' }, f[0]), h('h3', null, tr(f[1])), h('p', { class: 'muted' }, tr(f[2]))); })));
    body.push(asyncBlock(function () { return call('entreprises').then(function (r) { return r.entreprises.length ? h('section', { class: 'card' }, h('h2', null, tr('Ils nous font confiance')), h('div', { class: 'bar' }, r.entreprises.map(function (e) { return h('span', { class: 'badge' }, e.nom); }))) : h('span'); }); }));
    body.push(EssaiCard());
  }
  return h('div', { class: 'landing' }, barre, hero, h('div', { class: 'wrap' }, body));
}
function InstallCard() {
  var f = { email: '', password: '', nom: '', cle: '' }; var box = msgBox(); var btn = h('button', { class: 'primary big', type: 'submit' }, tr('Installer'));
  var bind = function (k, type) { var el = h('input', { type: type || 'text', autocomplete: type === 'password' ? 'new-password' : 'off' }); el.oninput = function () { f[k] = el.value; }; return el; };
  return h('form', { class: 'card auth', onsubmit: function (e) {
    e.preventDefault(); act(btn, box, function () { return call('install', f.email, f.password, f.nom, f.cle); }).then(function (r) { if (r) { toast('Installation terminée : connectez-vous'); boot(); } });
  } }, h('h2', null, '🚀 ' + tr('Première installation')), h('p', { class: 'muted' }, tr('Créez le compte de l’éditeur. La clé d’installation est la propriété de script INSTALL_KEY (voir le guide).')),
    h('div', { class: 'stack' }, field('Nom', bind('nom')), field('E-mail', bind('email', 'email')), field('Mot de passe (8 caractères minimum)', bind('password', 'password')), field('Clé d’installation', bind('cle', 'password')), box, btn));
}
function LoginCard() {
  var multi = S.info.multi; var saved = ''; try { saved = localStorage.getItem('boutika-code') || ''; } catch (e) { /* ignore */ }
  var code = h('input', { value: (new URLSearchParams(location.search).get('c') || saved || '').toUpperCase(), placeholder: 'ex. HORIZON', autocapitalize: 'characters', autocomplete: 'organization' });
  var mail = h('input', { type: 'email', autocomplete: 'username', placeholder: 'vous@exemple.dz' }); var pw = h('input', { type: 'password', autocomplete: 'current-password' });
  var box = msgBox(); var btn = h('button', { class: 'primary big', type: 'submit' }, tr('Se connecter'));
  var nom = h('p', { class: 'muted', style: 'margin:0' }, S.info.prestataire ? '🏬 ' + S.info.prestataire : '');
  if (multi) code.onchange = function () { call('appInfo', code.value).then(function (i) { nom.textContent = i.prestataire ? '🏬 ' + i.prestataire : ''; }).catch(function (e) { nom.textContent = tr(e.message); }); };
  return h('form', { class: 'card', onsubmit: function (e) {
    e.preventDefault();
    act(btn, box, function () { return call('login', mail.value, pw.value, multi ? code.value : ''); }).then(function (r) {
      if (!r) return; try { if (multi) localStorage.setItem('boutika-code', code.value.toUpperCase()); } catch (er) { /* ignore */ }
      saveSession(r.token); S.back = null; boot();
    });
  } }, h('h2', null, '👋 ' + tr('Connexion')), multi ? field('Code entreprise', code) : null, nom, field('E-mail', mail), field('Mot de passe', pw), box, btn,
    multi ? h('p', { class: 'muted', style: 'margin-top:10px;font-size:.82rem' }, tr('Éditeur : code ADMIN.')) : null,
    S.info.demo ? h('button', { class: 'orange big', type: 'button', style: 'margin-top:10px;width:100%', title: tr('Identifiant et mot de passe : demo'), onclick: function () {
      act(btn, box, function () { return call('login', 'demo', 'demo', ''); }).then(function (r) { if (r) { saveSession(r.token); S.back = null; boot(); } });
    } }, '▶ ' + tr('Essayer la démo')) : null);
}
function EssaiCard() {
  var f = { societe: '', nom: '', email: '', tel: '', message: '', site: '' }; var type = '';
  var box = msgBox(); var btn = h('button', { class: 'orange big', type: 'submit' }, '🎁 ' + tr('Demander un essai gratuit'));
  var bind = function (k, type2, ph) { var el = h('input', { type: type2 || 'text', placeholder: ph || '' }); el.oninput = function () { f[k] = el.value; }; return el; };
  var sel = h('select', null, h('option', { value: '' }, '—'), MODELES_PUB.map(function (m) { return h('option', { value: tr(m[1]) }, m[0] + ' ' + tr(m[1])); })); sel.onchange = function () { type = sel.value; };
  var msg = h('textarea', { placeholder: tr('Parlez-nous de votre commerce (facultatif)') }); msg.oninput = function () { f.message = msg.value; };
  var trap = h('input', { name: 'site', tabindex: '-1', autocomplete: 'off', style: 'position:absolute;opacity:0;width:1px;height:1px;overflow:hidden;pointer-events:none', 'aria-hidden': 'true' }); trap.oninput = function () { f.site = trap.value; };
  return h('form', { class: 'card auth', onsubmit: function (e) {
    e.preventDefault(); var o = Object.assign({}, f, { message: (type ? '[' + type + '] ' : '') + f.message });
    act(btn, box, function () { return call('prospect', o); }).then(function (r) { if (r) { box.show('✓ ' + tr('Merci ! Nous vous recontactons très vite.'), true); e.target.reset(); } });
  } }, h('h2', null, '🎁 ' + tr('Essai gratuit')), h('p', { class: 'muted' }, tr('Décrivez votre commerce : nous préparons votre espace de démonstration.')),
    h('div', { class: 'stack' }, field('Nom du commerce', bind('societe')), field('Votre nom', bind('nom')), field('E-mail', bind('email', 'email')), field('Téléphone', bind('tel', 'tel')), field('Type de commerce', sel), field('Message', msg), trap, box, btn));
}
function CharteHtml() {
  return asyncBlock(function () { return call('charte').then(function (c) { return h('section', { class: 'card' }, h('h2', null, tr('Confidentialité')), c.sections.map(function (s) { return h('div', null, h('h3', null, s.titre), h('p', { class: 'muted' }, s.texte)); }), h('p', { class: 'muted' }, tr('Éditeur') + ' : ' + c.editeur)); }); });
}

/* ---------- Démarrage ---------- */
function devineLangue() { var l = String(navigator.language || 'fr').slice(0, 2); return l === 'ar' || l === 'en' ? l : 'fr'; }
function montePied() {
  if (S.footerMounted || !S.info) return; S.footerMounted = true;
  BasDePage.monter({ cible: '#pied', nom: 'Boutika', version: S.info.version, versionLien: '#/nouveautes', comparer: { urlSite: (S.info.shell || '') + 'version.json' }, copyright: S.info.copyright || '© 2026 JawlaDev — Tous droits réservés',
    copyrightLien: { texte: 'JawlaDev', href: 'https://jawladev.com/' }, liens: [{ label: 'Confidentialité', href: '#/charte' }], actualiser: function () { S.verCheck = null; boot(); },
    langues: [['fr', 'Français'], ['ar', 'العربية'], ['en', 'English']], langue: devineLangue(), surLangue: function (c) { setLang(c); if (window.BoutonInstaller) BoutonInstaller.maj({ langue: c }); if (window.ThemeDynamique) ThemeDynamique.maj({ langue: c }); }, cle: 'boutika', t: tr });
  S.lang = BasDePage.langue(); document.documentElement.lang = S.lang; BasDePage.maj({});
  S.installBtn = BoutonInstaller.monter({ nom: 'Boutika', icone: 'icons/icon-192.png', langue: S.lang, serviceWorker: 'sw.js', cible: h('span') });   // pastille « Installer » : placée dans la barre du haut ou en tête de l'accueil, visible tant que l'application n'est pas installée
}
/* Thème saisonnier (brique themedynamique) : décor complet sur l'accueil public et la connexion, version discrète « travail » une fois connecté (caisse, gestion) */
function monteTheme() {
  if (!window.ThemeDynamique) return;
  var mode = S.user ? 'travail' : 'accueil', ent = S.user ? document.querySelector('header.top') : null;
  if (S.themeMode === mode && S.themeEnt === ent) return; S.themeMode = mode; S.themeEnt = ent;   // l'en-tête est reconstruit à chaque écran : on repose le décor dessus
  ThemeDynamique.monter({ langue: S.lang, mode: mode, entete: S.user ? 'header.top' : '', cadres: S.user ? '.pos .cart, .kpi' : '', theme: { a: 'var(--accent)', z: 4 } });
}
function render() {
  var root = document.getElementById('root'); if (!root) return;
  document.body.classList.toggle('has-tabbar', !!S.user);
  if (!S.info) { root.replaceChildren(loading()); return; }
  var path = currentPath();
  if (S.user && !routeOk(path)) { path = role() === 'livreur' ? '/livraisons' : '/'; if (currentPath() !== path) { history.replaceState(null, '', '#' + path); } }
  S.path = path; window.scrollTo(0, 0);
  root.replaceChildren(S.user ? Shell(path) : Public(path));
  monteTheme();
  document.title = (S.user ? tr(titleFor(path)) + ' · ' : '') + 'Boutika';
}
function setMe(me) { S.me = me; S.user = me.user; S.owner = !!me.owner; S.clientsFetched = false; }
function boot() {
  var qs = new URLSearchParams(location.search); var saved = ''; try { saved = localStorage.getItem('boutika-code') || ''; } catch (e) { /* ignore */ }
  var tk = null; try { tk = sessionStorage.getItem('tk') || localStorage.getItem('boutika-tk'); S.back = JSON.parse(sessionStorage.getItem('bk') || 'null'); } catch (e) { S.back = null; }
  if (!S.token && tk) S.token = tk; if (!tk) S.token = null;
  try { S.clientsList = JSON.parse(sessionStorage.getItem('cl') || 'null') || undefined; } catch (e) { /* ignore */ }
  render();
  var code = (qs.get('c') || saved || '').toUpperCase();
  call('appInfo', code).catch(function () { return call('appInfo', ''); }).then(function (info) { S.info = info; montePied(); }).then(function () {
    if (!S.token) return null;
    return call('me').then(setMe).catch(function () { S.token = null; S.user = null; try { sessionStorage.removeItem('tk'); localStorage.removeItem('boutika-tk'); } catch (e) { /* ignore */ } });
  }).then(function () { if (!S.token) { S.user = null; S.me = null; } render(); loadBadges(); }).catch(function (e) { document.getElementById('root').replaceChildren(h('div', { class: 'wrap', style: 'padding-top:40px' }, h('p', { class: 'msg err' }, tr(e.message)), h('button', { onclick: boot }, tr('Réessayer')))); });
}
window.addEventListener('hashchange', render);
setInterval(function () { if (S.user && !document.hidden) loadBadges(); }, 45000);
