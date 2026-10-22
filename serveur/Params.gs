/** Réglages de la boutique (onglet « Params » : clé / valeur). Les valeurs absentes prennent la valeur par défaut. */
var Params = (function () {
  var DEFAUTS = {
    prestataire_nom: '',            // nom de la boutique
    type_commerce: '',              // kiosque | cosmetique | alimentation | general (vide = pas encore choisi)
    devise: 'DA',
    adresse: '', tel: '', email: '', nif: '',
    tva: '0',                       // % de TVA incluse dans les prix (0 = pas de TVA)
    ticket_pied: 'Merci de votre visite !',
    livraison_active: '1',
    frais_livraison: '400',         // tarif par défaut (DA) quand la wilaya n'a pas de tarif propre
    livraison_gratuite_des: '0',    // 0 = jamais gratuite
    seuil_defaut: '5',              // alerte de stock bas par défaut
    alerte_peremption: '30',        // jours avant péremption
    stock_negatif: '0',             // 1 = vendre même sans stock
    peremption_active: '0', poids_actif: '0', variantes_actives: '0',
    emoji: '🛍️'
  };
  function get() {
    var p = Object.assign({}, DEFAUTS);
    Store.readTable('Params').forEach(function (r) { if (r.cle in DEFAUTS) p[r.cle] = r.valeur; });
    return p;
  }
  function set(patch) {
    patch = patch || {}; var rows = Store.readTable('Params'); var upd = [];
    Object.keys(patch).forEach(function (k) {
      if (!(k in DEFAUTS)) return;
      var v = clip_(patch[k], 200); var r = rows.filter(function (x) { return x.cle === k; })[0];
      if (r) { r.valeur = v; upd.push(r); } else upd.push({ cle: k, valeur: v });
    });
    Store.upsertMany('Params', upd);
    return get();
  }
  // Valeurs contrôlées (réglages envoyés par la page).
  function save(user, o) {
    o = o || {}; var out = {};
    ['prestataire_nom', 'adresse', 'tel', 'email', 'nif', 'ticket_pied', 'emoji', 'devise'].forEach(function (k) { if (o[k] !== undefined) out[k] = clip_(o[k], 120); });
    ['tva', 'frais_livraison', 'livraison_gratuite_des', 'seuil_defaut', 'alerte_peremption'].forEach(function (k) {
      if (o[k] === undefined) return; var n = num_(o[k]); if (n < 0 || n > 1000000) throw httpErr_('Valeur invalide : ' + k); out[k] = String(n);
    });
    if (out.tva !== undefined && num_(out.tva) > 100) throw httpErr_('TVA : 0 à 100 %');
    ['livraison_active', 'stock_negatif', 'peremption_active', 'poids_actif', 'variantes_actives'].forEach(function (k) { if (o[k] !== undefined) out[k] = bool_(o[k]) ? '1' : '0'; });
    if (o.type_commerce !== undefined) { if (['', 'kiosque', 'cosmetique', 'alimentation', 'general'].indexOf(o.type_commerce) < 0) throw httpErr_('Type de commerce invalide'); out.type_commerce = o.type_commerce; }
    if (out.prestataire_nom !== undefined && out.prestataire_nom.length < 2) throw httpErr_('Nom de la boutique obligatoire');
    return set(out);
  }
  return { get: get, set: set, save: save, DEFAUTS: DEFAUTS };
})();
