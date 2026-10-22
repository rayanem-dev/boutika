/** Livraison : tarifs par wilaya, suivi des commandes (nouvelle → préparée → en livraison → livrée), paiement à la livraison et remise des fonds par les livreurs. */
var Livraison = (function () {
  var WILAYAS = ['Adrar', 'Chlef', 'Laghouat', 'Oum El Bouaghi', 'Batna', 'Béjaïa', 'Biskra', 'Béchar', 'Blida', 'Bouira', 'Tamanrasset', 'Tébessa', 'Tlemcen', 'Tiaret', 'Tizi Ouzou', 'Alger', 'Djelfa', 'Jijel', 'Sétif', 'Saïda', 'Skikda', 'Sidi Bel Abbès', 'Annaba', 'Guelma', 'Constantine', 'Médéa', 'Mostaganem', 'M\'Sila', 'Mascara', 'Ouargla', 'Oran', 'El Bayadh', 'Illizi', 'Bordj Bou Arréridj', 'Boumerdès', 'El Tarf', 'Tindouf', 'Tissemsilt', 'El Oued', 'Khenchela', 'Souk Ahras', 'Tipaza', 'Mila', 'Aïn Defla', 'Naâma', 'Aïn Témouchent', 'Ghardaïa', 'Relizane', 'Timimoun', 'Bordj Badji Mokhtar', 'Ouled Djellal', 'Béni Abbès', 'In Salah', 'In Guezzam', 'Touggourt', 'Djanet', 'El M\'Ghair', 'El Meniaa'];
  var OUVERTES = ['nouvelle', 'preparee', 'en_livraison'];
  function staff(u) { return u && (u.role === 'admin' || u.role === 'chef'); }

  function zones() { return Store.readTable('Zones').map(function (z) { return { id: z.id, wilaya: z.wilaya, tarif: num_(z.tarif), delai: z.delai }; }).sort(function (a, b) { return a.wilaya < b.wilaya ? -1 : 1; }); }
  function tarif(wilaya) {
    var z = Store.readTable('Zones').filter(function (x) { return x.wilaya.toLowerCase() === String(wilaya || '').toLowerCase(); })[0];
    return z ? num_(z.tarif) : num_(Params.get().frais_livraison);
  }
  function zoneSave(u, o) {
    o = o || {}; var w = clip_(o.wilaya, 40); if (WILAYAS.indexOf(w) < 0) throw httpErr_('Wilaya inconnue'); var t = num_(o.tarif); if (t < 0 || t > 1000000) throw httpErr_('Tarif invalide');
    var z = Store.readTable('Zones').filter(function (x) { return x.wilaya === w; })[0] || { id: newId_('Z'), wilaya: w };
    z.tarif = String(t); z.delai = clip_(o.delai, 20); Store.upsert('Zones', z); return z;
  }
  function zoneDelete(u, id) { Store.remove('Zones', id); return { supprime: id }; }
  function livreurs() { return Agents.all().filter(function (a) { return a.actif === '1' && a.role === 'livreur'; }).map(function (a) { return { id: a.id, nom: a.nom, tel: a.tel }; }); }

  function liste(u, o) {
    o = o || {}; var today = Dates.today(); var du = Dates.addDays(today, -(o.jours ? Math.min(90, Number(o.jours)) : 45));
    var rows = Store.readWhile('Ventes', function (v) { return v.jour >= du; }).filter(function (v) { return v.type === 'livraison'; });
    if (u.role === 'livreur') rows = rows.filter(function (v) { return v.livreur_id === u.id && (v.statut === 'en_livraison' || v.jour === today || v.date.slice(0, 10) === today); });
    else rows = rows.filter(function (v) { return OUVERTES.indexOf(v.statut) >= 0 || v.jour >= Dates.addDays(today, -(o.historique ? 7 : 1)); });
    if (o.statut) rows = rows.filter(function (v) { return v.statut === o.statut; });
    return rows.reverse().map(function (v) { return Ventes.typed(v, u); });
  }
  var TRANSITIONS = { nouvelle: ['preparee', 'en_livraison', 'annulee'], preparee: ['en_livraison', 'annulee', 'nouvelle'], en_livraison: ['livree', 'echec', 'preparee'], echec: ['nouvelle'], livree: [], annulee: [] };

  function statut(u, id, nouveau, o) {
    o = o || {}; var v = Ventes.trouver(id); if (!v || v.type !== 'livraison') throw httpErr_('Commande introuvable');
    if (u.role === 'livreur') { if (v.livreur_id !== u.id || ['livree', 'echec'].indexOf(nouveau) < 0) throw httpErr_('Accès refusé', 'FORBIDDEN'); }
    else if (u.role === 'agent' && nouveau === 'annulee') throw httpErr_('Seul un responsable peut annuler une commande', 'FORBIDDEN');
    if ((TRANSITIONS[v.statut] || []).indexOf(nouveau) < 0) throw httpErr_('Changement impossible : ' + v.statut + ' → ' + nouveau);
    var note = clip_(o.note, 200);
    if (nouveau === 'en_livraison') {
      var lid = o.livreur_id || v.livreur_id; var l = lid ? Agents.get(lid) : null;
      if (!l || l.role !== 'livreur' || l.actif !== '1') throw httpErr_('Choisissez un livreur');
      v.livreur_id = l.id; v.livreur_nom = l.nom;
    }
    if (nouveau === 'livree') {
      var du = round2_(num_(v.total) - num_(v.paye));
      if (du > 0) { Store.append('Paiements', { id: newId_('R'), date: Dates.now(), jour: Dates.today(), client_id: v.client_id, client_nom: v.client_nom, vente_id: v.id, montant: String(du), mode: 'cod', agent_nom: u.nom, note: 'Paiement à la livraison' }); v.paye = v.total; }
      v.verse = du > 0 ? '0' : '1';
    }
    if (nouveau === 'echec') { if (note.length < 3) throw httpErr_('Indiquez la raison de l\'échec'); Ventes.remettreEnStock(u, v, 'retour', 'Livraison échouée : ' + note); }
    if (nouveau === 'nouvelle' && v.statut === 'echec') {
      var prods = {}; Store.readTable('Produits').forEach(function (x) { prods[x.id] = x; });
      var ls = Ventes.lignesDe(v); ls.forEach(function (l) { var p = prods[l.produit_id]; if (p && num_(p.stock) < num_(l.qte) && Params.get().stock_negatif !== '1') throw httpErr_('Stock insuffisant pour reprogrammer : ' + p.nom); });
      Stock.appliquer(u, ls.filter(function (l) { return prods[l.produit_id]; }).map(function (l) { return { produit: prods[l.produit_id], delta: -num_(l.qte), type: 'vente', ref: v.num, note: 'Reprogrammée' }; }));
    }
    if (nouveau === 'annulee') { Ventes.remettreEnStock(u, v, 'retour', 'Commande annulée'); }
    v.statut = nouveau; if (note) v.note = clip_((v.note ? v.note + ' | ' : '') + u.nom + ' : ' + note, 300);
    Store.upsert('Ventes', v); return Ventes.typed(v, u);
  }
  // Remise des fonds : le gérant confirme avoir reçu l'argent encaissé par un livreur.
  function verser(u, ids) {
    var rows = Store.readWhile('Ventes', function (v) { return v.jour >= Dates.addDays(Dates.today(), -90); }); var n = 0; var total = 0; var maj = [];
    rows.forEach(function (v) { if (ids.indexOf(v.id) >= 0 && v.type === 'livraison' && v.statut === 'livree' && v.verse !== '1') { v.verse = '1'; maj.push(v); n += 1; total += num_(v.total); } });
    Store.upsertMany('Ventes', maj); return { verses: n, montant: round2_(total) };
  }
  function rapportLivreurs(u, o) {
    o = o || {}; var jour = Dates.valid(o.jour) ? o.jour : Dates.today(); var out = {};
    livreurs().forEach(function (l) { out[l.id] = { id: l.id, nom: l.nom, en_cours: 0, livrees: 0, echecs: 0, encaisse: 0, a_verser: 0, ids: [] }; });
    Store.readWhile('Ventes', function (v) { return v.jour >= Dates.addDays(jour, -30); }).forEach(function (v) {
      if (v.type !== 'livraison' || !v.livreur_id) return; var r = out[v.livreur_id] || (out[v.livreur_id] = { id: v.livreur_id, nom: v.livreur_nom, en_cours: 0, livrees: 0, echecs: 0, encaisse: 0, a_verser: 0, ids: [] });
      if (v.statut === 'en_livraison') r.en_cours += 1;
      if (v.statut === 'livree') { r.livrees += 1; if (v.mode === 'cod') { r.encaisse += num_(v.total); if (v.verse !== '1') { r.a_verser += num_(v.total); r.ids.push(v.id); } } }
      if (v.statut === 'echec') r.echecs += 1;
    });
    return Object.keys(out).map(function (k) { out[k].encaisse = round2_(out[k].encaisse); out[k].a_verser = round2_(out[k].a_verser); return out[k]; });
  }
  return { WILAYAS: WILAYAS, zones: zones, tarif: tarif, zoneSave: zoneSave, zoneDelete: zoneDelete, livreurs: livreurs, liste: liste, statut: statut, verser: verser, rapportLivreurs: rapportLivreurs };
})();
