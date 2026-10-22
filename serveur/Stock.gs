/** Stock : mouvements (journal), ajustements et inventaire, alertes (rupture, stock bas, péremption). */
var Stock = (function () {
  function round3(n) { return Math.round((Number(n) + Number.EPSILON) * 1000) / 1000; }
  function staff(u) { return u && (u.role === 'admin' || u.role === 'chef'); }

  // Applique des variations de stock : items = [{ produit (ligne Produits), delta, type, ref, note }] ; écrit le produit et une ligne du journal par variation.
  function appliquer(u, items) {
    if (!items.length) return;
    var now = Dates.now(); var jour = Dates.today(); var agent = u ? u.nom : 'système'; var mouvs = []; var prods = {};
    items.forEach(function (it) {
      var p = prods[it.produit.id] || it.produit; p.stock = String(round3(num_(p.stock) + it.delta)); prods[p.id] = p;
      mouvs.push({ id: newId_('M'), date: now, jour: jour, produit_id: p.id, nom: p.nom + (p.variante ? ' — ' + p.variante : ''), type: it.type, qte: String(round3(it.delta)), ref: it.ref || '', agent_nom: agent, note: clip_(it.note, 200) });
    });
    Store.upsertMany('Produits', Object.keys(prods).map(function (k) { return prods[k]; }));
    Store.append('Mouvements', mouvs);
  }
  // mode : « inventaire » (quantité comptée), « entree » (+), « perte » (−) ou « ajustement » (± relatif).
  function ajuster(u, o) {
    o = o || {}; var p = Store.readTable('Produits').filter(function (x) { return x.id === o.produit_id; })[0]; if (!p) throw httpErr_('Produit introuvable');
    var q = num_(o.quantite); var mode = o.mode || 'ajustement'; var delta;
    if (mode === 'inventaire') { if (q < 0) throw httpErr_('Quantité invalide'); delta = q - num_(p.stock); }
    else if (mode === 'perte') { if (q <= 0) throw httpErr_('Quantité invalide'); delta = -q; }
    else if (mode === 'entree') { if (q <= 0) throw httpErr_('Quantité invalide'); delta = q; }
    else if (mode === 'ajustement') delta = q;
    else throw httpErr_('Opération inconnue');
    if (!delta) return { produit_id: p.id, stock: num_(p.stock) };
    if (num_(p.stock) + delta < 0 && Params.get().stock_negatif !== '1') throw httpErr_('Le stock ne peut pas devenir négatif');
    var per = clip_(o.peremption, 10); if (per && !Dates.valid(per)) throw httpErr_('Date de péremption : AAAA-MM-JJ');
    if (per && delta > 0) p.peremption = !p.peremption || num_(p.stock) <= 0 || per < p.peremption ? per : p.peremption;
    appliquer(u, [{ produit: p, delta: delta, type: mode === 'inventaire' ? 'inventaire' : mode === 'perte' ? 'perte' : 'ajustement', ref: '', note: o.note }]);
    return { produit_id: p.id, stock: num_(p.stock) };
  }
  function mouvements(u, o) {
    o = o || {}; var du = Dates.valid(o.du) ? o.du : Dates.addDays(Dates.today(), -30);
    var rows = Store.readWhile('Mouvements', function (m) { return m.jour >= du; });
    if (o.produit_id) rows = rows.filter(function (m) { return m.produit_id === o.produit_id; });
    return rows.reverse().slice(0, Math.min(500, Number(o.limite) || 200)).map(function (m) { m.qte = num_(m.qte); return m; });
  }
  function alertes() {
    var p = Params.get(); var def = num_(p.seuil_defaut); var jours = num_(p.alerte_peremption); var today = Dates.today();
    var bas = []; var rupture = []; var per = [];
    Store.readTable('Produits').forEach(function (x) {
      if (x.actif !== '1') return; var s = num_(x.stock); var seuil = x.seuil === '' ? def : num_(x.seuil);
      var base = { id: x.id, nom: x.nom + (x.variante ? ' — ' + x.variante : ''), stock: s, unite: x.unite, seuil: seuil, peremption: x.peremption };
      if (s <= 0) rupture.push(base); else if (s <= seuil) bas.push(base);
      if (p.peremption_active === '1' && x.peremption && s > 0) { var d = Dates.diffDays(x.peremption, today); if (d <= jours) per.push(Object.assign({ jours: d }, base)); }
    });
    per.sort(function (a, b) { return a.jours - b.jours; });
    return { rupture: rupture, bas: bas, peremption: per };
  }
  return { appliquer: appliquer, ajuster: ajuster, mouvements: mouvements, alertes: alertes, round3: round3 };
})();
