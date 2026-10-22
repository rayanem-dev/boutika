/** Tableau de bord et rapports : chiffre d'affaires, bénéfice (marge), dépenses, répartitions. Les ventes annulées et les livraisons échouées ne comptent pas. */
var Rapports = (function () {
  function staff(u) { return u && (u.role === 'admin' || u.role === 'chef'); }
  function compte(v) { return v.statut !== 'annulee' && v.statut !== 'echec'; }
  function realise(v) { return compte(v) && (v.type !== 'livraison' || v.statut === 'livree'); } // une livraison compte quand elle est livrée

  function agreger(ventes) {
    var r = { ventes: 0, ca: 0, cout: 0, remises: 0, tva: 0, encaisse: 0, panier_moyen: 0 };
    ventes.filter(realise).forEach(function (v) { r.ventes += 1; r.ca += num_(v.total); r.cout += num_(v.cout); r.remises += num_(v.remise); r.tva += num_(v.tva); r.encaisse += num_(v.paye); });
    r.ca = round2_(r.ca); r.cout = round2_(r.cout); r.benefice = round2_(r.ca - r.cout - ventes.filter(realise).reduce(function (s, v) { return s + num_(v.frais); }, 0)); r.remises = round2_(r.remises); r.tva = round2_(r.tva); r.encaisse = round2_(r.encaisse);
    r.panier_moyen = r.ventes ? round2_(r.ca / r.ventes) : 0; return r;
  }
  function dashboard(u) {
    var today = Dates.today(); var debutMois = today.slice(0, 8) + '01'; var depuis = Dates.addDays(today, -13) < debutMois ? Dates.addDays(today, -13) : debutMois;
    var ventes = Store.readWhile('Ventes', function (v) { return v.jour >= depuis; });
    if (!staff(u)) ventes = ventes.filter(function (v) { return v.agent_id === u.id; });
    var jour = agreger(ventes.filter(function (v) { return v.jour === today; })); var mois = agreger(ventes.filter(function (v) { return v.jour >= debutMois; }));
    var serie = []; for (var i = 13; i >= 0; i -= 1) { var j = Dates.addDays(today, -i); serie.push({ jour: j, ca: agreger(ventes.filter(function (v) { return v.jour === j; })).ca }); }
    var out = { jour: jour, mois: mois, serie: serie, a_livrer: 0, dette_clients: 0, alertes: { rupture: 0, bas: 0, peremption: 0 }, top: [], modes: {}, depenses_mois: 0 };
    if (!staff(u)) { delete jour.cout; delete jour.benefice; delete mois.cout; delete mois.benefice; return out; }
    var lignes = Store.readWhile('VenteLignes', function (l) { return l.jour >= debutMois; }); var ok = {}; ventes.filter(function (v) { return v.jour >= debutMois && realise(v); }).forEach(function (v) { ok[v.id] = v; out.modes[v.mode] = round2_((out.modes[v.mode] || 0) + num_(v.total)); });
    var tops = {}; lignes.forEach(function (l) { if (!ok[l.vente_id]) return; var t = tops[l.produit_id] || (tops[l.produit_id] = { nom: l.nom, qte: 0, ca: 0 }); t.qte += num_(l.qte); t.ca += num_(l.total); });
    out.top = Object.keys(tops).map(function (k) { tops[k].ca = round2_(tops[k].ca); tops[k].qte = Stock.round3(tops[k].qte); return tops[k]; }).sort(function (a, b) { return b.ca - a.ca; }).slice(0, 5);
    out.a_livrer = Store.readWhile('Ventes', function (v) { return v.jour >= Dates.addDays(today, -45); }).filter(function (v) { return v.type === 'livraison' && ['nouvelle', 'preparee', 'en_livraison'].indexOf(v.statut) >= 0; }).length;
    out.dette_clients = round2_(Store.readTable('Clientele').reduce(function (s, c) { return s + Math.max(0, num_(c.solde)); }, 0));
    var al = Stock.alertes(); out.alertes = { rupture: al.rupture.length, bas: al.bas.length, peremption: al.peremption.length };
    out.depenses_mois = round2_(Store.readWhile('Depenses', function (d) { return d.jour >= debutMois; }).reduce(function (s, d) { return s + num_(d.montant); }, 0));
    out.resultat_mois = round2_(mois.benefice - out.depenses_mois); return out;
  }
  // Rapport détaillé sur une période (jours) : total, par jour, par produit, par catégorie, par vendeur, par mode de paiement.
  function rapport(u, o) {
    o = o || {}; var today = Dates.today(); var du = Dates.valid(o.du) ? o.du : today.slice(0, 8) + '01'; var au = Dates.valid(o.au) ? o.au : today;
    if (du > au) throw httpErr_('La date de début est après la date de fin'); if (Dates.diffDays(au, du) > 366) throw httpErr_('Période limitée à un an');
    var ventes = Store.readWhile('Ventes', function (v) { return v.jour >= du; }).filter(function (v) { return v.jour <= au && realise(v); });
    var ids = {}; ventes.forEach(function (v) { ids[v.id] = v; });
    var prods = {}; Store.readTable('Produits').forEach(function (p) { prods[p.id] = p; }); var cats = {}; Store.readTable('Categories').forEach(function (c) { cats[c.id] = c.nom; });
    var lignes = Store.readWhile('VenteLignes', function (l) { return l.jour >= du; }).filter(function (l) { return ids[l.vente_id]; });
    var parProduit = {}; var parCat = {};
    lignes.forEach(function (l) {
      var p = parProduit[l.produit_id] || (parProduit[l.produit_id] = { nom: l.nom, qte: 0, ca: 0, marge: 0 });
      p.qte += num_(l.qte); p.ca += num_(l.total); p.marge += num_(l.total) - num_(l.cout);
      var cn = (prods[l.produit_id] && cats[prods[l.produit_id].categorie_id]) || 'Sans catégorie'; var c = parCat[cn] || (parCat[cn] = { nom: cn, ca: 0, marge: 0 }); c.ca += num_(l.total); c.marge += num_(l.total) - num_(l.cout);
    });
    function liste(m, tri) { return Object.keys(m).map(function (k) { var x = m[k]; Object.keys(x).forEach(function (f) { if (typeof x[f] === 'number') x[f] = round2_(x[f]); }); return x; }).sort(function (a, b) { return b[tri] - a[tri]; }); }
    var parJour = {}; var parVendeur = {}; var modes = {};
    ventes.forEach(function (v) { (parJour[v.jour] = parJour[v.jour] || []).push(v); var s = parVendeur[v.agent_nom] || (parVendeur[v.agent_nom] = { nom: v.agent_nom, ventes: 0, ca: 0 }); s.ventes += 1; s.ca += num_(v.total); modes[v.mode] = round2_((modes[v.mode] || 0) + num_(v.total)); });
    var jours = Object.keys(parJour).sort().map(function (j) { var a = agreger(parJour[j]); return { jour: j, ventes: a.ventes, ca: a.ca, benefice: a.benefice }; });
    var dep = Store.readWhile('Depenses', function (d) { return d.jour >= du; }).filter(function (d) { return d.jour <= au; }); var depTotal = round2_(dep.reduce(function (s, d) { return s + num_(d.montant); }, 0));
    var parDep = {}; dep.forEach(function (d) { parDep[d.categorie] = round2_((parDep[d.categorie] || 0) + num_(d.montant)); });
    var tot = agreger(ventes);
    return { du: du, au: au, total: tot, depenses: depTotal, depenses_par_categorie: parDep, resultat: round2_(tot.benefice - depTotal), jours: jours, produits: liste(parProduit, 'ca').slice(0, 100), categories: liste(parCat, 'ca'), vendeurs: liste(parVendeur, 'ca'), modes: modes,
      annulees: Store.readWhile('Ventes', function (v) { return v.jour >= du; }).filter(function (v) { return v.jour <= au && v.statut === 'annulee'; }).length };
  }
  // Pastilles du menu (et signe de vie de l'utilisateur) : stock à surveiller, livraisons à traiter.
  function badges(u) {
    var out = { stock: 0, livraisons: 0, peremption: 0 };
    if (u.role === 'livreur') { out.livraisons = Livraison.liste(u, {}).filter(function (v) { return v.statut === 'en_livraison'; }).length; return out; }
    if (staff(u) || u.role === 'agent') { out.livraisons = Livraison.liste(u, {}).filter(function (v) { return ['nouvelle', 'preparee'].indexOf(v.statut) >= 0; }).length; }
    if (staff(u)) { var a = Stock.alertes(); out.stock = a.rupture.length + a.bas.length; out.peremption = a.peremption.length; }
    return out;
  }
  return { dashboard: dashboard, rapport: rapport, badges: badges };
})();
