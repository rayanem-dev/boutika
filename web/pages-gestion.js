/* Boutika — pages : clients, dépenses, rapports, équipe, réglages. */
'use strict';

/* ---------- Clients de la boutique ---------- */
function ClientelePage() {
  var f = S.fc = S.fc || { q: '', dette: false }; var out = h('div', { class: 'list' }); var all = [];
  function draw() {
    var q = normalise(f.q); var rows = all.filter(function (c) { return (!f.dette || c.solde > 0) && (!q || normalise(c.nom + ' ' + c.tel).indexOf(q) >= 0); });
    out.replaceChildren(rows.length ? rows.map(function (c) { return h('div', { class: 'item click', onclick: function () { clientBox(c, load); } }, h('span', { class: 'ico' }, initials(c.nom)), h('div', { class: 'main' }, h('b', null, c.nom), h('small', null, [c.tel, c.wilaya].filter(Boolean).join(' · '))), c.solde > 0 ? h('div', { class: 'end' }, h('span', { class: 'badge warn' }, tr('Doit') + ' ' + money(c.solde))) : null); }) : empty('👥', 'Aucun client'));
  }
  function load() { call('clienteleListe', {}).then(function (l) { all = l; S.clients = null; draw(); }); }
  var q = h('input', { type: 'search', value: f.q, placeholder: tr('Nom ou téléphone…') }); q.oninput = function () { f.q = q.value; draw(); };
  var d = h('input', { type: 'checkbox', checked: f.dette }); d.onchange = function () { f.dette = d.checked; draw(); };
  return asyncBlock(function () { return call('clienteleListe', {}).then(function (l) { all = l; draw(); var dette = l.reduce(function (s, c) { return s + Math.max(0, c.solde); }, 0);
    return h('div', { class: 'stack' }, h('div', { class: 'bar' }, h('div', { class: 'grow' }, q), h('button', { class: 'primary', type: 'button', onclick: function () { clientBox(null, load); } }, '➕ ' + tr('Client'))), h('div', { class: 'bar' }, h('label', { class: 'inline' }, d, tr('Seulement ceux qui doivent de l’argent')), dette ? h('span', { class: 'badge warn' }, tr('Total des crédits') + ' : ' + money(dette)) : null), out); }); });
}
function clientBox(c, done) {
  var cur = c || { nom: '', tel: '', adresse: '', wilaya: '', note: '', solde: 0 }; var m; var box = msgBox(); var inp = function (k, t) { return h('input', { type: t || 'text', value: cur[k] || '' }); };
  var nom = inp('nom'); var tel = inp('tel', 'tel'); var adr = inp('adresse'); var note = inp('note'); var btn = h('button', { class: 'primary', type: 'submit' }, tr('Enregistrer'));
  var wil = h('select', null, h('option', { value: '' }, '—'), S.me.wilayas.map(function (w) { return h('option', { value: w }, w); })); wil.value = cur.wilaya;
  var hist = h('div');
  var form = h('form', { class: 'stack', onsubmit: function (e) { e.preventDefault(); act(btn, box, function () { return call('clienteleSave', { id: cur.id, nom: nom.value, tel: tel.value, adresse: adr.value, wilaya: wil.value, note: note.value }); }).then(function (r) { if (r) { m.close(); done(); } }); } },
    field('Nom', nom), h('div', { class: 'row' }, field('Téléphone', tel), field('Wilaya', wil)), field('Adresse', adr), field('Note', note), box, h('div', { class: 'foot' }, c && isStaff() ? h('button', { type: 'button', class: 'danger', onclick: function () { call('clienteleDelete', cur.id).then(function () { m.close(); done(); }).catch(function (e) { box.show(tr(e.message), false); }); } }, tr('Supprimer')) : null, btn));
  var content = h('div', { class: 'stack' }, c ? hist : null, form); m = modal(c ? 'Fiche client' : 'Nouveau client', content);
  if (c) call('clienteleFiche', c.id).then(function (fi) {
    var mt = h('input', { type: 'number', step: 'any', min: '0', placeholder: money(fi.client.solde), inputmode: 'decimal' }); var mode = h('select', null, ['especes', 'carte', 'ccp'].map(function (x) { return h('option', { value: x }, tr(MODE_LIB[x])); })); var vb = msgBox(); var vbtn = h('button', { class: 'orange', type: 'button' }, '💵 ' + tr('Encaisser'));
    vbtn.onclick = function () { act(vbtn, vb, function () { return call('clienteleVersement', { client_id: cur.id, montant: mt.value, mode: mode.value }); }).then(function (r) { if (r) { m.close(); toast('Versement enregistré'); done(); } }); };
    var wa = fi.client.tel ? 'https://wa.me/' + fi.client.tel.replace(/\D/g, '').replace(/^0/, '213') + '?text=' + encodeURIComponent(trf('Bonjour {n}, il vous reste {v} à régler chez {s}. Merci !', { n: fi.client.nom, v: money(fi.client.solde), s: S.me.params.prestataire_nom })) : '';
    hist.replaceChildren(h('div', { class: 'kanban', style: 'grid-template-columns:1fr 1fr' }, h('div', { class: 'card kpi' }, h('div', { class: 'l' }, tr('Total des achats')), h('div', { class: 'v' }, money(fi.total_achats))), h('div', { class: 'card kpi' + (fi.client.solde > 0 ? '' : ' accent') }, h('div', { class: 'l' }, tr('Solde dû')), h('div', { class: 'v' }, money(fi.client.solde)))),
      fi.client.solde > 0 ? h('div', { class: 'card compact stack', style: 'margin-top:10px' }, h('b', null, tr('Encaisser un versement')), h('div', { class: 'row' }, field('Montant', mt), field('Mode', mode)), vb, h('div', { class: 'bar' }, vbtn, wa ? h('a', { class: 'btn', href: wa, target: '_blank', rel: 'noopener' }, '💬 ' + tr('Rappel WhatsApp')) : null)) : null,
      fi.ventes.length ? h('div', { style: 'margin-top:10px' }, h('b', null, tr('Derniers achats')), h('div', { class: 'list', style: 'margin-top:6px' }, fi.ventes.slice(0, 6).map(function (v) { return h('div', { class: 'item click', onclick: function () { venteBox(v.id); } }, h('div', { class: 'main' }, h('b', null, v.num), h('small', null, frDateTime(v.date))), h('div', { class: 'end' }, money(v.total), v.reste > 0 && v.statut !== 'annulee' ? h('small', { style: 'color:var(--danger)' }, trf('Reste {v}', { v: money(v.reste) })) : null)); }))) : null);
  });
}

/* ---------- Dépenses ---------- */
function DepensesPage() {
  var wrap = h('div', { class: 'stack' }); var du = today().slice(0, 8) + '01'; var au = today();
  function load() {
    wrap.replaceChildren(loading());
    call('depenses', { du: du, au: au }).then(function (list) {
      var tot = list.reduce(function (s, d) { return s + d.montant; }, 0);
      var cat = h('input', { list: 'depcats', placeholder: tr('Catégorie') }); var lib = h('input', { placeholder: tr('Libellé') }); var mt = h('input', { type: 'number', step: 'any', min: '0', placeholder: '0', inputmode: 'decimal' }); var jr = h('input', { type: 'date', value: today(), max: today() }); var box = msgBox(); var btn = h('button', { class: 'primary', type: 'submit' }, '➕ ' + tr('Ajouter'));
      var form = h('form', { class: 'card compact stack', onsubmit: function (e) { e.preventDefault(); act(btn, box, function () { return call('depenseSave', { categorie: cat.value, libelle: lib.value, montant: mt.value, jour: jr.value }); }).then(function (r) { if (r) load(); }); } },
        h('datalist', { id: 'depcats' }, ['Loyer', 'Électricité', 'Eau', 'Salaires', 'Transport', 'Entretien', 'Impôts', 'Divers'].map(function (x) { return h('option', { value: tr(x) }); })), h('div', { class: 'row' }, field('Catégorie', cat), field('Libellé', lib, 'grow2'), field('Montant', mt), field('Date', jr)), box, btn);
      var d1 = h('input', { type: 'date', value: du }); var d2 = h('input', { type: 'date', value: au }); d1.onchange = function () { du = d1.value; load(); }; d2.onchange = function () { au = d2.value; load(); };
      wrap.replaceChildren(form, h('div', { class: 'row' }, field('Du', d1), field('Au', d2), h('div', { class: 'kpi card', style: 'flex:1 1 200px' }, h('div', { class: 'l' }, tr('Total des dépenses')), h('div', { class: 'v' }, money(tot)))),
        list.length ? h('div', { class: 'list' }, list.map(function (d) { return h('div', { class: 'item' }, h('span', { class: 'ico' }, '💸'), h('div', { class: 'main' }, h('b', null, d.libelle), h('small', null, frDate(d.jour) + ' · ' + d.categorie + ' · ' + d.agent_nom)), h('div', { class: 'end' }, money(d.montant)), h('button', { class: 'ghost sm danger', type: 'button', onclick: function () { confirmBox('Supprimer cette dépense ?', 'Supprimer', true).then(function (y) { if (y) call('depenseDelete', d.id).then(load); }); } }, '🗑')); })) : empty('💸', 'Aucune dépense sur cette période'));
    });
  }
  load(); return wrap;
}

/* ---------- Rapports ---------- */
function RapportsPage() {
  var f = S.fr = S.fr || { du: today().slice(0, 8) + '01', au: today() }; var out = h('div', { class: 'stack' });
  function load() {
    out.replaceChildren(loading());
    call('rapport', f).then(function (r) {
      var t = r.total; var kpi = function (cls, l, v) { return h('div', { class: 'card kpi ' + cls }, h('div', { class: 'l' }, tr(l)), h('div', { class: 'v' }, v)); };
      var tbl = function (head, rows) { return h('div', { class: 'gridwrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, head.map(function (x, i) { return h('th', { class: i ? 'num' : '' }, tr(x)); }))), h('tbody', null, rows.map(function (row) { return h('tr', null, row.map(function (c, i) { return h('td', { class: i ? 'num' : '' }, c); })); })))); };
      var tot = r.total.ca || 1;
      out.replaceChildren(h('div', { class: 'grid' }, kpi('accent', 'Chiffre d’affaires', money(t.ca)), kpi('', 'Bénéfice brut', money(t.benefice)), kpi('', 'Dépenses', money(r.depenses)), kpi('', 'Résultat net', money(r.resultat)), kpi('', 'Tickets', nf(t.ventes, 0)), kpi('', 'Panier moyen', money(t.panier_moyen)), t.tva ? kpi('', 'TVA collectée', money(t.tva)) : null, kpi('', 'Ventes annulées', nf(r.annulees, 0))),
        h('div', { class: 'grid2' }, h('section', { class: 'card' }, h('h2', null, tr('Par jour')), r.jours.length ? tbl(['Jour', 'Tickets', 'CA', 'Bénéfice'], r.jours.map(function (j) { return [frDate(j.jour), nf(j.ventes, 0), nf(j.ca), nf(j.benefice)]; })) : empty('📈', 'Aucune vente')),
          h('section', { class: 'card' }, h('h2', null, tr('Par catégorie')), r.categories.length ? h('div', { class: 'stack' }, r.categories.map(function (c) { return h('div', null, h('div', { class: 'bar' }, h('span', { class: 'grow' }, c.nom), h('b', null, money(c.ca))), h('div', { class: 'bar-h' }, h('i', { style: 'width:' + Math.round(c.ca / tot * 100) + '%' }))); })) : empty('📈', 'Aucune vente'))),
        h('section', { class: 'card' }, h('h2', null, tr('Produits les plus vendus')), r.produits.length ? tbl(['Produit', 'Quantité', 'CA', 'Marge'], r.produits.slice(0, 30).map(function (p) { return [p.nom, nf(p.qte, 2), nf(p.ca), nf(p.marge)]; })) : empty('📦', 'Aucune vente')),
        h('div', { class: 'grid2' }, h('section', { class: 'card' }, h('h2', null, tr('Par vendeur')), r.vendeurs.length ? tbl(['Vendeur', 'Tickets', 'CA'], r.vendeurs.map(function (v) { return [v.nom, nf(v.ventes, 0), nf(v.ca)]; })) : empty('🧑', 'Aucune vente')),
          h('section', { class: 'card' }, h('h2', null, tr('Modes de paiement')), Object.keys(r.modes).length ? tbl(['Mode', 'Montant'], Object.keys(r.modes).map(function (k) { return [tr(MODE_LIB[k] || k), nf(r.modes[k])]; })) : empty('💳', 'Aucune vente'))),
        Object.keys(r.depenses_par_categorie).length ? h('section', { class: 'card' }, h('h2', null, tr('Dépenses par catégorie')), tbl(['Catégorie', 'Montant'], Object.keys(r.depenses_par_categorie).map(function (k) { return [k, nf(r.depenses_par_categorie[k])]; }))) : null,
        h('div', { class: 'bar' }, h('button', { type: 'button', onclick: function () { download('rapport-' + r.du + '-' + r.au + '.csv', csv([['Jour', 'Tickets', 'CA', 'Bénéfice']].concat(r.jours.map(function (j) { return [j.jour, j.ventes, j.ca, j.benefice]; })).concat([[], ['Produit', 'Quantité', 'CA', 'Marge']]).concat(r.produits.map(function (p) { return [p.nom, p.qte, p.ca, p.marge]; })))); } }, '⬇ ' + tr('Exporter en CSV')), h('button', { type: 'button', onclick: function () { window.print(); } }, '🖨 ' + tr('Imprimer'))));
    }).catch(function (e) { out.replaceChildren(h('p', { class: 'msg err' }, tr(e.message))); });
  }
  var du = h('input', { type: 'date', value: f.du }); var au = h('input', { type: 'date', value: f.au }); du.onchange = function () { f.du = du.value; load(); }; au.onchange = function () { f.au = au.value; load(); };
  function range(a, b) { f.du = a; f.au = b; du.value = a; au.value = b; load(); }
  var t = today(); var prev = new Date(t.slice(0, 8) + '01T12:00:00Z'); prev.setUTCMonth(prev.getUTCMonth() - 1); var p1 = prev.toISOString().slice(0, 10); var p2 = addDays(t.slice(0, 8) + '01', -1);
  load();
  return h('div', { class: 'stack' }, h('div', { class: 'card compact' }, h('div', { class: 'pill-row' }, [['Aujourd’hui', t, t], ['7 jours', addDays(t, -6), t], ['Ce mois', t.slice(0, 8) + '01', t], ['Mois dernier', p1, p2], ['Cette année', t.slice(0, 4) + '-01-01', t]].map(function (r) { return h('button', { class: 'pill', type: 'button', onclick: function () { range(r[1], r[2]); } }, tr(r[0])); })), h('div', { class: 'row', style: 'margin-top:8px' }, field('Du', du), field('Au', au))), out);
}

/* ---------- Équipe ---------- */
function EquipePage() {
  var wrap = h('div', { class: 'stack' });
  function load() {
    wrap.replaceChildren(loading());
    call('agentsManage').then(function (list) {
      wrap.replaceChildren(h('div', { class: 'bar' }, h('button', { class: 'primary', type: 'button', onclick: function () { agentBox(null, load); } }, '➕ ' + tr('Utilisateur')), h('span', { class: 'muted' }, tr('Gérant : tout · Responsable : stock et chiffres · Vendeur : caisse · Livreur : ses livraisons'))),
        h('div', { class: 'list' }, list.map(function (a) { return h('div', { class: 'item click', style: a.actif ? '' : 'opacity:.55', onclick: function () { agentBox(a, load); } }, h('span', { class: 'ico' }, initials(a.nom)), h('div', { class: 'main' }, h('b', null, a.nom), h('small', null, a.email + (a.tel ? ' · ' + a.tel : ''))), h('div', { class: 'end' }, h('span', { class: 'badge' + (a.role === 'admin' ? '' : ' info') }, tr(ROLE_LIB[a.role])), a.actif ? null : h('div', null, h('span', { class: 'badge gray' }, tr('Désactivé'))))); })));
    });
  }
  load(); return wrap;
}
function agentBox(a, done) {
  var cur = a || { nom: '', email: '', role: 'agent', tel: '', actif: true }; var m; var box = msgBox(); var btn = h('button', { class: 'primary', type: 'submit' }, tr('Enregistrer'));
  var nom = h('input', { value: cur.nom }); var email = h('input', { type: 'email', value: cur.email }); var tel = h('input', { type: 'tel', value: cur.tel || '' }); var pw = h('input', { placeholder: a ? tr('laisser vide = inchangé') : tr('vide = généré automatiquement') });
  var role2 = h('select', null, ['admin', 'chef', 'agent', 'livreur'].map(function (r) { return h('option', { value: r }, tr(ROLE_LIB[r])); })); role2.value = cur.role; var actif = h('input', { type: 'checkbox', checked: cur.actif !== false });
  function show(pass) { if (pass) box.show('✓ ' + trf('Mot de passe : {p} (à communiquer)', { p: pass }), true); }
  var form = h('form', { class: 'stack', onsubmit: function (e) {
    e.preventDefault();
    act(btn, box, function () {
      if (!a) return call('agentCreate', { nom: nom.value, email: email.value, role: role2.value, tel: tel.value, password: pw.value });
      return call('agentUpdate', a.id, { nom: nom.value, email: email.value, role: role2.value, tel: tel.value, actif: actif.checked }).then(function (r) { return pw.value ? call('agentPassword', a.id, pw.value).then(function () { return r; }) : r; });
    }).then(function (r) { if (!r) return; if (!a && r.password) { box.show('✓ ' + trf('Compte créé. Mot de passe : {p} (à communiquer)', { p: r.password }), true); btn.disabled = true; setTimeout(done, 100); } else { m.close(); done(); } });
  } }, h('div', { class: 'row' }, field('Nom', nom), field('Profil', role2)), h('div', { class: 'row' }, field('E-mail (identifiant)', email, 'grow2'), field('Téléphone', tel)), field(a ? 'Nouveau mot de passe' : 'Mot de passe', pw),
    a ? h('label', { class: 'inline' }, actif, tr('Compte actif')) : null, box, h('div', { class: 'foot' }, a ? h('button', { type: 'button', onclick: function () { act(null, box, function () { return call('agentPassword', a.id, ''); }).then(function (r) { if (r) show(r.password); }); } }, '🔑 ' + tr('Nouveau mot de passe')) : null, btn));
  m = modal(a ? 'Utilisateur' : 'Nouvel utilisateur', form);
}

/* ---------- Sauvegardes : la brique commune (rotation et garde-fous côté serveur). Boutique : son espace seulement ; éditeur : tous les espaces ---------- */
function SauvegardesCard(owner) {
  var pre = owner ? 'backup' : 'shopBackup'; var TYPES = { auto: 'Automatique', manuelle: 'Manuelle', avant_restauration: 'Sécurité avant restauration' };
  var taille = function (n) { return n > 1048576 ? nf(n / 1048576, 1) + ' ' + tr('Mo') : nf(Math.max(1, Math.round(n / 1024)), 0) + ' ' + tr('Ko'); };
  function save(r) { var bin = atob(r.base64); var a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); var l = h('a', { href: URL.createObjectURL(new Blob([a], { type: 'application/octet-stream' })), download: r.nom }); document.body.append(l); l.click(); setTimeout(function () { l.remove(); }, 500); }
  function restaurer(b) {
    var nom = b.espace === 'ADMIN' ? tr('éditeur') : (b.espace_nom || b.espace); var i = h('input', { type: 'text', autocomplete: 'off', dir: 'ltr', placeholder: nom }); var box = msgBox(); var go1 = h('button', { type: 'button', class: 'danger solid' }, tr('Restaurer'));
    var m = modal('Restaurer une sauvegarde', h('div', { class: 'stack' }, h('p', { class: 'msg err' }, trf('« {e} » revient à l’état du {d}. Ce qui a été fait depuis dans cet espace sera perdu ; les autres espaces ne sont pas touchés. Une sauvegarde de l’état actuel est faite d’abord.', { e: nom, d: frDateTime(b.date) })),
      field(trf('Retapez le nom de l’espace pour confirmer : {mot}', { mot: nom }), i), box, h('div', { class: 'foot' }, h('button', { type: 'button', onclick: function () { m.close(); } }, tr('Annuler')), go1)));
    go1.onclick = function () { act(go1, box, function () { return call(pre + 'Restore', b.nom, i.value); }).then(function (r) { if (r) { m.close(); toast('Sauvegarde restaurée'); render(); } }); };
  }
  return asyncBlock(function () { return call(pre + 'State').then(function (st) {
    var cible = owner ? h('select', { 'aria-label': tr('Quoi sauvegarder') }, h('option', { value: '' }, tr('Tous les espaces')), st.espaces.map(function (e) { return h('option', { value: e.code }, e.nom + ' (' + e.code + ')'); })) : null; var box = msgBox();
    var now = h('button', { type: 'button', class: 'primary' }, '💾 ' + tr('Sauvegarder maintenant')); now.onclick = function () { act(now, box, function () { return call(pre + 'Create', owner ? cible.value : undefined); }).then(function (r) { if (r) { toast('Sauvegarde faite'); render(); } }); };
    var info = st.age_heures === null ? h('p', { class: 'msg' }, tr('Aucune sauvegarde pour le moment : la première sera faite cette nuit.')) : h('p', { class: 'msg ' + (st.age_heures > 36 ? 'err' : 'ok') }, trf('Dernière sauvegarde automatique : il y a {n} heure(s).', { n: st.age_heures }));
    return h('section', { class: 'card stack' }, h('h2', null, '💾 ' + tr('Sauvegardes')), h('p', { class: 'muted' }, tr('Vos données sont sauvegardées automatiquement chaque nuit : 7 jours de sauvegardes, puis la dernière de chaque mois pendant un an. Téléchargez-en une de temps en temps pour la garder chez vous.')),
      info, h('div', { class: 'row' }, cible, now), box,
      st.liste.length ? h('div', { class: 'stack' }, st.liste.map(function (b) {
        var bt = function (txt, fn, cls) { var x = h('button', { type: 'button', class: 'sm ' + (cls || '') }, tr(txt)); x.onclick = function () { fn(x); }; return x; };
        return h('div', { class: 'row', style: 'align-items:center;flex-wrap:wrap;gap:8px' }, h('div', { class: 'grow' }, h('b', null, frDateTime(b.date)), owner ? h('div', { class: 'muted' }, (b.espace_nom || b.espace) + ' (' + b.espace + ')') : null, h('div', { class: 'muted' }, taille(b.taille) + ' · ' + tr(TYPES[b.type] || b.type) + (b.garde === 'mensuelle' ? ' · ' + tr('fin de mois') : ''))),
          bt('Télécharger', function (x) { act(x, null, function () { return call(pre + 'Download', b.nom); }).then(function (r) { if (r && r !== true) save(r); }); }), bt('Restaurer', function () { restaurer(b); }),
          b.type === 'manuelle' ? bt('Supprimer', function (x) { confirmBox('Supprimer cette sauvegarde ?', 'Supprimer', true).then(function (ok) { if (ok) act(x, null, function () { return call(pre + 'Delete', b.nom); }).then(function () { render(); }); }); }, 'danger') : null);
      })) : h('p', { class: 'muted' }, tr('Aucune sauvegarde.')));
  }); });
}
function SauvegardesPage() { return SauvegardesCard(true); }
/* ---------- Réglages ---------- */
function ReglagesPage() {
  var P = S.me.params; var inp = function (k, t, extra) { return h('input', Object.assign({ type: t || 'text', value: P[k] === undefined ? '' : P[k] }, extra || {})); };
  var f = {}; var box = msgBox();
  var nom = inp('prestataire_nom'); var adr = inp('adresse'); var tel = inp('tel', 'tel'); var nif = inp('nif'); var dev = inp('devise'); var emo = inp('emoji', 'text', { maxlength: 4 }); var tva = inp('tva', 'number', { step: 'any', min: '0', max: '100' }); var pied = inp('ticket_pied');
  var frais = inp('frais_livraison', 'number', { min: '0' }); var gratuit = inp('livraison_gratuite_des', 'number', { min: '0' }); var seuil = inp('seuil_defaut', 'number', { min: '0' }); var alerte = inp('alerte_peremption', 'number', { min: '0' });
  var chk = function (k) { return h('input', { type: 'checkbox', checked: P[k] === '1' }); }; var liv = chk('livraison_active'); var pe = chk('peremption_active'); var po = chk('poids_actif'); var va = chk('variantes_actives'); var sn = chk('stock_negatif');
  var btn = h('button', { class: 'primary', type: 'button' }, tr('Enregistrer les réglages'));
  btn.onclick = function () {
    act(btn, box, function () { return call('paramsSave', { prestataire_nom: nom.value, adresse: adr.value, tel: tel.value, nif: nif.value, devise: dev.value, emoji: emo.value, tva: tva.value, ticket_pied: pied.value, frais_livraison: frais.value, livraison_gratuite_des: gratuit.value, seuil_defaut: seuil.value, alerte_peremption: alerte.value,
      livraison_active: liv.checked, peremption_active: pe.checked, poids_actif: po.checked, variantes_actives: va.checked, stock_negatif: sn.checked }); }, 'Réglages enregistrés').then(function (r) { if (r) call('me').then(setMe).then(render); });
  };
  var type = h('div', { class: 'types' }); var tp = P.type_commerce;
  [['kiosque', '🏪', 'Kiosque'], ['cosmetique', '💄', 'Cosmétique'], ['alimentation', '🛒', 'Alimentation'], ['general', '🛍️', 'Commerce général']].forEach(function (t) {
    type.append(h('button', { class: 'card type' + (tp === t[0] ? ' sel' : ''), type: 'button', onclick: function () { confirmBox(trf('Appliquer le modèle « {n} » ? Les catégories manquantes seront ajoutées et les options adaptées. Vos produits ne sont pas modifiés.', { n: tr(t[2]) }), 'Appliquer').then(function (y) { if (y) call('modeleAppliquer', t[0], false).then(function () { S.cat = null; toast('Modèle appliqué'); call('me').then(setMe).then(render); }).catch(function (e) { toast(e.message); }); }); } }, h('div', { class: 'e' }, t[1]), h('b', null, tr(t[2]))));
  });
  var ver = h('div'); var vp = typeof checkVersion === 'function' ? checkVersion(true) : Promise.resolve({ site: '' });
  vp.then(function (r) { BlocVersion.monter(ver, { site: r.site || '?', serveur: S.info.version, libelles: { alerte: tr('Le site et le serveur ne sont pas à la même version : republiez le site ou redéployez Apps Script.') } }); });
  return h('div', { class: 'stack' },
    h('section', { class: 'card stack' }, h('h2', null, '🏪 ' + tr('Ma boutique')), h('div', { class: 'row' }, field('Nom de la boutique', nom, 'grow2'), field('Icône', emo, 'auto'), field('Devise', dev)), h('div', { class: 'row' }, field('Adresse', adr, 'grow2'), field('Téléphone', tel), field('NIF / RC', nif))),
    h('section', { class: 'card stack' }, h('h2', null, '🧩 ' + tr('Type de commerce')), h('p', { class: 'muted' }, tr('Choisissez un modèle : il règle les catégories et les options ci-dessous.')), type,
      h('div', { class: 'grid2' }, h('label', { class: 'inline' }, pe, tr('Dates de péremption (alimentation, cosmétique)')), h('label', { class: 'inline' }, po, tr('Vente au poids ou au volume (kg, L…)')), h('label', { class: 'inline' }, va, tr('Variantes (teinte, taille…)')), h('label', { class: 'inline' }, sn, tr('Autoriser la vente sans stock'))),
      h('div', { class: 'row' }, field('Alerte stock bas (par défaut)', seuil), field('Alerte péremption (jours avant)', alerte))),
    h('section', { class: 'card stack' }, h('h2', null, '🧾 ' + tr('Ticket et TVA')), h('div', { class: 'row' }, field('TVA incluse dans les prix (%)', tva, 'auto'), field('Message en bas du ticket', pied, 'grow2'))),
    h('section', { class: 'card stack' }, h('h2', null, '🚚 ' + tr('Livraison')), h('label', { class: 'inline' }, liv, tr('Activer la livraison')), h('div', { class: 'row' }, field('Frais de livraison par défaut', frais), field('Livraison gratuite dès (0 = jamais)', gratuit)), ZonesCard()),
    box, btn, S.owner ? null : SauvegardesCard(false), h('section', { class: 'card' }, h('h2', null, '🏷️ ' + tr('Version')), ver));
}
function ZonesCard() {
  var wrap = h('div', { class: 'stack' });
  function load() {
    call('zones').then(function (zs) {
      var w = h('select', null, h('option', { value: '' }, tr('Wilaya…')), S.me.wilayas.map(function (x) { return h('option', { value: x }, x); })); var t = h('input', { type: 'number', min: '0', placeholder: tr('Tarif'), inputmode: 'numeric' }); var d = h('input', { placeholder: tr('Délai (24 h…)') }); var box = msgBox();
      var add = h('button', { class: 'sm primary', type: 'button', onclick: function () { act(add, box, function () { return call('zoneSave', { wilaya: w.value, tarif: t.value, delai: d.value }); }).then(function (r) { if (r) load(); }); } }, '➕');
      wrap.replaceChildren(h('b', null, tr('Tarifs par wilaya')), zs.length ? h('div', { class: 'list' }, zs.map(function (z) { return h('div', { class: 'item' }, h('div', { class: 'main' }, h('b', null, z.wilaya), h('small', null, z.delai || '')), h('div', { class: 'end' }, money(z.tarif)), h('button', { class: 'ghost sm danger', type: 'button', onclick: function () { call('zoneDelete', z.id).then(load); } }, '🗑')); })) : h('p', { class: 'muted' }, tr('Aucun tarif propre : le tarif par défaut s’applique partout.')), h('div', { class: 'row' }, field('Wilaya', w), field('Tarif', t), field('Délai', d), h('div', { class: 'auto' }, add)), box);
    });
  }
  load(); return wrap;
}
Object.assign(ROUTES, { '/clientele': ClientelePage, '/depenses': DepensesPage, '/rapports': RapportsPage, '/equipe': EquipePage, '/reglages': ReglagesPage,
  '/clients': function () { return ClientsPage(); }, '/prospects': function () { return ProspectsPage(); }, '/sauvegardes': function () { return SauvegardesPage(); }, '/version': function () { return VersionPage(); }, '/connexions': function () { return ConnexionsPage(); }, '/nouveautes': function () { return NouveautesPage(); }, '/apropos': function () { return AProposPage(); } });
