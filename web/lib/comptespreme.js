// Interface du compte suprême, extraite de App.html (les fonctions h(), call(), act(), msgBox(), field(), asyncBlock(), frDate()… sont celles du projet).
// Menu : le compte suprême ajoute Clients, Prospects, Connexions, Version au menu et retire « À propos » ; sélecteur d'entreprise et d'utilisateur dans l'en-tête (entSelect).

function setBack(b) { S.back = b; S.badges = null; S.announced = {}; try { if (b) sessionStorage.setItem('bk', JSON.stringify(b)); else sessionStorage.removeItem('bk'); } catch (e) { /* ignore */ } }

function enterClient(code, userId) {
  var ownerTok = S.back ? S.back.token : S.token;
  var quitter = S.back ? call('logout').catch(function () {}) : Promise.resolve();
  quitter.then(function () {
    S.token = ownerTok; try { sessionStorage.setItem('tk', ownerTok); } catch (e) { /* ignore */ }
    if (!code) { setBack(null); S.path = null; boot(); return; }
    call('clientAcces', code, userId || '').then(function (r) {
      setBack({ token: ownerTok, societe: r.societe, code: r.code }); S.token = r.token; S.owner = false; S.path = null; try { sessionStorage.setItem('tk', r.token); } catch (e) { /* ignore */ }
      boot();
    }).catch(function (e) { setBack(null); toast(e.message); boot(); });
  });
}

function entSelect() {
  if (!S.owner && !S.back) return null;
  if (S.owner && !S.clientsFetched && !S.clientsLoading) { S.clientsLoading = true; call('clients').then(function (r) { S.clientsFetched = true; S.clientsList = r.clients.map(function (c) { return { code: c.code, nom: c.nom }; }); try { sessionStorage.setItem('cl', JSON.stringify(S.clientsList)); } catch (e) { /* ignore */ } S.clientsLoading = false; render(); }).catch(function () { S.clientsLoading = false; }); }
  var cur = S.back ? S.back.code : '';
  var sel = h('select', { class: 'entsel', title: 'Changer d’entreprise', 'aria-label': 'Entreprise' }, h('option', { value: '' }, 'Mon espace (éditeur)'),
    (S.clientsList || (S.back ? [{ code: S.back.code, nom: S.back.societe }] : [])).map(function (c) { return h('option', { value: c.code }, c.nom + ' (' + c.code + ')'); }));
  sel.value = cur; sel.onchange = function () { enterClient(sel.value, ''); };
  if (!S.back) return sel;
  // Deuxième liste : les utilisateurs de l'entreprise (chargée avec la session de l'éditeur, conservée pour revenir).
  var usel = h('select', { class: 'entsel', title: 'Se connecter comme cet utilisateur', 'aria-label': 'Utilisateur' });
  function fill(list) {
    usel.replaceChildren.apply(usel, list.map(function (u) { return h('option', { value: u.id }, u.nom + ' — ' + tr(ROLE_LIB[u.role] || u.role)); }));
    if (S.user && list.some(function (u) { return u.id === S.user.id; })) usel.value = S.user.id;
  }
  S.usersByCode = S.usersByCode || {};
  fill(S.usersByCode[S.back.code] || (S.user ? [{ id: S.user.id, nom: S.user.nom, role: S.user.role }] : []));
  if (!S.usersByCode[S.back.code]) {
    new Promise(function (resolve, reject) { google.script.run.withSuccessHandler(function (r) { return r && r.ok ? resolve(r.data) : reject(new Error('x')); }).withFailureHandler(reject).rpc(S.back.token, 'clientUtilisateurs', [S.back.code]); })
      .then(function (list) { S.usersByCode[S.back.code] = list; fill(list); }).catch(function () { /* liste indisponible : l'administrateur reste sélectionné */ });
  }
  usel.onchange = function () { if (usel.value && (!S.user || usel.value !== S.user.id)) enterClient(S.back.code, usel.value); };
  return h('span', { class: 'entwrap' }, sel, usel);
}

function ProspectsPage() {
  var wrap = h('div', { style: 'display:grid;gap:16px' });
  var STAT = ['nouveau', 'contacté', 'converti', 'rejeté'];
  var lastMsg = null;
  function load() { wrap.replaceChildren(loading()); call('prospects').then(draw).catch(function (e) { wrap.replaceChildren(h('p', { class: 'msg err' }, e.message)); }); }
  function draw(list) {
    var rows = list.map(function (p) {
      var s = h('select', null, STAT.map(function (x) { return h('option', { value: x }, x); })); s.value = p.statut;
      var note = h('input', { value: p.note || '', placeholder: 'note' }); var m = msgBox();
      var save = function () { act(s, m, function () { return call('prospectUpdate', p.id, { statut: s.value, note: note.value }); }, 'Enregistré'); };
      s.onchange = save; note.onchange = save;
      var cell = h('td', { class: 'actions' });
      if (p.statut !== 'converti') {
        var code = h('input', { placeholder: 'code, ex. HORIZON', style: 'width:130px' }); var jours = h('input', { type: 'number', value: 30, style: 'width:70px', title: "durée de l'essai (jours)" });
        var mail = h('input', { type: 'checkbox', checked: true }); var b = h('button', { type: 'button', class: 'primary' }, "Créer l'essai"); var cm = msgBox();
        b.onclick = function () {
          act(b, cm, function () { return call('prospectConvertir', p.id, { code: code.value, jours: Number(jours.value) || 30, envoyer: mail.checked }); }).then(function (r) {
            if (!r) return; lastMsg = h('div', { class: 'card' }, h('p', { class: 'msg ok' }, 'Essai « ' + r.client.nom + ' » créé' + (r.envoye ? ' et message envoyé à ' + p.email : '') + '.'), h('pre', { style: 'white-space:pre-wrap' }, r.message)); load();
          });
        };
        cell.append(code, ' ', jours, ' j ', h('label', { class: 'inline' }, mail, ' mail'), ' ', b, cm);
      } else cell.append(p.client ? 'Client : ' + p.client : '');
      return h('tr', null, h('td', null, String(p.date).slice(0, 10)), h('td', null, h('b', null, p.societe), h('small', null, p.nom + (p.tel ? ' · ' + p.tel : ''))), h('td', null, h('a', { href: 'mailto:' + p.email }, p.email), p.message ? h('small', null, p.message) : null), h('td', null, s, m), h('td', null, note), cell);
    });
    wrap.replaceChildren(lastMsg || h('span'), h('section', { class: 'card' }, h('h2', null, "Demandes d'essai (" + list.length + ')'),
      h('p', { class: 'muted' }, "Reçues depuis le formulaire « Demander un essai » de la page d'accueil. « Créer l'essai » prépare l'espace du prospect (espace vierge, compte gérant, licence d'essai) et peut lui envoyer ses accès par e-mail."),
      list.length ? h('div', { class: 'gridwrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, ['Date', 'Société', 'Contact', 'Statut', 'Note', 'Action'].map(function (t) { return h('th', null, t); }))), h('tbody', null, rows))) : h('p', { class: 'muted' }, 'Aucune demande pour le moment.')));
  }
  load();
  return wrap;
}

function ClientsPage() {
  var wrap = h('div', { style: 'display:grid;gap:16px' });
  var lastRes = null; // message de bienvenue du dernier client créé (conservé après rechargement de la liste)
  var open = {}; // clients dont le panneau « Administrateur » est ouvert
  function copy(text, btn) { try { navigator.clipboard.writeText(text).then(function () { var t = btn.textContent; btn.textContent = tr('Copié ✓'); setTimeout(function () { btn.textContent = t; }, 1500); }); } catch (e) { window.prompt('Copiez :', text); } }
  function load() { wrap.replaceChildren(loading()); call('clients').then(function (r) { S.clientsFetched = true; S.clientsList = r.clients.map(function (c) { return { code: c.code, nom: c.nom }; }); try { sessionStorage.setItem('cl', JSON.stringify(S.clientsList)); } catch (e) { /* ignore */ } var es = document.querySelector('.entsel'); if (es) { var v = es.value; es.replaceChildren.apply(es, [h('option', { value: '' }, 'Mon espace (éditeur)')].concat(S.clientsList.map(function (c) { return h('option', { value: c.code }, c.nom + ' (' + c.code + ')'); }))); es.value = v; } return r; }).then(draw).catch(function (e) { wrap.replaceChildren(h('p', { class: 'msg err' }, e.message)); }); }
  function draw(data) {
    var f = { code: '', nom: '', admin_email: '', admin_nom: '', contact: '', fin_licence: '', statut: 'actif', partager_lecture: false };
    var share = h('input', { type: 'checkbox' }); share.onchange = function () { f.partager_lecture = share.checked; };
    var bind = function (k, type, ph) { var el = h('input', { type: type || 'text', placeholder: ph || '' }); el.oninput = function () { f[k] = el.value; }; return el; };
    var st = h('select', null, h('option', { value: 'actif' }, 'Actif'), h('option', { value: 'essai' }, 'Essai')); st.onchange = function () { f.statut = st.value; };
    var box = msgBox(); var res = h('div'); if (lastRes) res.append(lastRes); var btn = h('button', { class: 'primary' }, 'Créer le client');
    var form = h('form', { class: 'card compact', onsubmit: function (ev) {
      ev.preventDefault();
      act(btn, box, function () { return call('clientCreate', f); }, 'Client créé').then(function (r) {
        if (!r) return;
        var cp = h('button', { type: 'button' }, 'Copier le message'); cp.onclick = function () { copy(r.message, cp); };
        var to = h('input', { type: 'email', value: r.admin.email, style: 'min-width:240px' }); var sm = msgBox(); var sb = h('button', { type: 'button', class: 'primary' }, 'Envoyer par e-mail');
        sb.onclick = function () { act(sb, sm, function () { return call('clientEnvoyer', to.value, r.message, r.client.nom); }).then(function (x) { if (x) sm.show('✓ Message envoyé à ' + x.to + '.', true); }); };
        lastRes = h('div', null, h('p', { class: 'msg ok' }, 'Espace « ' + r.client.nom + ' » prêt : espace vierge créé, compte administrateur ' + r.admin.email + '.'), h('pre', { class: 'card', style: 'white-space:pre-wrap' }, r.message), h('div', { class: 'sendbar' }, cp, ' ', to, sb), sm);
        load();
      });
    } }, h('h2', null, 'Nouveau client'), h('p', { class: 'muted' }, "Crée un espace vierge pour ce client, son compte administrateur et son code entreprise. Le message de bienvenue (lien, code, mot de passe provisoire) est prêt à envoyer."),
      h('div', { class: 'row' }, field('Code entreprise', bind('code', 'text', 'ex. HORIZON')), field('Société', bind('nom'), 'grow2'), field('Statut', st)),
      h('div', { class: 'row' }, field("E-mail de l'administrateur", bind('admin_email', 'email'), 'grow2'), field("Nom de l'administrateur", bind('admin_nom')), field('Contact', bind('contact')), field('Fin de licence', bind('fin_licence', 'date'))),
      h('label', { class: 'inline' }, share, " Donner à l'administrateur du client un accès en lecture au classeur Google (déconseillé : il contient les empreintes des mots de passe ; l'application n'en a pas besoin)"),
      box, btn);
    function adminPanel(c, redraw) {
      var box = msgBox(); var body = h('div', null, loading());
      call('clientAdmins', c.code).then(function (list) {
        if (!list.length) { body.replaceChildren(h('p', { class: 'muted' }, 'Aucun gérant (administrateur) dans ce classeur.')); return; }
        var cur = list[0]; var sel = h('select', null, list.map(function (a) { return h('option', { value: a.id }, a.nom + ' — ' + a.email); }));
        var email = h('input', { type: 'email', value: cur.email }); var nom = h('input', { value: cur.nom }); var pw = h('input', { placeholder: 'laisser vide = inchangé' });
        sel.onchange = function () { cur = list.filter(function (a) { return a.id === sel.value; })[0]; email.value = cur.email; nom.value = cur.nom; pw.value = ''; };
        var save = h('button', { class: 'primary', type: 'button' }, 'Enregistrer'); var reset = h('button', { type: 'button' }, 'Réinitialiser le mot de passe');
        var show = function (r) { if (!r) return; cur.email = r.email; cur.nom = r.nom; box.show('✓ Gérant mis à jour : ' + r.email + (r.password ? ' — mot de passe : ' + r.password + ' (à communiquer)' : '') + '.', true); pw.value = ''; };
        save.onclick = function () { act(save, box, function () { return call('clientAdminUpdate', c.code, { id: cur.id, email: email.value, nom: nom.value, password: pw.value }); }).then(show); };
        reset.onclick = function () { if (window.confirm('Générer un nouveau mot de passe provisoire pour ' + cur.email + ' ?')) act(reset, box, function () { return call('clientAdminUpdate', c.code, { id: cur.id, reinit: true }); }).then(show); };
        body.replaceChildren.apply(body, [list.length > 1 ? field('Gérant', sel) : null, h('div', { class: 'row' }, field('E-mail (identifiant de connexion)', email, 'grow2'), field('Nom', nom), field('Nouveau mot de passe', pw)), h('div', { class: 'sendbar' }, save, reset)].filter(Boolean));
      }).catch(function (e) { body.replaceChildren(h('p', { class: 'msg err' }, e.message)); });
      return h('div', { class: 'compact', style: 'padding:6px 0' }, body, box);
    }
    var rows = [];
    data.clients.forEach(function (c) {
      var s = h('select', { disabled: c.principal }, ['actif', 'essai', 'suspendu'].map(function (x) { return h('option', { value: x }, { actif: 'Actif', essai: 'Essai', suspendu: 'Suspendu' }[x]); })); s.value = c.statut;
      var d = h('input', { type: 'date', value: c.fin_licence });
      var vit = h('input', { type: 'checkbox', checked: !!c.vitrine, title: "Afficher cette entreprise dans la liste « Ils nous font confiance » de la page d'accueil (avec son accord)" });
      var m = msgBox();
      var apply = function () { act(s, m, function () { return call('clientUpdate', c.code, { statut: s.value, fin_licence: d.value }); }, 'Enregistré'); };
      s.onchange = apply; d.onchange = apply;
      vit.onchange = function () { act(vit, m, function () { return call('clientUpdate', c.code, { vitrine: vit.checked }); }, 'Enregistré'); };
      var cl = h('button', { type: 'button' }, 'Copier le lien'); cl.onclick = function () { copy(c.lien, cl); };
      var tst = h('button', { type: 'button' }, 'Tester l\'accès'); var tm = msgBox();
      tst.onclick = function () { act(tst, tm, function () { return call('clientTest', c.code); }).then(function (r) { if (r) tm.show(r.ok ? '✓ Classeur « ' + r.classeur + ' » ouvert : ' + r.onglets + ' onglets, ' + r.administrateurs + ' administrateur(s), ' + r.agents + ' agent(s). Adresse : ' + r.adresse + '.' : r.detail, r.ok); }); };
      var adm = h('button', { type: 'button', title: "Changer l'e-mail et le mot de passe du gérant de cette entreprise" }, 'Gérant : e-mail / mot de passe'); adm.onclick = function () { open[c.code] = !open[c.code]; draw(data); };
      var enter = h('button', { type: 'button', class: 'primary', disabled: c.statut === 'suspendu', title: c.statut === 'suspendu' ? 'Client suspendu : réactivez-le (Statut) pour entrer' : "Ouvrir l'espace de ce client avec tous les droits de son administrateur (sans mot de passe)" }, 'Entrer dans l\u2019espace'); var enm = msgBox();
      enter.onclick = function () {
        act(enter, enm, function () { return call('clientAcces', c.code); }).then(function (r) {
          if (!r) return;
          setBack({ token: S.token, societe: r.societe, code: r.code }); S.token = r.token; S.owner = false; S.path = null; try { sessionStorage.setItem('tk', r.token); } catch (e) { /* ignore */ }
          boot();
        });
      };
      var del = h('button', { type: 'button', class: 'danger', disabled: c.principal, title: c.principal ? 'Le classeur principal ne se supprime pas' : '' }, 'Supprimer');
      var dm = msgBox();
      del.onclick = function () {
        var t = window.prompt('Supprimer le client « ' + c.nom + ' » ? Son classeur part à la corbeille Drive et son accès est coupé.\nTapez son code (' + c.code + ') pour confirmer :');
        if (t === null) return;
        act(del, dm, function () { return call('clientDelete', c.code, t); }).then(function (r) { if (r) { lastRes = h('p', { class: 'msg ok' }, 'Client ' + r.supprime + ' supprimé (classeur à la corbeille de Drive, récupérable 30 jours).'); load(); } });
      };
      var ex = h('input', { value: c.exec_url || '', placeholder: 'Hébergé (déploiement commun)' }); var em = msgBox();
      ex.onchange = function () { act(ex, em, function () { return call('clientUpdate', c.code, { exec_url: ex.value }); }, 'Enregistré'); };
      rows.push(h('tr', { class: c.statut === 'suspendu' ? 'off' : '' }, h('td', null, h('b', null, c.code), c.principal ? h('small', null, 'classeur principal') : null), h('td', null, c.nom, c.contact ? h('small', null, c.contact) : null), h('td', null, s), h('td', null, d, m), h('td', { style: 'text-align:center' }, vit), h('td', null, ex, em), h('td', { class: 'actions' }, cl, ' ', tst, ' ', enter, ' ', adm, ' ', del, c.classeur ? h('a', { href: c.classeur, target: '_blank', rel: 'noopener', style: 'margin-left:8px' }, 'Classeur') : null, tm, dm, enm)));
      if (open[c.code]) rows.push(h('tr', null, h('td', { colspan: 7 }, adminPanel(c))));
    });
    // Contact de l'éditeur : affiché aux clients (onglet « À propos »)
    var cbox = msgBox(); var cardContact = h('section', { class: 'card compact' }, h('h2', null, 'Mon contact (affiché à mes clients)'), loading());
    call('editeurContact').then(function (k) {
      var nom = h('input', { value: k.nom }); var mail = h('input', { type: 'email', value: k.email, placeholder: 'reçoit les commentaires des clients' }); var tel = h('input', { value: k.tel });
      var sv = h('button', { class: 'primary', type: 'button' }, 'Enregistrer');
      sv.onclick = function () { act(sv, cbox, function () { return call('editeurContactSave', { nom: nom.value, email: mail.value, tel: tel.value }); }, 'Contact enregistré'); };
      cardContact.replaceChildren(h('h2', null, 'Mon contact (affiché à mes clients)'), h('p', { class: 'muted' }, "Les clients voient ce contact dans leur onglet « À propos » et vous écrivent à cette adresse e-mail."),
        h('div', { class: 'row' }, field('Nom', nom), field('E-mail', mail, 'grow2'), field('Téléphone', tel)), cbox, sv);
    }).catch(function (e) { cardContact.replaceChildren(h('p', { class: 'msg err' }, e.message)); });
    wrap.replaceChildren(form, res, h('section', { class: 'card' }, h('h2', null, 'Clients (' + data.clients.length + ')'),
      h('p', { class: 'muted' }, "Suspendre ou laisser expirer la licence bloque aussitôt la connexion et les sessions ouvertes de ce client, sans toucher aux autres. Le lien d'invitation fonctionne aussi en QR code."),
      h('div', { class: 'gridwrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, ['Code', 'Société', 'Statut', 'Fin de licence', 'Vitrine', 'Adresse /exec dédiée (facultatif)', 'Actions'].map(function (t) { return h('th', null, t); }))), h('tbody', null, rows)))), cardContact);
  }
  load();
  return wrap;
}

function cmpVer(a, b) { var x = String(a).split('.').map(Number); var y = String(b).split('.').map(Number); for (var i = 0; i < 3; i += 1) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0) ? 1 : -1; } return 0; }

function checkVersion(force) {
  if (!force && S.verCheck && Date.now() - S.verCheck.t < 120000) return S.verCheck.p;
  var srv = (S.info && S.info.version) || '?'; var base = (S.info && S.info.shell) || '';
  var p = fetch(base + 'version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { var v = String(j.version || '?'); return { srv: srv, site: v, c: cmpVer(srv, v) }; }).catch(function () { return { srv: srv, site: '', c: null }; });
  S.verCheck = { t: Date.now(), p: p }; return p;
}

function VersionPage() {
  var site = h('span', null, '…'); var verdict = h('p', { class: 'muted' }, 'Vérification…'); var srv = (S.info && S.info.version) || '?';
  var card = h('section', { class: 'card' }, h('h2', null, 'Version'), h('p', { class: 'muted' }, 'Site : ', site), h('p', { class: 'muted' }, 'Serveur : v' + srv), verdict);
  checkVersion(true).then(function (r) {
    if (r.c === null) { site.textContent = 'indisponible'; verdict.textContent = tr('Impossible de lire la version du site.'); return; }
    site.textContent = 'v' + r.site;
    if (r.c === 0) { verdict.className = ''; verdict.style.color = 'var(--pos)'; verdict.textContent = tr('✓ Tout est à jour'); }
    else if (r.c < 0) { verdict.className = 'msg warn'; verdict.textContent = tr('⚠ Le serveur est en retard : v' + r.srv + ' au lieu de v' + r.site + '. À déployer.'); }
    else { verdict.className = 'msg warn'; verdict.textContent = tr('⚠ Le site est en retard : v' + r.site + ' au lieu de v' + r.srv + '. À publier (patientez 1 à 2 minutes).'); }
  });
  // Présentation des nouveautés : les dernières versions, avec accès à tout l'historique.
  var news = asyncBlock(function () {
    return call('changelogMoi').then(function (c) {
      return h('section', { class: 'card' }, h('h2', null, 'Dernières nouveautés'),
        c.versions.slice(0, 3).map(function (v) {
          return h('article', { class: 'release' }, h('h3', null, 'Version ' + v.v, h('small', null, frDate(v.date) + ' · ' + v.titre)), h('ul', null, v.points.map(function (p) { return h('li', null, p); })));
        }), h('p', null, h('a', { href: '#/nouveautes', onclick: navClick('/nouveautes') }, 'Voir tout l\u2019historique des versions')));
    });
  });
  return h('div', { style: 'display:grid;gap:16px' }, card, news);
}

function AProposPage() {
  return asyncBlock(function () {
    return call('apropos').then(function (a) {
      var L = a.licence; var etat = { actif: ['Actif', 'acceptee'], essai: ['Période d\'essai', 'en_attente'], suspendu: ['Suspendu', 'refusee'] }[L.statut] || [L.statut, ''];
      var fin = L.illimitee ? 'Sans date de fin' : (L.jours < 0 ? 'Expirée le ' + frDate(L.fin) : frDate(L.fin) + (L.jours === 0 ? " (aujourd'hui)" : ' — il reste ' + plural(L.jours, 'jour')));
      var k = a.editeur;
      var sujet = h('input', { placeholder: 'Objet (facultatif)', maxlength: 120 }); var msg = h('textarea', { rows: 5, maxlength: 4000, placeholder: 'Votre commentaire, une question, un problème rencontré…' });
      var box = msgBox(); var send = h('button', { class: 'primary' }, "Envoyer à l'administrateur");
      var form = h('form', { class: 'card', onsubmit: function (ev) {
        ev.preventDefault();
        act(send, box, function () { return call('commentaire', { sujet: sujet.value, message: msg.value }); }, 'Message envoyé : vous recevrez la réponse par e-mail.').then(function (r) { if (r) { sujet.value = ''; msg.value = ''; } });
      } }, h('h2', null, 'Envoyer un commentaire'), h('p', { class: 'muted' }, "Votre message part par e-mail à l'administrateur de l'application ; la réponse arrive sur votre adresse e-mail."), field('Objet', sujet), field('Message', msg), box, send);
      return h('div', { style: 'display:grid;gap:16px' },
        h('section', { class: 'card' }, h('h2', null, 'Ma licence'), h('p', null, h('b', null, a.societe || ''), a.code ? h('small', null, 'Code entreprise : ' + a.code) : null),
          h('p', null, 'Statut : ', h('span', { class: 'badge ' + etat[1] }, etat[0])), h('p', null, 'Fin de licence : ', h('b', null, fin)),
          L.statut === 'suspendu' || (!L.illimitee && L.jours !== null && L.jours <= 30) ? h('p', { class: 'msg warn' }, 'Pensez à renouveler votre licence : contactez l\'administrateur ci-dessous.') : null),
        h('section', { class: 'card' }, h('h2', null, "Contact de l'administrateur"), h('p', null, h('b', null, k.nom)),
          k.email ? h('p', null, 'E-mail : ', h('a', { href: 'mailto:' + k.email }, k.email)) : h('p', { class: 'muted' }, "L'adresse e-mail n'est pas encore renseignée."), k.tel ? h('p', null, 'Téléphone : ', h('a', { href: 'tel:' + k.tel }, k.tel)) : null),
        form,
        h('section', { class: 'card' }, h('p', { class: 'muted' }, 'Boutika · version ' + a.version + ' · ', h('a', { href: '#/nouveautes', onclick: navClick('/nouveautes') }, 'Nouveautés'), ' · ', h('a', { href: '#/confidentialite', onclick: navClick('/confidentialite') }, 'Confidentialité'), h('br'), a.copyright)));
    });
  });
}

function NouveautesPage() {
  return asyncBlock(function () {
    return call(S.user ? 'changelogMoi' : 'changelog').then(function (c) {
      return h('section', { class: 'card' }, h('h2', null, 'Nouveautés — historique des versions'),
        c.versions.map(function (v) {
          return h('article', { class: 'release' }, h('h3', null, 'Version ' + v.v, h('small', null, frDate(v.date) + ' · ' + v.titre)), h('ul', null, v.points.map(function (p) { return h('li', null, p); })));
        }), h('p', { class: 'muted' }, c.copyright));
    });
  });
}

function ConnexionsPage() {
  var wrap = h('div', { style: 'display:grid;gap:16px' }); var ROLE = { agent: 'Agent', chef: 'Responsable d’équipe', admin: 'Administrateur', client: 'Client' };
  function ago(iso, now) { if (!iso) return ''; var s = Math.max(0, Math.round((new Date(now) - new Date(iso)) / 1000)); return s < 90 ? 'à l\u2019instant' : s < 3600 ? 'il y a ' + Math.round(s / 60) + ' min' : s < 86400 ? 'il y a ' + Math.round(s / 3600) + ' h' : 'il y a ' + Math.round(s / 86400) + ' j'; }
  function dot(on) { return h('span', { style: 'display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;background:' + (on ? '#2e9e4f' : '#b7c0c9') }); }
  function etat(g, now) { return g.en_ligne ? h('b', { style: 'color:#2e9e4f' }, 'En ligne') : (g.vu ? 'Vu ' + ago(g.vu, now) : (g.derniere ? 'Hors ligne' : 'Jamais connecté')); }
  function usersTable(gens, now, withCo) {
    var head = ['Nom', 'Profil'].concat(withCo ? ['Entreprise'] : ['Contrat']).concat(['État', 'Dernière connexion', 'Connexions']);
    return h('div', { class: 'gridwrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, head.map(function (t) { return h('th', null, t); }))), h('tbody', null, gens.map(function (g) {
      return h('tr', null, h('td', null, dot(g.en_ligne), g.nom), h('td', null, ROLE[g.role] || g.role), h('td', null, withCo ? g.entreprise : g.contrat), h('td', null, etat(g, now)),
        h('td', null, g.derniere ? frDateTime(g.derniere) + ' (' + ago(g.derniere, now) + ')' : '—'), h('td', null, g.n || 0));
    }))));
  }
  function onlineCard(gens, now) {
    var on = gens.filter(function (g) { return g.en_ligne; });
    return h('section', { class: 'card' }, h('h2', null, 'En ligne maintenant (' + on.length + ')'),
      on.length ? h('p', null, on.map(function (g) { return h('span', { class: 'badge', style: 'margin:2px 6px 2px 0' }, dot(true), g.nom + (g.entreprise ? ' · ' + g.entreprise : '') + ' · ' + (ROLE[g.role] || g.role)); })) : h('p', { class: 'muted' }, 'Personne n\u2019est en ligne pour le moment.'),
      h('small', { class: 'muted' }, 'Est « en ligne » toute personne dont l\u2019application est ouverte (activité des 3 dernières minutes). La liste se met à jour toute seule.'));
  }
  function drawOwner(d) {
    var now = d.maintenant; var all = [];
    d.entreprises.forEach(function (e) { e.gens.forEach(function (g) { var o = Object.assign({}, g); o.entreprise = e.nom; all.push(o); }); });
    var summary = h('div', { class: 'gridwrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, ['Entreprise', 'Statut', 'Comptes', 'En ligne', 'Déjà connectés', 'Jamais connectés', 'Dernière connexion'].map(function (t) { return h('th', null, t); }))),
      h('tbody', null, d.entreprises.map(function (e) {
        var on = e.gens.filter(function (g) { return g.en_ligne; }).length; var co = e.gens.filter(function (g) { return g.derniere || g.en_ligne; }).length;
        var last = e.gens.map(function (g) { return g.derniere; }).sort().pop();
        return h('tr', null, h('td', null, h('b', null, e.nom), e.principal ? h('small', null, ' (espace principal)') : null, e.erreur ? h('small', { class: 'msg err' }, ' ' + e.erreur) : null), h('td', null, { actif: 'Actif', essai: 'Essai', suspendu: 'Suspendu' }[e.statut] || e.statut),
          h('td', null, e.gens.length), h('td', null, on ? h('b', { style: 'color:#2e9e4f' }, on) : 0), h('td', null, co), h('td', null, e.gens.length - co), h('td', null, last ? frDateTime(last) + ' (' + ago(last, now) + ')' : '—'));
      }))));
    var jr = h('div', { class: 'gridwrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, ['Date', 'Entreprise', 'Nom', 'Profil'].map(function (t) { return h('th', null, t); }))),
      h('tbody', null, d.journal.map(function (j) { var e = d.entreprises.filter(function (x) { return x.code === j[1]; })[0]; return h('tr', null, h('td', null, frDateTime(j[0]) + ' (' + ago(j[0], now) + ')'), h('td', null, e ? e.nom : (j[1] || 'Espace principal')), h('td', null, j[2]), h('td', null, ROLE[{ a: 'agent', c: 'chef', 'ch': 'chef' }[j[3]] || j[3]] || j[3])); }))));
    wrap.replaceChildren(onlineCard(all, now),
      h('section', { class: 'card' }, h('h2', null, 'Toutes les entreprises (' + d.entreprises.length + ')'), summary),
      h('section', { class: 'card' }, h('h2', null, 'Journal des dernières connexions'), d.journal.length ? jr : h('p', { class: 'muted' }, 'Aucune connexion enregistrée depuis la mise en service de ce suivi.')),
      h('section', { class: 'card' }, h('h2', null, 'Tous les utilisateurs'), h('p', { class: 'muted' }, all.length + ' comptes actifs, toutes entreprises confondues'), usersTable(all, now, true)));
  }
  function draw(d) {
    if (d.entreprises) return drawOwner(d);
    var jamais = d.gens.filter(function (g) { return !g.derniere && !g.en_ligne; });
    wrap.replaceChildren(onlineCard(d.gens, d.maintenant),
      h('section', { class: 'card' }, h('h2', null, 'Connexions des utilisateurs'),
        h('p', { class: 'muted' }, d.gens.length + ' comptes actifs · ' + (d.gens.length - jamais.length) + ' déjà connectés · ' + jamais.length + ' jamais connectés'), usersTable(d.gens, d.maintenant, false)));
  }
  function load() { call('connexions').then(draw).catch(function (e) { wrap.replaceChildren(h('p', { class: 'msg err' }, e.message)); }); }
  wrap.append(loading()); load();
  var t = setInterval(function () { if (!wrap.isConnected) { clearInterval(t); return; } load(); }, 30000);
  return wrap;
}

