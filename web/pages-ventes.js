/* Boutika — pages : accueil (tableau de bord), caisse, historique des ventes, livraisons. */
'use strict';

/* ---------- Catalogue en mémoire (caisse, achats) ---------- */
function loadCatalogue(force) {
  if (S.cat && !force) return Promise.resolve(S.cat);
  return call('catalogue').then(function (c) { S.cat = c; return c; });
}
function prodLabel(p) { return p.nom + (p.variante ? ' — ' + p.variante : ''); }
function prodIcon(p) { if (p.icone) return p.icone; var c = S.cat && S.cat.categories.filter(function (x) { return x.id === p.categorie_id; })[0]; return c ? c.icone : '📦'; }
function stockBadge(p) {
  var seuil = p.seuil === null || p.seuil === undefined ? num(S.me.params.seuil_defaut) : p.seuil;
  if (p.stock <= 0) return h('span', { class: 'badge danger st' }, tr('Rupture'));
  if (p.stock <= seuil) return h('span', { class: 'badge warn st' }, qte(p.stock, p.unite));
  return h('span', { class: 'badge st' }, qte(p.stock, p.unite));
}
function num(v) { var n = Number(String(v === null || v === undefined ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
function isDecimalUnit(u) { return ['pce', 'boite', 'pack'].indexOf(u) < 0; }

/* ---------- Accueil ---------- */
function DashboardPage() {
  return asyncBlock(function () {
    return call('dashboard').then(function (d) {
      var p = S.me.params; var staff = isStaff(); var blocs = [];
      if (staff && !p.type_commerce && role() === 'admin') blocs.push(OnboardingCard());
      blocs.push(h('div', { class: 'bar' }, h('div', { class: 'grow' }, h('h2', { style: 'margin:0' }, '👋 ' + trf('Bonjour {nom}', { nom: S.user.nom.split(' ')[0] })), h('p', { class: 'muted', style: 'margin:0' }, (p.emoji || '') + ' ' + p.prestataire_nom)),
        h('button', { class: 'orange', onclick: function () { go('/caisse'); } }, '🧾 ' + tr('Nouvelle vente'))));
      var kpi = function (cls, l, v) { return h('div', { class: 'card kpi ' + cls }, h('div', { class: 'l' }, tr(l)), h('div', { class: 'v' }, v)); };
      blocs.push(h('div', { class: 'grid' }, kpi('accent', 'Ventes du jour', money(d.jour.ca)), kpi('', 'Tickets', nf(d.jour.ventes, 0)), staff ? kpi('', 'Bénéfice du jour', money(d.jour.benefice)) : kpi('', 'Panier moyen', money(d.jour.panier_moyen)), staff ? kpi('', 'Ventes du mois', money(d.mois.ca)) : null));
      if (staff) {
        var al = [['📉', 'Ruptures', d.alertes.rupture, '/stock', 'danger'], ['⚠️', 'Stock bas', d.alertes.bas, '/stock', 'warn'], ['⏳', 'Péremption proche', p.peremption_active === '1' ? d.alertes.peremption : 0, '/stock', 'warn'], ['🚚', 'Livraisons à traiter', d.a_livrer, '/livraisons', 'info'], ['💳', 'Crédits clients', d.dette_clients ? money(d.dette_clients) : 0, '/clientele', 'warn']].filter(function (a) { return a[2]; });
        if (al.length) blocs.push(h('div', { class: 'grid' }, al.map(function (a) { return h('button', { class: 'card item click', type: 'button', style: 'text-align:start', onclick: function () { go(a[3]); } }, h('span', { class: 'ico' }, a[0]), h('div', { class: 'main' }, h('b', null, a[2]), h('small', null, tr(a[1])))); })));
        var max = Math.max.apply(null, d.serie.map(function (x) { return x.ca; }).concat([1]));
        blocs.push(h('div', { class: 'grid2' },
          h('section', { class: 'card' }, h('h2', null, tr('14 derniers jours')), h('div', { class: 'chart', role: 'img', 'aria-label': tr('Ventes des 14 derniers jours') }, d.serie.map(function (x) { return h('div', { class: 'b' + (x.jour === today() ? ' today' : ''), style: 'height:' + Math.max(2, Math.round(x.ca / max * 100)) + '%', title: frDate(x.jour) + ' : ' + money(x.ca) }); })),
            h('div', { class: 'chart-l' }, d.serie.map(function (x) { return h('span', null, x.jour.slice(8)); })), h('p', { class: 'muted', style: 'margin:10px 0 0' }, trf('Résultat du mois (après dépenses) : {v}', { v: money(d.resultat_mois) }))),
          h('section', { class: 'card' }, h('h2', null, tr('Meilleurs produits du mois')), d.top.length ? h('div', { class: 'list' }, d.top.map(function (t, i) { return h('div', { class: 'item' }, h('span', { class: 'ico' }, ['🥇', '🥈', '🥉', '🏅', '🏅'][i]), h('div', { class: 'main' }, h('b', null, t.nom), h('small', null, nf(t.qte, 2) + ' ' + tr('vendus'))), h('div', { class: 'end' }, money(t.ca))); })) : empty('🛍️', 'Pas encore de ventes ce mois-ci'))));
      } else if (!d.jour.ventes) blocs.push(empty('🛍️', 'Aucune vente aujourd’hui : lancez la première !'));
      return h('div', { class: 'stack' }, blocs);
    });
  });
}
function OnboardingCard() {
  var sel = ''; var ex = h('input', { type: 'checkbox', checked: true }); var box = msgBox(); var btn = h('button', { class: 'primary', type: 'button', disabled: true }, tr('Commencer'));
  var cards = []; var types = [['kiosque', '🏪', 'Kiosque'], ['cosmetique', '💄', 'Cosmétique'], ['alimentation', '🛒', 'Alimentation'], ['general', '🛍️', 'Commerce général']];
  types.forEach(function (t) { var c = h('button', { class: 'card type', type: 'button', onclick: function () { sel = t[0]; cards.forEach(function (x) { x.classList.toggle('sel', x === c); }); btn.disabled = false; } }, h('div', { class: 'e' }, t[1]), h('b', null, tr(t[2]))); cards.push(c); });
  btn.onclick = function () { act(btn, box, function () { return call('modeleAppliquer', sel, ex.checked); }).then(function (r) { if (r) { S.cat = null; call('me').then(setMe).then(render); } }); };
  return h('section', { class: 'card' }, h('h2', null, '✨ ' + tr('Bienvenue ! Quel est votre commerce ?')), h('p', { class: 'muted' }, tr('Nous préparons les catégories et les réglages adaptés. Vous pourrez tout modifier ensuite.')),
    h('div', { class: 'types' }, cards), h('label', { class: 'inline', style: 'margin:12px 0' }, ex, tr('Ajouter quelques produits d’exemple pour essayer la caisse')), box, btn);
}

/* ---------- Caisse ---------- */
function CaissePage() {
  var st = S.pos = S.pos || { cart: [], remise: 0, mode: 'especes', recu: '', client: null, type: 'comptoir', liv: { nom: '', tel: '', adresse: '', wilaya: '', frais: null, deja_paye: false }, acompte: '', q: '', cat: '' };
  if (S.posType) { st.type = S.posType; S.posType = null; }
  var root = h('div', { class: 'stack' }); var zones = null; var clients = null;
  var cartEl; var gridEl; var search; var cartOpen = false;
  function totals() {
    var sous = st.cart.reduce(function (s, l) { return s + Math.round(l.qte * l.pu * 100) / 100; }, 0); var remise = Math.min(sous, Math.max(0, num(st.remise)));
    var frais = 0; if (st.type === 'livraison') { frais = st.liv.frais !== null && st.liv.frais !== '' && isStaff() ? num(st.liv.frais) : zoneFrais(st.liv.wilaya); var g = num(S.me.params.livraison_gratuite_des); if (g > 0 && sous - remise >= g && !(isStaff() && st.liv.frais !== null && st.liv.frais !== '')) frais = 0; }
    return { sous: sous, remise: remise, frais: frais, total: Math.round((sous - remise + frais) * 100) / 100 };
  }
  function zoneFrais(w) { var z = (zones || []).filter(function (x) { return x.wilaya === w; })[0]; return z ? z.tarif : num(S.me.params.frais_livraison); }
  function qtyInCart(id) { return st.cart.filter(function (l) { return l.produit_id === id; }).reduce(function (s, l) { return s + l.qte; }, 0); }
  function add(p, q) {
    q = q || 1; var neg = S.me.params.stock_negatif === '1';
    if (!neg && qtyInCart(p.id) + q > p.stock) { toast(trf('Stock insuffisant : {n} disponible(s)', { n: qte(p.stock, p.unite) })); return; }
    var l = st.cart.filter(function (x) { return x.produit_id === p.id; })[0];
    if (l) l.qte = Math.round((l.qte + q) * 1000) / 1000; else st.cart.push({ produit_id: p.id, nom: prodLabel(p), unite: p.unite, pu: p.prix_vente, qte: q, stock: p.stock });
    drawCart();
  }
  function pick(p) {
    if (isDecimalUnit(p.unite)) askBox(prodLabel(p), trf('Quantité ({u}) — {p} / {u}', { u: UNITE_LIB[p.unite] || p.unite, p: money(p.prix_vente) }), '1', { type: 'number', inputmode: 'decimal' }).then(function (v) { var q = num(v); if (q > 0) add(p, q); });
    else add(p, 1);
  }
  function scanned(code) {
    code = String(code || '').trim(); if (!code) return;
    var p = S.cat.produits.filter(function (x) { return x.code === code; })[0];
    if (p) { pick(p); search.value = ''; st.q = ''; drawGrid(); } else { toast(trf('Code {c} inconnu', { c: code })); }
  }
  function drawGrid() {
    var q = normalise(st.q); var list = S.cat.produits.filter(function (p) { return (!st.cat || p.categorie_id === st.cat) && (!q || normalise(p.nom + ' ' + p.code + ' ' + p.marque + ' ' + p.variante).indexOf(q) >= 0); }).slice(0, 200);
    gridEl.replaceChildren(list.length ? list.map(function (p) { return h('button', { type: 'button', class: 'pcard' + (p.stock <= 0 && S.me.params.stock_negatif !== '1' ? ' out' : ''), onclick: function () { pick(p); } }, h('span', { class: 'ic' }, prodIcon(p)), stockBadge(p), h('b', null, prodLabel(p)), h('span', { class: 'pr' }, money(p.prix_vente) + (p.unite !== 'pce' ? ' / ' + (UNITE_LIB[p.unite] || p.unite) : ''))); }) : empty('🔎', 'Aucun produit trouvé'));
  }
  function drawCart() {
    var t = totals(); var n = st.cart.length;
    var lines = n ? st.cart.map(function (l, i) {
      var qi = h('input', { type: 'number', step: isDecimalUnit(l.unite) ? '0.001' : '1', min: '0', value: l.qte, inputmode: 'decimal', 'aria-label': tr('Quantité') });
      qi.onchange = function () { var v = num(qi.value); if (v <= 0) st.cart.splice(i, 1); else if (!isDecimalUnit(l.unite) && v % 1) { toast('Quantité entière requise'); } else if (S.me.params.stock_negatif !== '1' && v > l.stock) { toast(trf('Stock insuffisant : {n} disponible(s)', { n: qte(l.stock, l.unite) })); } else l.qte = v; drawCart(); };
      var step = isDecimalUnit(l.unite) ? 0.5 : 1;
      return h('div', { class: 'cline' }, h('div', null, h('b', null, l.nom), h('small', null, money(l.pu) + (l.unite !== 'pce' ? ' / ' + (UNITE_LIB[l.unite] || l.unite) : ''))), h('b', { class: 'num' }, money(Math.round(l.qte * l.pu * 100) / 100)),
        h('div', { class: 'q' }, h('button', { type: 'button', 'aria-label': '−', onclick: function () { l.qte = Math.round((l.qte - step) * 1000) / 1000; if (l.qte <= 0) st.cart.splice(i, 1); drawCart(); } }, '−'), qi, h('button', { type: 'button', 'aria-label': '+', onclick: function () { var v = Math.round((l.qte + step) * 1000) / 1000; if (S.me.params.stock_negatif !== '1' && v > l.stock) { toast(trf('Stock insuffisant : {n} disponible(s)', { n: qte(l.stock, l.unite) })); return; } l.qte = v; drawCart(); } }, '+')),
        h('button', { class: 'ghost sm danger', type: 'button', style: 'justify-self:end;border:0', onclick: function () { st.cart.splice(i, 1); drawCart(); } }, '🗑'));
    }) : [empty('🛒', 'Le panier est vide')];
    cartEl.replaceChildren(
      h('div', { class: 'cart-head' }, '🛒 ' + tr('Panier'), h('span', { class: 'badge' }, n), h('button', { class: 'ghost sm', type: 'button', style: 'margin-inline-start:auto', onclick: function () { if (n && !confirm(tr('Vider le panier ?'))) return; st.cart = []; st.remise = 0; st.recu = ''; st.client = null; drawCart(); } }, tr('Vider')), h('button', { class: 'ghost sm cartbtn2', type: 'button', onclick: function () { cartOpen = false; cartEl.classList.remove('open'); } }, '✕')),
      h('div', { class: 'cart-lines' }, lines), cartFoot(t));
    var b = document.getElementById('cartbtn'); if (b) b.replaceChildren(h('span', null, '🛒 ' + plural(n, 'article')), h('b', null, money(t.total)));
    cartEl.classList.toggle('open', cartOpen);
  }
  function cartFoot(t) {
    var foot = h('div', { class: 'cart-foot' }); var liv = S.me.params.livraison_active === '1';
    if (liv) foot.append(h('div', { class: 'seg' }, h('button', { type: 'button', class: st.type === 'comptoir' ? 'on' : '', onclick: function () { st.type = 'comptoir'; if (st.mode === 'cod') st.mode = 'especes'; drawCart(); } }, '🏪 ' + tr('Comptoir')), h('button', { type: 'button', class: st.type === 'livraison' ? 'on' : '', onclick: function () { st.type = 'livraison'; loadZones(); drawCart(); } }, '🚚 ' + tr('Livraison'))));
    var remise = h('input', { type: 'number', min: '0', step: 'any', value: st.remise || '', placeholder: '0', inputmode: 'decimal' }); remise.onchange = function () { st.remise = num(remise.value); drawCart(); };
    foot.append(h('div', { class: 'row' }, field('Remise', remise), field('Client', clientPick())));
    if (st.type === 'livraison') foot.append(livForm());
    if (st.type === 'comptoir') {
      var modes = [['especes', '💵', 'Espèces'], ['carte', '💳', 'Carte'], ['ccp', '📲', 'CCP'], ['credit', '📒', 'Crédit']];
      foot.append(h('div', { class: 'seg' }, modes.map(function (m) { return h('button', { type: 'button', class: st.mode === m[0] ? 'on' : '', onclick: function () { st.mode = m[0]; drawCart(); } }, m[1] + ' ' + tr(m[2])); })));
      if (st.mode === 'especes') { var rc = h('input', { type: 'number', min: '0', step: 'any', value: st.recu, placeholder: money(t.total), inputmode: 'decimal' }); rc.oninput = function () { st.recu = rc.value; var r = document.getElementById('rendu'); if (r) r.textContent = num(st.recu) > t.total ? trf('Rendu : {v}', { v: money(num(st.recu) - t.total) }) : ''; };
        foot.append(h('div', { class: 'row' }, field('Montant reçu', rc)), h('div', { class: 'bar' }, [500, 1000, 2000, 5000].map(function (v) { return h('button', { type: 'button', class: 'sm', onclick: function () { st.recu = String(v); drawCart(); } }, nf(v, 0)); }), h('b', { id: 'rendu', class: 'muted' }, num(st.recu) > t.total ? trf('Rendu : {v}', { v: money(num(st.recu) - t.total) }) : ''))); }
      if (st.mode === 'credit') { var ac = h('input', { type: 'number', min: '0', step: 'any', value: st.acompte, placeholder: '0', inputmode: 'decimal' }); ac.onchange = function () { st.acompte = ac.value; }; foot.append(h('div', { class: 'row' }, field('Acompte versé', ac))); }
    }
    foot.append(h('div', { class: 'tot' }, h('span', null, tr('Total')), h('span', null, money(t.total))));
    if (t.frais) foot.append(h('small', { class: 'muted' }, trf('dont livraison : {v}', { v: money(t.frais) })));
    var box = msgBox(); var btn = h('button', { class: 'orange big', type: 'button', disabled: !st.cart.length }, st.type === 'livraison' ? '🚚 ' + tr('Enregistrer la commande') : '✅ ' + tr('Encaisser'));
    btn.onclick = function () { validate(btn, box, t); };
    foot.append(box, btn); return foot;
  }
  function clientPick() {
    var sel = h('select', null, h('option', { value: '' }, tr('Client de passage')), (clients || []).map(function (c) { return h('option', { value: c.id }, c.nom + (c.solde > 0 ? ' (' + money(c.solde) + ')' : '')); }));
    sel.value = st.client ? st.client.id : ''; if (!clients) loadClients();
    sel.onchange = function () { st.client = (clients || []).filter(function (c) { return c.id === sel.value; })[0] || null; if (st.client && st.type === 'livraison') { st.liv.nom = st.liv.nom || st.client.nom; st.liv.tel = st.liv.tel || st.client.tel; st.liv.adresse = st.liv.adresse || st.client.adresse; st.liv.wilaya = st.liv.wilaya || st.client.wilaya; } drawCart(); };
    return sel;
  }
  function livForm() {
    var L = st.liv; var bind = function (k, type, ph) { var el = h('input', { type: type || 'text', value: L[k] || '', placeholder: ph || '' }); el.oninput = function () { L[k] = el.value; }; return el; };
    var w = h('select', null, h('option', { value: '' }, '—'), S.me.wilayas.map(function (x) { return h('option', { value: x }, x + (zones && zones.some(function (z) { return z.wilaya === x; }) ? ' · ' + money(zoneFrais(x)) : '')); })); w.value = L.wilaya; w.onchange = function () { L.wilaya = w.value; drawCart(); };
    var fr = h('input', { type: 'number', min: '0', step: 'any', value: L.frais === null ? '' : L.frais, placeholder: money(zoneFrais(L.wilaya)), inputmode: 'decimal' }); fr.onchange = function () { L.frais = fr.value === '' ? null : num(fr.value); drawCart(); };
    var paid = h('input', { type: 'checkbox', checked: L.deja_paye }); paid.onchange = function () { L.deja_paye = paid.checked; };
    return h('div', { class: 'stack' }, h('div', { class: 'row' }, field('Nom du client', bind('nom')), field('Téléphone', bind('tel', 'tel'))), field('Adresse de livraison', bind('adresse')), h('div', { class: 'row' }, field('Wilaya', w), isStaff() ? field('Frais de livraison', fr) : null),
      h('label', { class: 'inline' }, paid, tr('Déjà payé (CCP / carte)')), h('p', { class: 'muted', style: 'margin:0;font-size:.84rem' }, L.deja_paye ? tr('Aucun encaissement à la livraison.') : '💵 ' + tr('Paiement à la livraison.')));
  }
  function validate(btn, box, t) {
    var o = { type: st.type, lignes: st.cart.map(function (l) { return { produit_id: l.produit_id, qte: l.qte }; }), remise: t.remise, client_id: st.client ? st.client.id : '', mode: st.mode, recu: num(st.recu), acompte: num(st.acompte) };
    if (st.type === 'livraison') Object.assign(o, { nom: st.liv.nom, tel: st.liv.tel, adresse: st.liv.adresse, wilaya: st.liv.wilaya, deja_paye: st.liv.deja_paye, mode: st.liv.deja_paye ? 'ccp' : 'cod' }, isStaff() && st.liv.frais !== null && st.liv.frais !== '' ? { frais: num(st.liv.frais) } : {});
    act(btn, box, function () { return call('venteCreer', o); }).then(function (r) {
      if (!r) return; st.cart.forEach(function (l) { var p = S.cat.produits.filter(function (x) { return x.id === l.produit_id; })[0]; if (p) p.stock = Math.round((p.stock - l.qte) * 1000) / 1000; });
      var liv = st.type === 'livraison'; st.cart = []; st.remise = 0; st.recu = ''; st.acompte = ''; st.client = null; st.mode = 'especes'; if (liv) st.liv = { nom: '', tel: '', adresse: '', wilaya: '', frais: null, deja_paye: false }; cartOpen = false; clients = null; S.clients = null;
      loadBadges(); recuBox(r); drawCart(); drawGrid();
    });
  }
  function loadZones() { if (zones) return; call('zones').then(function (z) { zones = z; drawCart(); }); }
  function loadClients() { if (clients !== null) return; clients = []; call('clienteleListe', {}).then(function (c) { clients = c; var sel = cartEl && cartEl.querySelector('select'); if (sel && !sel.dataset.done) drawCart(); }); }

  return asyncBlock(function () {
    return loadCatalogue(true).then(function (cat) {
      search = h('input', { type: 'search', placeholder: tr('Rechercher ou scanner un code-barres…'), 'aria-label': tr('Rechercher'), autocomplete: 'off', inputmode: 'search' });
      search.oninput = function () { st.q = search.value; drawGrid(); };
      search.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); var v = search.value.trim(); if (/^\d{4,}$/.test(v) || cat.produits.some(function (p) { return p.code === v; })) scanned(v); else { var first = gridEl.querySelector('.pcard'); if (first) first.click(); } } };
      var chips = h('div', { class: 'pill-row' }, h('button', { type: 'button', class: 'pill on', onclick: function (e) { st.cat = ''; chipsOn(e.currentTarget); } }, tr('Tout')), cat.categories.map(function (c) { return h('button', { type: 'button', class: 'pill', onclick: function (e) { st.cat = c.id; chipsOn(e.currentTarget); } }, c.icone + ' ' + c.nom); }));
      function chipsOn(b) { chips.querySelectorAll('.pill').forEach(function (x) { x.classList.toggle('on', x === b); }); drawGrid(); }
      gridEl = h('div', { class: 'pgrid' }); cartEl = h('aside', { class: 'card cart' });
      var cam = scanSupported() ? h('button', { type: 'button', class: 'auto', 'aria-label': tr('Scanner'), onclick: function () { scanCamera().then(scanned); } }, '📷') : null;
      drawGrid(); if (st.type === 'livraison') loadZones(); drawCart();
      var cb = h('button', { id: 'cartbtn', class: 'primary cartbtn', type: 'button', onclick: function () { cartOpen = true; cartEl.classList.add('open'); } });
      drawCart();
      if (!cat.produits.length) return empty('📦', 'Ajoutez d’abord des produits dans « Produits ».');
      setTimeout(function () { if (window.innerWidth > 960) search.focus(); }, 60);
      return h('div', { class: 'pos' }, h('div', { class: 'catalog' }, h('div', { class: 'bar' }, h('div', { class: 'grow' }, search), cam), chips, gridEl), cartEl, cb);
    });
  });
}
function recuBox(r) {
  var v = r.vente; var m; var liv = v.type === 'livraison';
  var body = h('div', null, h('div', { style: 'text-align:center;padding:8px' }, h('span', { class: 'big-e', style: 'font-size:2.4rem;display:block' }, liv ? '🚚' : '✅'), h('h3', null, tr(liv ? 'Commande enregistrée' : 'Vente enregistrée')), h('b', null, v.num), h('div', { style: 'font-size:1.8rem;font-weight:800;margin:6px 0' }, money(v.total)),
    r.rendu ? h('div', { class: 'badge warn', style: 'font-size:1rem;padding:6px 16px' }, trf('Rendu : {v}', { v: money(r.rendu) })) : null, liv ? h('p', { class: 'muted' }, trf('À encaisser à la livraison : {v}', { v: money(v.reste) })) : null),
    h('div', { class: 'foot', style: 'justify-content:center' }, h('button', { type: 'button', onclick: function () { printTicket(r); } }, '🖨 ' + tr('Imprimer le ticket')), h('button', { type: 'button', class: 'primary', onclick: function () { m.close(); } }, tr('Nouvelle vente'))));
  m = modal('Terminé', body, { noFocus: true });
}

/* ---------- Historique des ventes ---------- */
function VentesPage() {
  var f = S.fv = S.fv || { du: today(), au: today(), q: '', statut: '' }; var out = h('div', { class: 'stack' });
  function load() {
    out.replaceChildren(loading());
    call('ventes', { du: f.du, au: f.au, q: f.q, statut: f.statut }).then(function (list) {
      var ok = list.filter(function (v) { return v.statut !== 'annulee' && v.statut !== 'echec'; }); var tot = ok.reduce(function (s, v) { return s + v.total; }, 0);
      out.replaceChildren(h('p', { class: 'muted', style: 'margin:0' }, plural(list.length, 'vente') + ' · ' + tr('Total') + ' : ' + money(tot)),
        list.length ? h('div', { class: 'list' }, list.map(function (v) {
          var liv = STATUT_LIV[v.statut]; var cr = v.statut === 'credit';
          return h('div', { class: 'item click', onclick: function () { venteBox(v.id, load); } }, h('span', { class: 'ico' }, v.type === 'livraison' ? '🚚' : '🧾'), h('div', { class: 'main' }, h('b', null, v.num + (v.client_nom ? ' · ' + v.client_nom : '')), h('small', null, frDateTime(v.date) + ' · ' + v.agent_nom + ' · ' + tr(MODE_LIB[v.mode] || v.mode))),
            h('div', { class: 'end' }, money(v.total), h('div', null, v.statut === 'annulee' ? h('span', { class: 'badge gray' }, tr('Annulée')) : cr ? h('span', { class: 'badge warn' }, trf('Reste {v}', { v: money(v.reste) })) : v.type === 'livraison' && liv ? h('span', { class: 'badge ' + liv[1] }, tr(liv[0])) : null)));
        })) : empty('🧾', 'Aucune vente sur cette période'));
    }).catch(function (e) { out.replaceChildren(h('p', { class: 'msg err' }, tr(e.message))); });
  }
  var du = h('input', { type: 'date', value: f.du }); var au = h('input', { type: 'date', value: f.au }); var q = h('input', { type: 'search', value: f.q, placeholder: tr('N° de ticket, client…') });
  du.onchange = function () { f.du = du.value; load(); }; au.onchange = function () { f.au = au.value; load(); }; q.onchange = function () { f.q = q.value; load(); };
  function range(a, b) { f.du = a; f.au = b; du.value = a; au.value = b; load(); }
  var t = today(); var d1 = addDays(t, -1);
  var rap = h('div', { class: 'pill-row' }, [['Aujourd’hui', t, t], ['Hier', d1, d1], ['7 jours', addDays(t, -6), t], ['Ce mois', t.slice(0, 8) + '01', t]].map(function (r) { return h('button', { class: 'pill', type: 'button', onclick: function () { range(r[1], r[2]); } }, tr(r[0])); }));
  load();
  return h('div', { class: 'stack' }, h('div', { class: 'card compact' }, rap, h('div', { class: 'row', style: 'margin-top:8px' }, field('Du', du), field('Au', au), field('Recherche', q, 'grow2'))), out);
}
function venteBox(id, refresh) {
  var body = asyncBlock(function () {
    return call('vente', id).then(function (r) {
      var v = r.vente; var m2 = { close: function () {} }; var staff = isStaff(); var box = msgBox();
      var rows = r.lignes.map(function (l) { return h('tr', null, h('td', null, l.nom), h('td', { class: 'num' }, qte(l.qte, '') + ' × ' + nf(l.pu)), h('td', { class: 'num' }, nf(l.total))); });
      var cancel = staff && v.statut !== 'annulee' ? h('button', { class: 'danger', type: 'button', onclick: function () { askBox('Annuler la vente', 'Motif de l’annulation', '').then(function (motif) { if (motif === null) return; act(cancel, box, function () { return call('venteAnnuler', v.id, motif); }, 'Vente annulée').then(function (x) { if (x) { document.querySelector('.overlay') && document.querySelectorAll('.overlay').forEach(function (o) { o.remove(); }); if (refresh) refresh(); S.cat = null; } }); }); } }, tr('Annuler la vente')) : null;
      return h('div', null, h('div', { class: 'bar' }, h('b', null, v.num), h('span', { class: 'muted' }, frDateTime(v.date) + ' · ' + v.agent_nom), v.statut === 'annulee' ? h('span', { class: 'badge gray' }, tr('Annulée')) : null),
        v.client_nom ? h('p', { class: 'muted', style: 'margin:4px 0' }, '👤 ' + v.client_nom + (v.tel ? ' · ' + v.tel : '')) : null, v.type === 'livraison' ? h('p', { class: 'muted', style: 'margin:4px 0' }, '🚚 ' + v.adresse + ', ' + v.wilaya + (v.livreur_nom ? ' · ' + v.livreur_nom : '')) : null,
        h('div', { class: 'gridwrap' }, h('table', { class: 'table' }, h('tbody', null, rows))),
        h('div', { class: 'stack', style: 'margin-top:10px' }, h('div', { class: 'bar' }, h('span', { class: 'grow' }, tr('Total')), h('b', null, money(v.total))), v.remise ? h('div', { class: 'bar muted' }, h('span', { class: 'grow' }, tr('Remise')), '-' + money(v.remise)) : null, v.frais ? h('div', { class: 'bar muted' }, h('span', { class: 'grow' }, tr('Livraison')), money(v.frais)) : null,
          h('div', { class: 'bar muted' }, h('span', { class: 'grow' }, tr(MODE_LIB[v.mode] || v.mode)), money(v.paye)), v.reste > 0 ? h('div', { class: 'bar' }, h('span', { class: 'grow' }, tr('Reste à payer')), h('b', { style: 'color:var(--danger)' }, money(v.reste))) : null, staff && v.cout !== undefined ? h('div', { class: 'bar muted' }, h('span', { class: 'grow' }, tr('Marge')), money(v.total - v.frais - v.cout)) : null, v.note ? h('small', null, v.note) : null),
        box, h('div', { class: 'foot' }, cancel, h('button', { class: 'primary', type: 'button', onclick: function () { printTicket(r); } }, '🖨 ' + tr('Imprimer le ticket'))));
    });
  });
  modal('Détail de la vente', body, { noFocus: true });
}

/* ---------- Livraisons ---------- */
function LivraisonsPage() {
  var wrap = h('div', { class: 'stack' }); var livreurs = null; var isLiv = role() === 'livreur'; var histo = false;
  function maps(v) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(v.adresse + ' ' + v.wilaya + ' Algérie'); }
  function chooseLivreur(v, next) {
    call('livreurs').then(function (list) {
      if (!list.length) { toast('Créez d’abord un livreur dans « Équipe »'); return; }
      if (list.length === 1 || v.livreur_id) { next(v.livreur_id || list[0].id); return; }
      var sel = h('select', null, list.map(function (l) { return h('option', { value: l.id }, l.nom); })); var m;
      m = modal('Choisir le livreur', h('div', null, field('Livreur', sel), h('div', { class: 'foot' }, h('button', { class: 'primary', type: 'button', onclick: function () { m.close(); next(sel.value); } }, tr('Valider')))));
    });
  }
  function step(v, statut, extra) { return call('livraisonStatut', v.id, statut, extra || {}).then(function () { S.cat = null; load(); loadBadges(); }).catch(function (e) { toast(e.message); }); }
  function card(v) {
    var s = STATUT_LIV[v.statut]; var acts = [];
    if (!isLiv) {
      if (v.statut === 'nouvelle') acts.push(h('button', { class: 'primary sm', type: 'button', onclick: function () { step(v, 'preparee'); } }, '📦 ' + tr('Préparée')));
      if (v.statut === 'nouvelle' || v.statut === 'preparee') acts.push(h('button', { class: 'orange sm', type: 'button', onclick: function () { chooseLivreur(v, function (id) { step(v, 'en_livraison', { livreur_id: id }); }); } }, '🚚 ' + tr('Envoyer en livraison')));
      if (v.statut === 'en_livraison') acts.push(h('button', { class: 'primary sm', type: 'button', onclick: function () { step(v, 'livree'); } }, '✅ ' + tr('Livrée')), h('button', { class: 'sm', type: 'button', onclick: function () { askBox('Échec de livraison', 'Raison', '').then(function (n) { if (n !== null) step(v, 'echec', { note: n }); }); } }, tr('Échec')));
      if (v.statut === 'echec') acts.push(h('button', { class: 'sm', type: 'button', onclick: function () { step(v, 'nouvelle'); } }, '↺ ' + tr('Reprogrammer')));
      if (['nouvelle', 'preparee'].indexOf(v.statut) >= 0 && isStaff()) acts.push(h('button', { class: 'danger sm', type: 'button', onclick: function () { confirmBox('Annuler cette commande ? Le stock sera remis.', 'Annuler la commande', true).then(function (y) { if (y) step(v, 'annulee'); }); } }, tr('Annuler')));
    } else if (v.statut === 'en_livraison') {
      acts.push(h('button', { class: 'primary big', type: 'button', onclick: function () { confirmBox(trf('Confirmer la livraison et l’encaissement de {v} ?', { v: money(v.reste) }), 'Livrée').then(function (y) { if (y) step(v, 'livree'); }); } }, '✅ ' + tr('Livrée') + (v.reste > 0 ? ' · ' + money(v.reste) : '')),
        h('button', { class: 'sm', type: 'button', onclick: function () { askBox('Échec de livraison', 'Raison (client absent, adresse introuvable…)', '').then(function (n) { if (n !== null) step(v, 'echec', { note: n }); }); } }, tr('Échec')));
    }
    return h('div', { class: 'card order' }, h('div', { class: 'top2' }, h('div', null, h('b', null, v.client_nom || v.num), h('small', null, v.num + ' · ' + frDateTime(v.date))), h('span', { class: 'badge ' + (s ? s[1] : '') }, tr(s ? s[0] : v.statut))),
      h('div', { dir: 'auto' }, '📍 ' + v.adresse + ' — ' + v.wilaya), h('div', { class: 'bar' }, h('a', { class: 'btn sm', href: 'tel:' + v.tel.replace(/\s/g, '') }, '📞 ' + v.tel), h('a', { class: 'btn sm', href: maps(v), target: '_blank', rel: 'noopener' }, '🗺 ' + tr('Itinéraire'))),
      h('div', { class: 'bar' }, v.reste > 0 ? h('b', { style: 'color:var(--orange)' }, '💵 ' + trf('À encaisser : {v}', { v: money(v.reste) })) : h('span', { class: 'badge' }, '✓ ' + tr('Payé')), v.livreur_nom ? h('small', null, '🚚 ' + v.livreur_nom) : null), v.note ? h('small', null, v.note) : null, acts.length ? h('div', { class: 'acts' }, acts) : null);
  }
  function load() {
    wrap.replaceChildren(loading());
    Promise.all([call('livraisons', { historique: histo }), !isLiv && isStaff() ? call('livraisonRapport', {}) : Promise.resolve([])]).then(function (res) {
      var list = res[0]; var rap = res[1]; var cols = isLiv ? [['en_livraison', 'À livrer'], ['livree', 'Livrées aujourd’hui']] : [['nouvelle', 'Nouvelles'], ['preparee', 'Préparées'], ['en_livraison', 'En livraison'], ['termine', 'Terminées']];
      var kan = h('div', { class: 'kanban' }, cols.map(function (c) {
        var items = list.filter(function (v) { return c[0] === 'termine' ? ['livree', 'echec', 'annulee'].indexOf(v.statut) >= 0 : v.statut === c[0]; });
        return h('div', { class: 'col' }, h('h3', null, tr(c[1]), h('span', { class: 'badge' }, items.length)), h('div', { class: 'cards' }, items.length ? items.map(card) : h('div', { class: 'empty', style: 'padding:14px' }, '—')));
      }));
      var due = rap.filter(function (r) { return r.a_verser > 0 || r.en_cours; });
      var fonds = due.length ? h('section', { class: 'card' }, h('h2', null, '💰 ' + tr('Remise des fonds')), h('div', { class: 'list' }, due.map(function (r) { return h('div', { class: 'item' }, h('span', { class: 'ico' }, '🚚'), h('div', { class: 'main' }, h('b', null, r.nom), h('small', null, trf('{a} livrées · {b} en cours', { a: r.livrees, b: r.en_cours }))), h('div', { class: 'end' }, money(r.a_verser)),
        r.a_verser > 0 ? h('button', { class: 'primary sm', type: 'button', onclick: function () { confirmBox(trf('Confirmer la réception de {v} de la part de {n} ?', { v: money(r.a_verser), n: r.nom }), 'Argent reçu').then(function (y) { if (y) call('livraisonVerser', r.ids).then(function () { toast('Fonds enregistrés'); load(); }); }); } }, tr('Argent reçu')) : null); }))) : null;
      var bar = h('div', { class: 'bar' }, h('div', { class: 'grow' }, !isLiv ? h('label', { class: 'inline' }, h('input', { type: 'checkbox', checked: histo, onchange: function (e) { histo = e.target.checked; load(); } }), tr('Voir les 7 derniers jours')) : null), !isLiv ? h('button', { class: 'orange', type: 'button', onclick: function () { S.posType = 'livraison'; go('/caisse'); } }, '➕ ' + tr('Nouvelle commande')) : h('button', { type: 'button', onclick: load }, '↻ ' + tr('Actualiser')));
      wrap.replaceChildren(bar, fonds, list.length ? kan : empty('🚚', isLiv ? 'Aucune course pour le moment' : 'Aucune commande à livrer'));
    }).catch(function (e) { wrap.replaceChildren(h('p', { class: 'msg err' }, tr(e.message))); });
  }
  load(); return wrap;
}
Object.assign(ROUTES, { '/': DashboardPage, '/caisse': CaissePage, '/ventes': VentesPage, '/livraisons': LivraisonsPage });
