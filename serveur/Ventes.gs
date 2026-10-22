/** Ventes : caisse (comptoir) et commandes à livrer. Chaque vente décrémente le stock, alimente le journal et, à crédit, le solde du client. */
var Ventes = (function () {
  var ENTIERES = ['pce', 'boite', 'pack'];
  function staff(u) { return u && (u.role === 'admin' || u.role === 'chef'); }
  function typed(v, u) {
    var o = Object.assign({}, v); ['sous_total', 'remise', 'frais', 'tva', 'total', 'paye', 'cout'].forEach(function (k) { o[k] = num_(v[k]); });
    o.verse = v.verse === '1'; o.reste = round2_(o.total - o.paye); if (v.statut === 'annulee') o.reste = 0; if (!staff(u)) delete o.cout; return o;
  }
  function jourDeId(id) { var m = /^V(\d{4})(\d{2})(\d{2})-/.exec(String(id || '')); return m ? m[1] + '-' + m[2] + '-' + m[3] : ''; }
  function numero(jour) {
    var prefixe = 'T' + jour.slice(2).replace(/-/g, '') + '-'; var max = 0;
    Store.tail('Ventes', 80).forEach(function (v) { if (v.jour === jour && v.num.indexOf(prefixe) === 0) max = Math.max(max, Number(v.num.slice(prefixe.length)) || 0); });
    return prefixe + ('00' + (max + 1)).slice(-3);
  }
  function trouver(id) {
    var j = jourDeId(id); if (!j) return null;
    return Store.readWhile('Ventes', function (v) { return v.jour >= j; }).filter(function (v) { return v.id === id; })[0] || null;
  }
  function lignesDe(v) { return Store.readWhile('VenteLignes', function (l) { return l.jour >= v.jour; }).filter(function (l) { return l.vente_id === v.id; }); }
  function lignesTyped(ls, u) { return ls.map(function (l) { var o = Object.assign({}, l); ['qte', 'pu', 'total', 'cout'].forEach(function (k) { o[k] = num_(l[k]); }); if (!staff(u)) delete o.cout; return o; }); }

  // Client de la boutique : celui choisi, sinon retrouvé par téléphone, sinon créé (livraison).
  function clientPour(o, creer) {
    var liste = Store.readTable('Clientele'); var c = null;
    if (o.client_id) { c = liste.filter(function (x) { return x.id === o.client_id; })[0]; if (!c) throw httpErr_('Client introuvable'); return c; }
    var tel = clip_(o.tel, 30);
    if (tel) c = liste.filter(function (x) { return x.tel && x.tel.replace(/\s/g, '') === tel.replace(/\s/g, ''); })[0];
    if (!c && creer) {
      var nom = clip_(o.nom, 80); if (nom.length < 2) throw httpErr_('Nom du client obligatoire');
      c = { id: newId_('K'), nom: nom, tel: tel, adresse: clip_(o.adresse, 200), wilaya: clip_(o.wilaya, 40), solde: '0', note: '', cree_le: Dates.today() }; Store.append('Clientele', c);
    }
    return c;
  }

  function creer(u, o) {
    o = o || {}; var p = Params.get(); var jour = Dates.today();
    var type = o.type === 'livraison' ? 'livraison' : 'comptoir';
    if (type === 'livraison' && p.livraison_active !== '1') throw httpErr_('La livraison est désactivée dans les réglages');
    var items = o.lignes; if (!Array.isArray(items) || !items.length) throw httpErr_('Le panier est vide'); if (items.length > 150) throw httpErr_('Panier trop long');
    var prods = {}; Store.readTable('Produits').forEach(function (x) { prods[x.id] = x; });
    var lignes = []; var dem = {}; var sous = 0; var cout = 0;
    items.forEach(function (l) {
      var pr = prods[l.produit_id]; if (!pr || pr.actif !== '1') throw httpErr_('Produit introuvable ou archivé');
      var q = Stock.round3(num_(l.qte)); if (!(q > 0)) throw httpErr_('Quantité invalide : ' + pr.nom);
      if (ENTIERES.indexOf(pr.unite) >= 0 && q % 1 !== 0) throw httpErr_('Quantité entière requise : ' + pr.nom);
      var pu = staff(u) && l.pu !== undefined && l.pu !== '' ? num_(l.pu) : num_(pr.prix_vente); if (pu < 0) throw httpErr_('Prix invalide');
      var tot = round2_(q * pu); var c = round2_(q * num_(pr.prix_achat));
      lignes.push({ id: newId_('L'), produit: pr, nom: pr.nom + (pr.variante ? ' — ' + pr.variante : ''), qte: q, pu: pu, total: tot, cout: c });
      dem[pr.id] = (dem[pr.id] || 0) + q; sous += tot; cout += c;
    });
    if (p.stock_negatif !== '1') Object.keys(dem).forEach(function (id) { if (num_(prods[id].stock) < dem[id]) throw httpErr_('Stock insuffisant : ' + prods[id].nom + ' (disponible : ' + num_(prods[id].stock) + ' ' + prods[id].unite + ')'); });
    sous = round2_(sous); var remise = Math.min(sous, Math.max(0, round2_(num_(o.remise))));
    var frais = 0; var wilaya = clip_(o.wilaya, 40); var adresse = clip_(o.adresse, 200);
    var client = null; var mode = CFG.MODES.indexOf(o.mode) >= 0 ? o.mode : 'especes';
    if (type === 'livraison') {
      if (!wilaya) throw httpErr_('Wilaya de livraison obligatoire'); if (adresse.length < 3) throw httpErr_('Adresse de livraison obligatoire'); if (clip_(o.tel, 30).length < 6) throw httpErr_('Téléphone du client obligatoire');
      client = clientPour(o, true);
      frais = staff(u) && o.frais !== undefined && o.frais !== '' ? Math.max(0, round2_(num_(o.frais))) : Livraison.tarif(wilaya);
      var gratuit = num_(p.livraison_gratuite_des); if (gratuit > 0 && sous - remise >= gratuit && !(staff(u) && o.frais !== undefined && o.frais !== '')) frais = 0;
    } else if (o.client_id || (o.nom && o.tel)) client = clientPour(o, false);
    var total = round2_(sous - remise + frais); var paye; var statut;
    var t = num_(p.tva); var tva = t > 0 ? round2_((sous - remise) * t / (100 + t)) : 0;
    if (type === 'livraison') {
      if (bool_(o.deja_paye) && mode !== 'cod' && mode !== 'credit') { paye = total; } else { mode = 'cod'; paye = 0; }
      statut = 'nouvelle';
    } else {
      if (mode === 'cod') mode = 'especes';
      if (mode === 'credit') {
        if (!client) throw httpErr_('Choisissez un client pour une vente à crédit');
        paye = Math.min(total, Math.max(0, round2_(num_(o.acompte)))); statut = paye >= total ? 'payee' : 'credit';
      } else { paye = total; statut = 'payee'; }
    }
    var num = numero(jour); var id = 'V' + jour.replace(/-/g, '') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 6);
    var v = { id: id, num: num, date: Dates.now(), jour: jour, agent_id: u.id, agent_nom: u.nom, client_id: client ? client.id : '', client_nom: client ? client.nom : clip_(o.nom, 80), type: type,
      sous_total: String(sous), remise: String(remise), frais: String(frais), tva: String(tva), total: String(total), paye: String(paye), mode: mode, statut: statut, cout: String(round2_(cout)),
      adresse: type === 'livraison' ? adresse : '', wilaya: type === 'livraison' ? wilaya : '', tel: type === 'livraison' ? clip_(o.tel, 30) : (client ? client.tel : ''), livreur_id: '', livreur_nom: '', verse: '0', note: clip_(o.note, 300) };
    Stock.appliquer(u, lignes.map(function (l) { return { produit: prods[l.produit.id], delta: -l.qte, type: 'vente', ref: num }; }));
    Store.append('Ventes', v);
    Store.append('VenteLignes', lignes.map(function (l) { return { id: l.id, vente_id: id, jour: jour, produit_id: l.produit.id, nom: l.nom, qte: String(l.qte), pu: String(l.pu), total: String(l.total), cout: String(l.cout) }; }));
    if (client && mode === 'credit' && total - paye > 0) { client.solde = String(round2_(num_(client.solde) + total - paye)); Store.upsert('Clientele', client); }
    if (client && mode === 'credit' && paye > 0) Store.append('Paiements', { id: newId_('R'), date: Dates.now(), jour: jour, client_id: client.id, client_nom: client.nom, vente_id: id, montant: String(paye), mode: 'especes', agent_nom: u.nom, note: 'Acompte' });
    var recu = num_(o.recu);
    return { vente: typed(v, u), lignes: lignesTyped(lignes.map(function (l) { return { id: l.id, vente_id: id, jour: jour, produit_id: l.produit.id, nom: l.nom, qte: l.qte, pu: l.pu, total: l.total, cout: l.cout }; }), u), rendu: mode === 'especes' && recu > total ? round2_(recu - total) : 0 };
  }

  function liste(u, o) {
    o = o || {}; var today = Dates.today(); var du = Dates.valid(o.du) ? o.du : today; var au = Dates.valid(o.au) ? o.au : today;
    var rows = Store.readWhile('Ventes', function (v) { return v.jour >= du; }).filter(function (v) { return v.jour <= au; });
    if (!staff(u)) rows = rows.filter(function (v) { return v.agent_id === u.id; });
    if (o.statut) rows = rows.filter(function (v) { return v.statut === o.statut; });
    if (o.type) rows = rows.filter(function (v) { return v.type === o.type; });
    if (o.client_id) rows = rows.filter(function (v) { return v.client_id === o.client_id; });
    if (o.q) { var q = String(o.q).toLowerCase(); rows = rows.filter(function (v) { return (v.num + ' ' + v.client_nom + ' ' + v.tel).toLowerCase().indexOf(q) >= 0; }); }
    return rows.reverse().slice(0, 400).map(function (v) { return typed(v, u); });
  }
  function get(u, id) {
    var v = trouver(id); if (!v) throw httpErr_('Vente introuvable');
    if (!staff(u) && v.agent_id !== u.id && v.livreur_id !== u.id) throw httpErr_('Accès refusé', 'FORBIDDEN');
    return { vente: typed(v, u), lignes: lignesTyped(lignesDe(v), u) };
  }
  // Remet en stock les lignes d'une vente (annulation, retour, livraison échouée).
  function remettreEnStock(u, v, type, note) {
    var prods = {}; Store.readTable('Produits').forEach(function (x) { prods[x.id] = x; });
    var items = lignesDe(v).filter(function (l) { return prods[l.produit_id]; }).map(function (l) { return { produit: prods[l.produit_id], delta: num_(l.qte), type: type, ref: v.num, note: note }; });
    Stock.appliquer(u, items);
  }
  function annuler(u, id, motif) {
    var v = trouver(id); if (!v) throw httpErr_('Vente introuvable'); if (v.statut === 'annulee') throw httpErr_('Cette vente est déjà annulée');
    motif = clip_(motif, 200); if (motif.length < 3) throw httpErr_('Indiquez le motif de l\'annulation');
    if (v.statut === 'echec') { /* déjà remise en stock */ } else remettreEnStock(u, v, 'retour', 'Annulation : ' + motif);
    var reste = num_(v.total) - num_(v.paye);
    if (v.client_id && v.mode === 'credit' && reste > 0) { var c = Store.readTable('Clientele').filter(function (x) { return x.id === v.client_id; })[0]; if (c) { c.solde = String(round2_(num_(c.solde) - reste)); Store.upsert('Clientele', c); } }
    v.statut = 'annulee'; v.note = clip_((v.note ? v.note + ' | ' : '') + 'Annulée par ' + u.nom + ' : ' + motif, 300); Store.upsert('Ventes', v);
    return typed(v, u);
  }
  return { creer: creer, liste: liste, get: get, annuler: annuler, trouver: trouver, lignesDe: lignesDe, typed: typed, remettreEnStock: remettreEnStock, clientPour: clientPour };
})();
