/* Boutika — pages : produits, stock, achats et fournisseurs. */
'use strict';

function tabs(items, start) {
  var body = h('div', { class: 'stack' }); var bar = h('div', { class: 'pill-row' }); var cur = start || items[0][0];
  function show(k) { cur = k; bar.querySelectorAll('.pill').forEach(function (b) { b.classList.toggle('on', b.dataset.k === k); }); var it = items.filter(function (x) { return x[0] === k; })[0]; body.replaceChildren(it[2]()); }
  items.forEach(function (it) { bar.append(h('button', { class: 'pill' + (it[0] === cur ? ' on' : ''), type: 'button', 'data-k': it[0], onclick: function () { show(it[0]); } }, tr(it[1]))); });
  show(cur); return h('div', { class: 'stack' }, bar, body);
}
function ean13() { var d = '2' + String(Date.now()).slice(-8) + String(Math.floor(Math.random() * 1000)).padStart(3, '0'); var s = 0; for (var i = 0; i < 12; i += 1) s += Number(d[i]) * (i % 2 ? 3 : 1); return d + ((10 - (s % 10)) % 10); }

/* ---------- Produits ---------- */
function ProduitsPage() {
  var f = S.fp = S.fp || { q: '', cat: '', archives: false }; var out = h('div', { class: 'list' }); var staff = isStaff(); var data;
  function draw() {
    var q = normalise(f.q); var cats = {}; data.categories.forEach(function (c) { cats[c.id] = c; });
    var rows = data.produits.filter(function (p) { return (!f.cat || p.categorie_id === f.cat) && (!q || normalise(p.nom + ' ' + p.code + ' ' + p.marque + ' ' + p.variante).indexOf(q) >= 0); });
    out.replaceChildren(rows.length ? rows.slice(0, 300).map(function (p) {
      var c = cats[p.categorie_id]; var per = S.me.params.peremption_active === '1' && p.peremption ? Math.round((new Date(p.peremption) - new Date(today())) / 86400000) : null;
      return h('div', { class: 'item' + (staff ? ' click' : ''), style: p.actif ? '' : 'opacity:.55', onclick: staff ? function () { produitBox(p, reload); } : null }, h('span', { class: 'ico', style: c ? 'background:' + c.couleur + '22' : '' }, p.icone || (c ? c.icone : '📦')),
        h('div', { class: 'main' }, h('b', null, prodLabel(p)), h('small', null, [c ? c.nom : tr('Sans catégorie'), p.code, p.marque].filter(Boolean).join(' · ')), per !== null ? h('small', { style: per <= num(S.me.params.alerte_peremption) ? 'color:var(--danger)' : '' }, '⏳ ' + frDate(p.peremption) + (per < 0 ? ' · ' + tr('périmé') : '')) : null),
        h('div', { class: 'end' }, money(p.prix_vente) + (p.unite !== 'pce' ? ' / ' + (UNITE_LIB[p.unite] || p.unite) : ''), h('div', null, p.actif ? stockBadge(p) : h('span', { class: 'badge gray' }, tr('Archivé')))));
    }) : empty('📦', data.produits.length ? 'Aucun produit trouvé' : 'Aucun produit : ajoutez le premier !'));
  }
  function reload() { S.cat = null; call('catalogue', { archives: f.archives }).then(function (d) { data = d; S.cat = f.archives ? null : d; catSel(); draw(); }); }
  var q = h('input', { type: 'search', value: f.q, placeholder: tr('Rechercher un produit…') }); q.oninput = function () { f.q = q.value; draw(); };
  var sel = h('select'); function catSel() { sel.replaceChildren(h('option', { value: '' }, tr('Toutes les catégories')), data.categories.map(function (c) { return h('option', { value: c.id }, c.icone + ' ' + c.nom); })); sel.value = f.cat; } sel.onchange = function () { f.cat = sel.value; draw(); };
  var arch = h('input', { type: 'checkbox', checked: f.archives }); arch.onchange = function () { f.archives = arch.checked; reload(); };
  return asyncBlock(function () {
    return call('catalogue', { archives: f.archives }).then(function (d) {
      data = d; S.cat = f.archives ? null : d; catSel(); draw();
      return h('div', { class: 'stack' }, h('div', { class: 'bar' }, h('div', { class: 'grow' }, q), h('div', { style: 'flex:0 1 220px' }, sel), staff ? [h('button', { class: 'primary', type: 'button', onclick: function () { produitBox(null, reload); } }, '➕ ' + tr('Produit')), h('button', { type: 'button', onclick: function () { categoriesBox(function () { reload(); }); } }, '🗂 ' + tr('Catégories')), h('button', { type: 'button', onclick: function () { importBox(reload); } }, '⬆ ' + tr('Importer'))] : null),
        staff ? h('label', { class: 'inline' }, arch, tr('Afficher les produits archivés')) : null, h('p', { class: 'muted', style: 'margin:0' }, plural(d.produits.length, 'produit')), out);
    });
  });
}
function produitBox(p, done) {
  var P = S.me.params; var neu = !p; var cur = p || { nom: '', code: '', categorie_id: '', unite: 'pce', prix_achat: 0, prix_vente: 0, stock: 0, seuil: null, peremption: '', marque: '', variante: '', icone: '', note: '', actif: true };
  var cats = (S.cat && S.cat.categories) || []; var m; var box = msgBox();
  var inp = function (k, type, extra) { return h('input', Object.assign({ type: type || 'text', value: cur[k] === null || cur[k] === undefined ? '' : cur[k] }, extra || {})); };
  var nom = inp('nom'); var code = inp('code', 'text', { inputmode: 'numeric', autocomplete: 'off' }); var pa = inp('prix_achat', 'number', { step: 'any', min: '0', inputmode: 'decimal' }); var pv = inp('prix_vente', 'number', { step: 'any', min: '0', inputmode: 'decimal' });
  var stock = inp('stock', 'number', { step: 'any', min: '0', inputmode: 'decimal' }); var seuil = inp('seuil', 'number', { step: 'any', min: '0', placeholder: String(P.seuil_defaut) }); var marque = inp('marque'); var variante = inp('variante', 'text', { placeholder: tr('Teinte, taille, parfum…') }); var per = inp('peremption', 'date'); var ico = inp('icone', 'text', { maxlength: 4, placeholder: '🍫' }); var note = inp('note');
  var cat = h('select', null, h('option', { value: '' }, '—'), cats.map(function (c) { return h('option', { value: c.id }, c.icone + ' ' + c.nom); })); cat.value = cur.categorie_id;
  var unite = h('select', null, ['pce', 'kg', 'g', 'l', 'ml', 'm', 'boite', 'pack'].map(function (u) { return h('option', { value: u }, tr(UNITE_LIB[u])); })); unite.value = cur.unite;
  var marge = h('small', { class: 'muted' }); function calc() { var a = num(pa.value); var v = num(pv.value); marge.textContent = v > 0 && a > 0 ? trf('Marge : {m} ({p} %)', { m: money(v - a), p: nf((v - a) / v * 100, 1) }) : ''; } pa.oninput = calc; pv.oninput = calc; calc();
  var gen = h('button', { type: 'button', class: 'sm auto', title: tr('Générer un code interne'), onclick: function () { code.value = ean13(); } }, '🎲'); var cam = scanSupported() ? h('button', { type: 'button', class: 'sm auto', onclick: function () { scanCamera().then(function (c) { if (c) code.value = c; }); } }, '📷') : null;
  var btn = h('button', { class: 'primary', type: 'submit' }, tr('Enregistrer'));
  var form = h('form', { class: 'stack', onsubmit: function (e) {
    e.preventDefault();
    act(btn, box, function () { return call('produitSave', { id: cur.id, nom: nom.value, code: code.value, categorie_id: cat.value, unite: unite.value, prix_achat: pa.value, prix_vente: pv.value, stock: stock.value, seuil: seuil.value, marque: marque.value, variante: variante.value, peremption: per.value, icone: ico.value, note: note.value }); }).then(function (r) { if (r) { m.close(); toast('Produit enregistré'); done(); } });
  } }, field('Nom du produit', nom), h('div', { class: 'row' }, field('Code-barres', h('div', { class: 'bar', style: 'flex-wrap:nowrap' }, code, gen, cam)), field('Catégorie', cat)),
    h('div', { class: 'row' }, field('Prix d’achat', pa), field('Prix de vente', pv), field('Unité de vente', unite)), marge,
    h('div', { class: 'row' }, neu ? field('Stock de départ', stock) : null, field('Alerte stock bas', seuil), P.peremption_active === '1' ? field('Date de péremption', per) : null),
    h('div', { class: 'row' }, field('Marque', marque), P.variantes_actives === '1' ? field('Variante', variante) : null, field('Icône', ico, 'auto')), field('Note', note), box,
    h('div', { class: 'foot' }, !neu ? h('button', { type: 'button', onclick: function () { m.close(); ajusterBox(cur, done); } }, '📊 ' + tr('Ajuster le stock')) : null,
      !neu ? h('button', { type: 'button', class: 'danger', onclick: function () { call('produitArchiver', cur.id, !cur.actif).then(function () { m.close(); done(); }); } }, cur.actif ? tr('Archiver') : tr('Restaurer')) : null, btn));
  m = modal(neu ? 'Nouveau produit' : 'Modifier le produit', form);
}
function ajusterBox(p, done) {
  var mode = h('select', null, [['entree', 'Entrée de stock (+)'], ['perte', 'Perte, casse, périmé (−)'], ['inventaire', 'Inventaire : quantité comptée']].map(function (x) { return h('option', { value: x[0] }, tr(x[1])); }));
  var q = h('input', { type: 'number', step: 'any', min: '0', inputmode: 'decimal' }); var note = h('input'); var per = h('input', { type: 'date' }); var box = msgBox(); var m; var btn = h('button', { class: 'primary', type: 'submit' }, tr('Valider'));
  var perF = S.me.params.peremption_active === '1' ? field('Date de péremption du lot', per) : null;
  var form = h('form', { class: 'stack', onsubmit: function (e) { e.preventDefault(); act(btn, box, function () { return call('stockAjuster', { produit_id: p.id, mode: mode.value, quantite: q.value, note: note.value, peremption: per.value }); }).then(function (r) { if (r) { m.close(); toast('Stock mis à jour'); done(); } }); } },
    h('p', { class: 'muted' }, prodLabel(p) + ' — ' + tr('Stock actuel') + ' : ' + qte(p.stock, p.unite)), field('Opération', mode), field('Quantité', q), perF, field('Note', note), box, h('div', { class: 'foot' }, btn));
  m = modal('Ajuster le stock', form);
}
function categoriesBox(done) {
  var wrap = h('div', { class: 'stack' }); var m; var changed = false;
  function load() { wrap.replaceChildren(loading()); call('catalogue').then(function (d) { S.cat = d; draw(d.categories); }); }
  function draw(list) {
    var rows = list.map(function (c) {
      var ic = h('input', { value: c.icone, maxlength: 4, style: 'width:64px;text-align:center' }); var nm = h('input', { value: c.nom }); var co = h('input', { type: 'color', value: c.couleur, style: 'width:54px;padding:2px' }); var bx = msgBox();
      var save = function () { act(null, bx, function () { return call('categorieSave', { id: c.id, nom: nm.value, icone: ic.value, couleur: co.value }); }).then(function (r) { if (r) { changed = true; bx.show('✓', true); } }); };
      ic.onchange = save; nm.onchange = save; co.onchange = save;
      return h('div', null, h('div', { class: 'bar', style: 'flex-wrap:nowrap' }, ic, nm, co, h('button', { class: 'danger sm', type: 'button', onclick: function () { call('categorieDelete', c.id).then(function () { changed = true; load(); }).catch(function (e) { toast(e.message); }); } }, '🗑')), bx);
    });
    var nic = h('input', { placeholder: '📦', maxlength: 4, style: 'width:64px;text-align:center' }); var nnm = h('input', { placeholder: tr('Nouvelle catégorie') }); var nbx = msgBox();
    var add = h('button', { class: 'primary', type: 'button', onclick: function () { act(add, nbx, function () { return call('categorieSave', { nom: nnm.value, icone: nic.value }); }).then(function (r) { if (r) { changed = true; load(); } }); } }, '➕');
    wrap.replaceChildren(h('div', { class: 'stack' }, rows), h('div', { class: 'bar', style: 'flex-wrap:nowrap' }, nic, nnm, add), nbx);
  }
  m = modal('Catégories', wrap, { onClose: function () { if (changed) done(); } }); load();
}
var CSV_ALIAS = { nom: ['nom', 'designation', 'désignation', 'produit', 'libelle', 'libellé', 'name'], code: ['code', 'code-barres', 'code barres', 'codebarre', 'ean', 'barcode'], categorie: ['categorie', 'catégorie', 'famille', 'category'], prix_achat: ['prix_achat', 'prix achat', 'achat', 'cout', 'coût', 'cost'], prix_vente: ['prix_vente', 'prix vente', 'prix', 'vente', 'price'], stock: ['stock', 'quantite', 'quantité', 'qte', 'qty'], unite: ['unite', 'unité', 'unit'], seuil: ['seuil', 'alerte'], peremption: ['peremption', 'péremption', 'dlc', 'expiration'], marque: ['marque', 'brand'], variante: ['variante', 'teinte', 'taille'] };
function importBox(done) {
  var m; var file = h('input', { type: 'file', accept: '.csv,.txt,text/csv' }); var prev = h('div'); var box = msgBox(); var lignes = null;
  var tpl = h('button', { type: 'button', class: 'sm', onclick: function () { download('modele-produits.csv', csv([['nom', 'code', 'categorie', 'prix_achat', 'prix_vente', 'stock', 'unite', 'seuil', 'peremption', 'marque', 'variante'], ['Eau minérale 1,5 L', '6130000000011', 'Boissons', '25', '40', '60', 'pce', '10', '', '', '']])); } }, '⬇ ' + tr('Modèle CSV'));
  var btn = h('button', { class: 'primary', type: 'button', disabled: true }, tr('Importer'));
  file.onchange = function () {
    var fr = new FileReader(); fr.onload = function () {
      var rows = parseCsv(String(fr.result).replace(/^﻿/, '')); if (rows.length < 2) { box.show(tr('Fichier vide'), false); return; }
      var head = rows[0].map(function (x) { return normalise(x).trim(); }); var idx = {};
      Object.keys(CSV_ALIAS).forEach(function (k) { idx[k] = head.findIndex(function (x) { return CSV_ALIAS[k].map(normalise).indexOf(x) >= 0; }); });
      if (idx.nom < 0 || idx.prix_vente < 0) { box.show(tr('Colonnes « nom » et « prix_vente » obligatoires'), false); return; }
      lignes = rows.slice(1).map(function (r) { var o = {}; Object.keys(idx).forEach(function (k) { if (idx[k] >= 0) o[k] = (r[idx[k]] || '').trim(); }); return o; });
      prev.replaceChildren(h('p', { class: 'muted' }, plural(lignes.length, 'ligne') + ' · ' + tr('aperçu')), h('div', { class: 'gridwrap' }, h('table', { class: 'table' }, h('tbody', null, lignes.slice(0, 5).map(function (l) { return h('tr', null, h('td', null, l.nom), h('td', null, l.code), h('td', { class: 'num' }, l.prix_vente), h('td', { class: 'num' }, l.stock)); })))));
      btn.disabled = false; box.clear();
    }; fr.readAsText(file.files[0]);
  };
  btn.onclick = function () { act(btn, box, function () { return call('produitsImport', lignes); }).then(function (r) { if (r) { box.show('✓ ' + trf('{c} créés, {m} mis à jour', { c: r.crees, m: r.modifies }) + (r.erreurs.length ? ' · ' + r.erreurs.slice(0, 3).join(' ; ') : ''), !r.erreurs.length); done(); btn.disabled = true; } }); };
  m = modal('Importer des produits', h('div', { class: 'stack' }, h('p', { class: 'muted' }, tr('Fichier CSV (Excel : « Enregistrer sous » → CSV). Les produits dont le code-barres existe déjà voient leurs prix mis à jour.')), tpl, file, prev, box, h('div', { class: 'foot' }, btn)));
}

/* ---------- Stock ---------- */
function StockPage() {
  return tabs([['alertes', 'Alertes', AlertesTab], ['mouvements', 'Mouvements', MouvementsTab], ['inventaire', 'Inventaire', InventaireTab]]);
}
function AlertesTab() {
  return asyncBlock(function () {
    return call('alertes').then(function (a) {
      function sec(titre, emoji, list, fmt) {
        return h('section', { class: 'card' }, h('h2', null, emoji + ' ' + tr(titre) + ' (' + list.length + ')'), list.length ? h('div', { class: 'list' }, list.map(function (x) { return h('div', { class: 'item' }, h('div', { class: 'main' }, h('b', null, x.nom), h('small', null, fmt(x))), h('button', { class: 'sm', type: 'button', onclick: function () { loadCatalogue(true).then(function (c) { var p = c.produits.filter(function (y) { return y.id === x.id; })[0]; if (p) ajusterBox(p, function () { go('/stock'); }); }); } }, tr('Réapprovisionner'))); })) : h('p', { class: 'muted' }, '✓ ' + tr('Rien à signaler')));
      }
      return h('div', { class: 'stack' }, sec('Ruptures de stock', '📉', a.rupture, function () { return tr('Stock épuisé'); }), sec('Stock bas', '⚠️', a.bas, function (x) { return trf('{s} restant(s) · seuil {t}', { s: qte(x.stock, x.unite), t: x.seuil }); }),
        S.me.params.peremption_active === '1' ? sec('Péremption proche', '⏳', a.peremption, function (x) { return x.jours < 0 ? '⛔ ' + trf('Périmé depuis {n} j', { n: -x.jours }) + ' · ' + qte(x.stock, x.unite) : trf('Dans {n} j', { n: x.jours }) + ' (' + frDate(x.peremption) + ') · ' + qte(x.stock, x.unite); }) : null);
    });
  });
}
var TYPE_MVT = { vente: ['🧾', 'Vente', 'gray'], achat: ['🛒', 'Achat', ''], ajustement: ['✏️', 'Ajustement', 'info'], perte: ['🗑', 'Perte', 'danger'], inventaire: ['📋', 'Inventaire', 'info'], retour: ['↩️', 'Retour', 'warn'] };
function MouvementsTab() {
  return asyncBlock(function () {
    return call('mouvements', { limite: 300 }).then(function (list) {
      return list.length ? h('div', { class: 'list' }, list.map(function (m) { var t = TYPE_MVT[m.type] || ['•', m.type, 'gray']; return h('div', { class: 'item' }, h('span', { class: 'ico' }, t[0]), h('div', { class: 'main' }, h('b', null, m.nom), h('small', null, frDateTime(m.date) + ' · ' + m.agent_nom + (m.ref ? ' · ' + m.ref : '') + (m.note ? ' · ' + m.note : ''))), h('div', { class: 'end' }, h('span', { style: 'color:' + (m.qte < 0 ? 'var(--danger)' : 'var(--pos)') }, (m.qte > 0 ? '+' : '') + nf(m.qte, 3)), h('div', null, h('span', { class: 'badge ' + t[2] }, tr(t[1]))))); })) : empty('📊', 'Aucun mouvement récent');
    });
  });
}
function InventaireTab() {
  return asyncBlock(function () {
    return loadCatalogue(true).then(function (c) {
      var inputs = {}; var q = h('input', { type: 'search', placeholder: tr('Filtrer…') }); var list = h('div', { class: 'list' }); var box = msgBox(); var btn = h('button', { class: 'primary', type: 'button' }, '✅ ' + tr('Valider l’inventaire'));
      function draw() { var n = normalise(q.value); list.replaceChildren(c.produits.filter(function (p) { return !n || normalise(prodLabel(p)).indexOf(n) >= 0; }).map(function (p) { var i = inputs[p.id] || (inputs[p.id] = h('input', { type: 'number', step: 'any', min: '0', placeholder: String(p.stock), inputmode: 'decimal', style: 'width:110px' })); return h('div', { class: 'item' }, h('div', { class: 'main' }, h('b', null, prodLabel(p)), h('small', null, tr('Théorique') + ' : ' + qte(p.stock, p.unite))), i); })); }
      q.oninput = draw; draw();
      btn.onclick = function () {
        var todo = c.produits.filter(function (p) { return inputs[p.id] && inputs[p.id].value !== '' && num(inputs[p.id].value) !== p.stock; }); if (!todo.length) { box.show(tr('Aucun écart saisi'), false); return; }
        act(btn, box, function () { return todo.reduce(function (pr, p) { return pr.then(function () { return call('stockAjuster', { produit_id: p.id, mode: 'inventaire', quantite: num(inputs[p.id].value), note: 'Inventaire' }); }); }, Promise.resolve()); }).then(function (r) { if (r) { S.cat = null; toast(trf('{n} produit(s) corrigé(s)', { n: todo.length })); go('/stock'); render(); } });
      };
      return h('div', { class: 'stack' }, h('p', { class: 'muted' }, tr('Saisissez la quantité réellement comptée : seuls les écarts sont enregistrés.')), q, list, box, btn);
    });
  });
}

/* ---------- Achats et fournisseurs ---------- */
function AchatsPage() { return tabs([['achats', 'Achats', AchatsTab], ['fournisseurs', 'Fournisseurs', FournisseursTab]]); }
function AchatsTab() {
  var wrap = h('div', { class: 'stack' });
  function load() {
    wrap.replaceChildren(loading());
    call('achats', {}).then(function (list) {
      wrap.replaceChildren(h('div', { class: 'bar' }, h('button', { class: 'primary', type: 'button', onclick: function () { achatBox(load); } }, '➕ ' + tr('Nouvel achat')), h('span', { class: 'muted' }, tr('90 derniers jours'))),
        list.length ? h('div', { class: 'list' }, list.map(function (a) { return h('div', { class: 'item' }, h('span', { class: 'ico' }, '🛒'), h('div', { class: 'main' }, h('b', null, (a.fournisseur_nom || tr('Sans fournisseur')) + ' · ' + a.num), h('small', null, frDateTime(a.date) + ' · ' + plural(a.lignes.length, 'ligne') + ' · ' + a.agent_nom)),
          h('div', { class: 'end' }, money(a.total), a.reste > 0 ? h('div', null, h('button', { class: 'sm danger', type: 'button', onclick: function () { askBox('Payer le fournisseur', trf('Montant (reste {v})', { v: money(a.reste) }), a.reste, { type: 'number' }).then(function (v) { if (v !== null) call('achatPayer', a.id, v).then(load).catch(function (e) { toast(e.message); }); }); } }, trf('Reste {v}', { v: money(a.reste) }))) : null)); })) : empty('🛒', 'Aucun achat enregistré'));
    });
  }
  load(); return wrap;
}
function achatBox(done) {
  var lines = []; var m; var box = msgBox(); var perOn = S.me.params.peremption_active === '1';
  var content = h('div', { class: 'stack' }); var four = h('select'); var paye = h('input', { type: 'number', step: 'any', min: '0', placeholder: tr('Total') }); var note = h('input');
  var q = h('input', { type: 'search', placeholder: tr('Ajouter un produit…') }); var res = h('div', { class: 'list' }); var tbl = h('div', { class: 'list' }); var tot = h('b'); var btn = h('button', { class: 'primary', type: 'button' }, tr('Enregistrer l’achat'));
  function total() { return lines.reduce(function (s, l) { return s + num(l.qte) * num(l.pa); }, 0); }
  function drawLines() { tot.textContent = money(total()); tbl.replaceChildren(lines.length ? lines.map(function (l, i) {
    var qi = h('input', { type: 'number', step: 'any', min: '0', value: l.qte, style: 'width:90px', inputmode: 'decimal' }); var pi = h('input', { type: 'number', step: 'any', min: '0', value: l.pa, style: 'width:100px', inputmode: 'decimal' }); var di = h('input', { type: 'date', value: l.peremption || '', style: 'width:150px' });
    qi.oninput = function () { l.qte = qi.value; tot.textContent = money(total()); }; pi.oninput = function () { l.pa = pi.value; tot.textContent = money(total()); }; di.onchange = function () { l.peremption = di.value; };
    return h('div', { class: 'item', style: 'flex-wrap:wrap' }, h('div', { class: 'main', style: 'flex:1 1 180px' }, h('b', null, prodLabel(l.p)), h('small', null, tr('Stock') + ' : ' + qte(l.p.stock, l.p.unite))), h('div', { class: 'bar' }, h('label', { class: 'fld' }, h('span', { class: 'lbl' }, tr('Quantité')), qi), h('label', { class: 'fld' }, h('span', { class: 'lbl' }, tr('Prix d’achat')), pi), perOn ? h('label', { class: 'fld' }, h('span', { class: 'lbl' }, tr('Péremption')), di) : null, h('button', { class: 'ghost sm danger', type: 'button', onclick: function () { lines.splice(i, 1); drawLines(); } }, '🗑')));
  }) : empty('🛒', 'Aucun produit ajouté')); }
  loadCatalogue().then(function (c) {
    q.oninput = function () { var n = normalise(q.value); res.replaceChildren(n.length < 2 ? [] : c.produits.filter(function (p) { return normalise(prodLabel(p) + ' ' + p.code).indexOf(n) >= 0; }).slice(0, 6).map(function (p) { return h('button', { class: 'item click', type: 'button', style: 'text-align:start', onclick: function () { lines.push({ p: p, produit_id: p.id, qte: 1, pa: p.prix_achat || 0, peremption: '' }); q.value = ''; res.replaceChildren(); drawLines(); } }, h('span', { class: 'ico' }, prodIcon(p)), h('div', { class: 'main' }, h('b', null, prodLabel(p)), h('small', null, qte(p.stock, p.unite)))); })); };
  });
  call('fournisseurs').then(function (list) { four.replaceChildren(h('option', { value: '' }, '—'), list.map(function (f) { return h('option', { value: f.id }, f.nom); })); });
  btn.onclick = function () { act(btn, box, function () { return call('achatCreer', { fournisseur_id: four.value, paye: paye.value === '' ? total() : paye.value, note: note.value, lignes: lines.map(function (l) { return { produit_id: l.produit_id, qte: l.qte, pa: l.pa, peremption: l.peremption }; }) }); }).then(function (r) { if (r) { S.cat = null; m.close(); toast('Achat enregistré, stock mis à jour'); done(); } }); };
  content.append(h('div', { class: 'row' }, field('Fournisseur', four), field('Montant payé', paye)), q, res, tbl, h('div', { class: 'bar' }, h('span', { class: 'grow' }, tr('Total')), tot), field('Note', note), box, h('div', { class: 'foot' }, btn));
  m = modal('Nouvel achat', content, { wide: true }); drawLines();
}
function FournisseursTab() {
  var wrap = h('div', { class: 'stack' });
  function load() {
    wrap.replaceChildren(loading());
    call('fournisseurs').then(function (list) {
      wrap.replaceChildren(h('div', { class: 'bar' }, h('button', { class: 'primary', type: 'button', onclick: function () { fournisseurBox(null, load); } }, '➕ ' + tr('Fournisseur'))),
        list.length ? h('div', { class: 'list' }, list.map(function (f) { return h('div', { class: 'item click', onclick: function () { fournisseurBox(f, load); } }, h('span', { class: 'ico' }, '🏭'), h('div', { class: 'main' }, h('b', null, f.nom), h('small', null, [f.tel, f.adresse].filter(Boolean).join(' · '))), f.dette > 0 ? h('div', { class: 'end' }, h('span', { class: 'badge warn' }, tr('Dette') + ' ' + money(f.dette))) : null); })) : empty('🏭', 'Aucun fournisseur'));
    });
  }
  load(); return wrap;
}
function fournisseurBox(f, done) {
  var cur = f || { nom: '', tel: '', adresse: '', note: '' }; var m; var box = msgBox(); var inp = function (k, t) { return h('input', { type: t || 'text', value: cur[k] || '' }); };
  var nom = inp('nom'); var tel = inp('tel', 'tel'); var adr = inp('adresse'); var note = inp('note'); var btn = h('button', { class: 'primary', type: 'submit' }, tr('Enregistrer'));
  var form = h('form', { class: 'stack', onsubmit: function (e) { e.preventDefault(); act(btn, box, function () { return call('fournisseurSave', { id: cur.id, nom: nom.value, tel: tel.value, adresse: adr.value, note: note.value }); }).then(function (r) { if (r) { m.close(); done(); } }); } },
    field('Nom', nom), h('div', { class: 'row' }, field('Téléphone', tel), field('Adresse', adr)), field('Note', note), box, h('div', { class: 'foot' }, f ? h('button', { type: 'button', class: 'danger', onclick: function () { call('fournisseurDelete', cur.id).then(function () { m.close(); done(); }).catch(function (e) { box.show(tr(e.message), false); }); } }, tr('Supprimer')) : null, btn));
  m = modal(f ? 'Fournisseur' : 'Nouveau fournisseur', form);
}
Object.assign(ROUTES, { '/produits': ProduitsPage, '/stock': StockPage, '/achats': AchatsPage });
