/** Clients de la boutique : fiches, crédit (solde dû) et versements. Solde positif = le client doit de l'argent. */
var Clientele = (function () {
  function typed(c) { var o = Object.assign({}, c); o.solde = num_(c.solde); return o; }
  function liste(u, o) {
    o = o || {}; var rows = Store.readTable('Clientele');
    if (o.q) { var q = String(o.q).toLowerCase(); rows = rows.filter(function (c) { return (c.nom + ' ' + c.tel).toLowerCase().indexOf(q) >= 0; }); }
    if (o.avec_dette) rows = rows.filter(function (c) { return num_(c.solde) > 0; });
    rows.sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }); });
    return rows.slice(0, 600).map(typed);
  }
  function save(u, o) {
    o = o || {}; var nom = clip_(o.nom, 80); if (nom.length < 2) throw httpErr_('Nom du client obligatoire');
    var rows = Store.readTable('Clientele'); var c = o.id ? rows.filter(function (x) { return x.id === o.id; })[0] : null; if (o.id && !c) throw httpErr_('Client introuvable');
    var tel = clip_(o.tel, 30);
    if (tel && rows.some(function (x) { return x.tel && x.tel.replace(/\s/g, '') === tel.replace(/\s/g, '') && (!c || x.id !== c.id); })) throw httpErr_('Un client avec ce téléphone existe déjà');
    var n = c || { id: newId_('K'), solde: '0', cree_le: Dates.today() };
    n.nom = nom; n.tel = tel; n.adresse = clip_(o.adresse, 200); n.wilaya = clip_(o.wilaya, 40); n.note = clip_(o.note, 300);
    Store.upsert('Clientele', n); return typed(n);
  }
  function supprimer(u, id) {
    var c = Store.readTable('Clientele').filter(function (x) { return x.id === id; })[0]; if (!c) throw httpErr_('Client introuvable');
    if (num_(c.solde) > 0) throw httpErr_('Ce client a une dette de ' + num_(c.solde) + ' : encaissez-la avant de le supprimer');
    Store.remove('Clientele', id); return { supprime: id };
  }
  function fiche(u, id) {
    var c = Store.readTable('Clientele').filter(function (x) { return x.id === id; })[0]; if (!c) throw httpErr_('Client introuvable');
    var du = Dates.addDays(Dates.today(), -365);
    var ventes = Store.readWhile('Ventes', function (v) { return v.jour >= du; }).filter(function (v) { return v.client_id === id; }).reverse().slice(0, 100).map(function (v) { return Ventes.typed(v, u); });
    var paiements = Store.readWhile('Paiements', function (p) { return p.jour >= du; }).filter(function (p) { return p.client_id === id; }).reverse().map(function (p) { p.montant = num_(p.montant); return p; });
    return { client: typed(c), ventes: ventes, paiements: paiements, total_achats: round2_(ventes.filter(function (v) { return v.statut !== 'annulee'; }).reduce(function (s, v) { return s + v.total; }, 0)) };
  }
  // Encaissement d'une dette : le solde baisse et les ventes à crédit les plus anciennes sont soldées d'abord.
  function versement(u, o) {
    o = o || {}; var m = round2_(num_(o.montant)); if (!(m > 0)) throw httpErr_('Montant invalide');
    var c = Store.readTable('Clientele').filter(function (x) { return x.id === o.client_id; })[0]; if (!c) throw httpErr_('Client introuvable');
    if (m > num_(c.solde)) throw httpErr_('Le versement dépasse la dette (' + num_(c.solde) + ')');
    var mode = ['especes', 'carte', 'ccp'].indexOf(o.mode) >= 0 ? o.mode : 'especes'; var reste = m; var maj = [];
    Store.readWhile('Ventes', function (v) { return v.jour >= Dates.addDays(Dates.today(), -365); }).filter(function (v) { return v.client_id === c.id && v.statut === 'credit'; }).forEach(function (v) {
      if (reste <= 0) return; var du = round2_(num_(v.total) - num_(v.paye)); var pris = Math.min(du, reste);
      v.paye = String(round2_(num_(v.paye) + pris)); if (num_(v.paye) >= num_(v.total)) v.statut = 'payee'; reste = round2_(reste - pris); maj.push(v);
    });
    Store.upsertMany('Ventes', maj);
    c.solde = String(round2_(num_(c.solde) - m)); Store.upsert('Clientele', c);
    Store.append('Paiements', { id: newId_('R'), date: Dates.now(), jour: Dates.today(), client_id: c.id, client_nom: c.nom, vente_id: '', montant: String(m), mode: mode, agent_nom: u.nom, note: clip_(o.note, 200) || 'Versement' });
    return typed(c);
  }
  return { liste: liste, save: save, supprimer: supprimer, fiche: fiche, versement: versement };
})();
