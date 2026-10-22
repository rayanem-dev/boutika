/** Catalogue : catégories et produits (universel : pièces, poids, volumes ; péremption et variantes en option). */
var Catalogue = (function () {
  var NUM = ['prix_achat', 'prix_vente', 'stock', 'seuil'];
  function staff(u) { return u && (u.role === 'admin' || u.role === 'chef'); }
  function typed(p, u) {
    var o = Object.assign({}, p); NUM.forEach(function (k) { o[k] = p[k] === '' && k === 'seuil' ? null : num_(p[k]); });
    o.actif = p.actif === '1'; if (!staff(u)) delete o.prix_achat; return o;
  }
  function categories() { return Store.readTable('Categories').sort(function (a, b) { return num_(a.ordre) - num_(b.ordre); }); }

  function liste(u, o) {
    o = o || {}; var rows = Store.readTable('Produits');
    if (!o.archives) rows = rows.filter(function (p) { return p.actif === '1'; });
    return { produits: rows.map(function (p) { return typed(p, u); }), categories: categories() };
  }
  function parCode(u, code) {
    code = clip_(code, 40); if (!code) return null;
    var p = Store.readTable('Produits').filter(function (x) { return x.actif === '1' && (x.code === code || x.id === code); })[0];
    return p ? typed(p, u) : null;
  }

  function categorieSave(u, o) {
    o = o || {}; var nom = clip_(o.nom, 40); if (nom.length < 2) throw httpErr_('Nom de la catégorie obligatoire');
    var rows = categories(); var c = o.id ? rows.filter(function (x) { return x.id === o.id; })[0] : null;
    if (o.id && !c) throw httpErr_('Catégorie introuvable');
    if (rows.some(function (x) { return x.nom.toLowerCase() === nom.toLowerCase() && (!c || x.id !== c.id); })) throw httpErr_('Cette catégorie existe déjà');
    var couleur = /^#[0-9a-fA-F]{6}$/.test(String(o.couleur || '')) ? o.couleur : (c ? c.couleur : '#64748B');
    var n = c || { id: newId_('C'), ordre: String(rows.length + 1) };
    n.nom = nom; n.icone = clip_(o.icone, 8) || (c ? c.icone : '📦'); n.couleur = couleur;
    if (o.ordre !== undefined) n.ordre = String(num_(o.ordre));
    Store.upsert('Categories', n); return n;
  }
  function categorieDelete(u, id) {
    var n = Store.readTable('Produits').filter(function (p) { return p.categorie_id === id; }).length;
    if (n) throw httpErr_('Catégorie utilisée par ' + n + ' produit(s) : déplacez-les ou archivez-les d\'abord');
    Store.remove('Categories', id); return { supprime: id };
  }

  function produitSave(u, o) {
    o = o || {}; var p = Params.get(); var rows = Store.readTable('Produits');
    var cur = o.id ? rows.filter(function (x) { return x.id === o.id; })[0] : null;
    if (o.id && !cur) throw httpErr_('Produit introuvable');
    var nom = clip_(o.nom, 80); if (nom.length < 2) throw httpErr_('Nom du produit obligatoire');
    var unite = o.unite || (cur ? cur.unite : 'pce'); if (CFG.UNITES.indexOf(unite) < 0) throw httpErr_('Unité invalide');
    var pv = num_(o.prix_vente); var pa = num_(o.prix_achat);
    if (pv < 0 || pa < 0 || pv > 100000000) throw httpErr_('Prix invalide');
    var cat = clip_(o.categorie_id, 40);
    if (cat && !Store.readTable('Categories').some(function (c) { return c.id === cat; })) throw httpErr_('Catégorie introuvable');
    var code = clip_(o.code, 40);
    if (code && rows.some(function (x) { return x.code === code && (!cur || x.id !== cur.id); })) throw httpErr_('Ce code-barres est déjà utilisé par un autre produit');
    var per = clip_(o.peremption, 10); if (per && !Dates.valid(per)) throw httpErr_('Date de péremption : AAAA-MM-JJ');
    var seuil = o.seuil === '' || o.seuil === null || o.seuil === undefined ? (cur ? cur.seuil : '') : String(Math.max(0, num_(o.seuil)));
    var n = cur || { id: newId_('P'), stock: '0', actif: '1', cree_le: Dates.today() };
    n.code = code; n.nom = nom; n.categorie_id = cat; n.unite = unite; n.prix_vente = String(round2_(pv)); n.prix_achat = String(round2_(pa)); n.seuil = seuil;
    n.peremption = per; n.marque = clip_(o.marque, 60); n.variante = clip_(o.variante, 60); n.icone = clip_(o.icone, 8); n.note = clip_(o.note, 300);
    if (!cur) {
      var s0 = Math.max(0, num_(o.stock)); n.stock = '0'; Store.append('Produits', n);
      if (s0 > 0) Stock.appliquer(u, [{ produit: n, delta: s0, type: 'ajustement', ref: 'initial', note: 'Stock initial' }]);
      return typed(Store.readTable('Produits').filter(function (x) { return x.id === n.id; })[0], u);
    }
    Store.upsert('Produits', n); return typed(n, u);
  }
  function archiver(u, id, archive) {
    var p = Store.readTable('Produits').filter(function (x) { return x.id === id; })[0]; if (!p) throw httpErr_('Produit introuvable');
    p.actif = archive === false ? '1' : '0'; Store.upsert('Produits', p); return typed(p, u);
  }

  // Import en masse (fichier CSV lu par la page) : crée les catégories manquantes, crée les nouveaux produits, met à jour les prix des codes déjà connus.
  function importer(u, lignes) {
    if (!Array.isArray(lignes) || !lignes.length) throw httpErr_('Aucune ligne à importer');
    if (lignes.length > 500) throw httpErr_('500 lignes maximum par import');
    var cats = categories(); var produits = Store.readTable('Produits'); var neufs = []; var maj = []; var crees = 0; var modifies = 0; var erreurs = [];
    var catNeuves = [];
    function catId(nom) {
      nom = clip_(nom, 40); if (!nom) return '';
      var c = cats.concat(catNeuves).filter(function (x) { return x.nom.toLowerCase() === nom.toLowerCase(); })[0];
      if (!c) { c = { id: newId_('C'), nom: nom, icone: '📦', couleur: '#64748B', ordre: String(cats.length + catNeuves.length + 1) }; catNeuves.push(c); }
      return c.id;
    }
    lignes.forEach(function (l, i) {
      try {
        var nom = clip_(l.nom, 80); if (nom.length < 2) throw new Error('nom manquant');
        var unite = CFG.UNITES.indexOf(l.unite) >= 0 ? l.unite : 'pce'; var code = clip_(l.code, 40);
        var per = clip_(l.peremption, 10); if (per && !Dates.valid(per)) per = '';
        var ex = code ? produits.concat(neufs).filter(function (x) { return x.code === code; })[0] : null;
        if (ex) { ex.nom = nom; ex.prix_vente = String(round2_(num_(l.prix_vente))); if (l.prix_achat !== undefined && l.prix_achat !== '') ex.prix_achat = String(round2_(num_(l.prix_achat))); maj.push(ex); modifies += 1; return; }
        var n = { id: newId_('P'), code: code, nom: nom, categorie_id: catId(l.categorie), unite: unite, prix_achat: String(round2_(num_(l.prix_achat))), prix_vente: String(round2_(num_(l.prix_vente))), stock: '0',
          seuil: l.seuil === undefined || l.seuil === '' ? '' : String(num_(l.seuil)), peremption: per, marque: clip_(l.marque, 60), variante: clip_(l.variante, 60), icone: '', actif: '1', note: '', cree_le: Dates.today() };
        neufs.push(n); crees += 1; n._stock = Math.max(0, num_(l.stock));
      } catch (e) { erreurs.push('Ligne ' + (i + 1) + ' : ' + e.message); }
    });
    Store.append('Categories', catNeuves);
    var stocks = neufs.filter(function (n) { return n._stock > 0; }).map(function (n) { return { produit: n, delta: n._stock, type: 'ajustement', ref: 'import', note: 'Stock initial (import)' }; });
    neufs.forEach(function (n) { delete n._stock; });
    Store.append('Produits', neufs); Store.upsertMany('Produits', maj);
    if (stocks.length) Stock.appliquer(u, stocks);
    return { crees: crees, modifies: modifies, categories: catNeuves.length, erreurs: erreurs };
  }
  // Produits d'exemple d'un modèle (démonstration / essai).
  function exemples(u, modele, cats) {
    var out = []; var i = 0;
    modele.exemples.forEach(function (e) {
      var c = cats.filter(function (x) { return x.nom === e[0]; })[0]; i += 1;
      var n = { id: newId_('P'), code: '613' + ('000000000' + (Date.now() % 1000000 + i)).slice(-9) + String(i % 10), nom: e[1], categorie_id: c ? c.id : '', unite: e[4], prix_achat: String(e[2]), prix_vente: String(e[3]), stock: '0', seuil: '',
        peremption: e[8] ? Dates.addDays(Dates.today(), e[8]) : '', marque: e[6] || '', variante: e[7] || '', icone: '', actif: '1', note: '', cree_le: Dates.today() };
      out.push({ n: n, stock: e[5] });
    });
    Store.append('Produits', out.map(function (x) { return x.n; }));
    Stock.appliquer(u, out.map(function (x) { return { produit: x.n, delta: x.stock, type: 'ajustement', ref: 'exemple', note: 'Stock initial' }; }));
    return out.length;
  }
  return { liste: liste, parCode: parCode, categories: categories, categorieSave: categorieSave, categorieDelete: categorieDelete, produitSave: produitSave, archiver: archiver, importer: importer, exemples: exemples, typed: typed };
})();
