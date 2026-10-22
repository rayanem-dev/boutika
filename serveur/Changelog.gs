/**
 * Nouveautés par version. Marqueurs en début de point : « # » = réservé aux gérants et responsables, « § » = réservé à l'éditeur.
 * Public (page d'accueil, vendeurs, livreurs) : points sans marqueur ; gérant : sans « § » ; éditeur : tout (marqueurs retirés).
 */
var CHANGELOG = [
  { v: '1.0.0', date: '2026-10-22', titre: 'Première version', points: [
    'Caisse tactile : recherche, scan de code-barres, remises, paiement espèces, carte, CCP ou crédit, ticket imprimable.',
    'Catalogue universel : kiosque, cosmétique, alimentation ou commerce général, avec modèles prêts à l’emploi.',
    'Vente au poids (kg, g, L), dates de péremption, variantes (teintes, tailles).',
    'Livraison : commandes, tarifs par wilaya, affectation d’un livreur, paiement à la livraison et remise des fonds.',
    'Clients à crédit avec versements, fournisseurs et achats, dépenses.',
    'Tableau de bord : chiffre d’affaires, bénéfice, alertes de stock et de péremption.',
    'Français, arabe (de droite à gauche) et anglais ; thème clair et sombre ; installable sur le téléphone.',
    '# Réglages : type de commerce, TVA, frais de livraison, équipe et profils (gérant, responsable, vendeur, livreur).',
    '# Import des produits depuis un fichier CSV ; inventaire et ajustements de stock.',
    '§ Console de l’éditeur : boutiques clientes, licences, essais, prospects, connexions et accès support.'
  ] }
];

function changelogView(mode) {
  var out = [];
  CHANGELOG.forEach(function (v) {
    var pts = v.points.filter(function (p) {
      if (/^§ /.test(p)) return mode === 'proprio';
      if (/^# /.test(p)) return mode === 'proprio' || mode === 'staff';
      return true;
    }).map(function (p) { return p.replace(/^[§#] /, ''); });
    if (pts.length) out.push({ v: v.v, date: v.date, titre: v.titre, points: pts });
  });
  return out;
}
