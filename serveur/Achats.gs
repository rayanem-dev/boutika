/** Fournisseurs et achats : un achat augmente le stock et met à jour le coût moyen pondéré (prix d'achat) des produits. */
var Achats = (function () {
  function fournisseurs() {
    var dettes = {}; Store.readWhile('Achats', function (a) { return a.jour >= Dates.addDays(Dates.today(), -730); }).forEach(function (a) { dettes[a.fournisseur_id] = (dettes[a.fournisseur_id] || 0) + num_(a.total) - num_(a.paye); });
    return Store.readTable('Fournisseurs').map(function (f) { f.dette = round2_(dettes[f.id] || 0); return f; }).sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }); });
  }
  function fournisseurSave(u, o) {
    o = o || {}; var nom = clip_(o.nom, 80); if (nom.length < 2) throw httpErr_('Nom du fournisseur obligatoire');
    var rows = Store.readTable('Fournisseurs'); var f = o.id ? rows.filter(function (x) { return x.id === o.id; })[0] : null; if (o.id && !f) throw httpErr_('Fournisseur introuvable');
    f = f || { id: newId_('F') }; f.nom = nom; f.tel = clip_(o.tel, 30); f.adresse = clip_(o.adresse, 200); f.note = clip_(o.note, 300); Store.upsert('Fournisseurs', f); return f;
  }
  function fournisseurDelete(u, id) {
    if (Store.readTable('Achats').some(function (a) { return a.fournisseur_id === id; })) throw httpErr_('Ce fournisseur a des achats enregistrés : il ne peut pas être supprimé');
    Store.remove('Fournisseurs', id); return { supprime: id };
  }
  function creer(u, o) {
    o = o || {}; var f = o.fournisseur_id ? Store.readTable('Fournisseurs').filter(function (x) { return x.id === o.fournisseur_id; })[0] : null;
    if (o.fournisseur_id && !f) throw httpErr_('Fournisseur introuvable');
    var items = o.lignes; if (!Array.isArray(items) || !items.length) throw httpErr_('Aucune ligne dans l\'achat');
    var prods = {}; Store.readTable('Produits').forEach(function (p) { prods[p.id] = p; }); var total = 0; var lignes = []; var mouv = [];
    items.forEach(function (l) {
      var p = prods[l.produit_id]; if (!p) throw httpErr_('Produit introuvable'); var q = Stock.round3(num_(l.qte)); var pa = round2_(num_(l.pa));
      if (!(q > 0)) throw httpErr_('Quantité invalide : ' + p.nom); if (pa < 0) throw httpErr_('Prix d\'achat invalide : ' + p.nom);
      var per = clip_(l.peremption, 10); if (per && !Dates.valid(per)) throw httpErr_('Date de péremption : AAAA-MM-JJ');
      var avant = Math.max(0, num_(p.stock)); p.prix_achat = String(avant + q > 0 ? round2_((avant * num_(p.prix_achat) + q * pa) / (avant + q)) : pa);
      if (per) p.peremption = !p.peremption || avant <= 0 || per < p.peremption ? per : p.peremption;
      total += q * pa; lignes.push({ produit_id: p.id, nom: p.nom, qte: q, pa: pa, peremption: per, lot: clip_(l.lot, 30) });
      mouv.push({ produit: p, delta: q, type: 'achat', ref: '', note: f ? f.nom : '' });
    });
    total = round2_(total); var paye = Math.min(total, Math.max(0, round2_(num_(o.paye === undefined ? total : o.paye)))); var jour = Dates.today();
    var n = { id: newId_('H'), num: 'A' + jour.slice(2).replace(/-/g, '') + '-' + Utilities.getUuid().slice(0, 3).toUpperCase(), date: Dates.now(), jour: jour, fournisseur_id: f ? f.id : '', fournisseur_nom: f ? f.nom : clip_(o.fournisseur_nom, 80),
      total: String(total), paye: String(paye), lignes: JSON.stringify(lignes), note: clip_(o.note, 300), agent_nom: u.nom };
    mouv.forEach(function (m) { m.ref = n.num; }); Stock.appliquer(u, mouv); Store.append('Achats', n);
    return typed(n);
  }
  function typed(a) { var o = Object.assign({}, a); o.total = num_(a.total); o.paye = num_(a.paye); o.reste = round2_(o.total - o.paye); try { o.lignes = JSON.parse(a.lignes || '[]'); } catch (e) { o.lignes = []; } return o; }
  function liste(u, o) {
    o = o || {}; var du = Dates.valid(o.du) ? o.du : Dates.addDays(Dates.today(), -90); var au = Dates.valid(o.au) ? o.au : Dates.today();
    return Store.readWhile('Achats', function (a) { return a.jour >= du; }).filter(function (a) { return a.jour <= au; }).reverse().map(typed);
  }
  function payer(u, id, montant) {
    var a = Store.readWhile('Achats', function (x) { return x.jour >= Dates.addDays(Dates.today(), -730); }).filter(function (x) { return x.id === id; })[0]; if (!a) throw httpErr_('Achat introuvable');
    var m = round2_(num_(montant)); if (!(m > 0) || m > round2_(num_(a.total) - num_(a.paye))) throw httpErr_('Montant invalide');
    a.paye = String(round2_(num_(a.paye) + m)); Store.upsert('Achats', a); return typed(a);
  }
  return { fournisseurs: fournisseurs, fournisseurSave: fournisseurSave, fournisseurDelete: fournisseurDelete, creer: creer, liste: liste, payer: payer };
})();
