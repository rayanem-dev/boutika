/**
 * Nouveautés par version. Marqueurs en début de point : « # » = réservé aux gérants et responsables, « § » = réservé à l'éditeur.
 * Public (page d'accueil, vendeurs, livreurs) : points sans marqueur ; gérant : sans « § » ; éditeur : tout (marqueurs retirés).
 */
var CHANGELOG = [
  { v: '1.2.4', date: '2026-12-05', titre: 'Essais et licences pilotés par la console JawlaDev', points: [
    '§ La console JawlaDev peut créer un espace d\'essai (invitation par e-mail : le client choisit son mot de passe), prolonger, fixer la fin, suspendre, réactiver ou convertir une licence ; chaque action est journalisée et rejouable sans effet double.'
  ] },
  { v: '1.2.3', date: '2026-12-05', titre: 'Suivi des clients par la console JawlaDev', points: [
    '§ Une route de lecture seule, signée par une clé secrète, permet à la console JawlaDev de lister les clients et leur licence.'
  ] },
  { v: '1.2.2', date: '2026-12-03', titre: 'Aide simplifiée', points: [
    'L\'aide intégrée ne présente plus que les guides des profils de la boutique (gérant, vendeur, livreur).'
  ] },
  { v: '1.2.1', date: '2026-11-25', titre: 'Correctif d\'affichage', points: [
    'L\'application s\'affiche correctement sur l\'hébergement jawladev.com (page blanche corrigée).'
  ] },
  { v: '1.2.0', date: '2026-11-24', titre: 'Démonstration en un clic et publication sur jawladev.com', points: [
    'Essayez Boutika tout de suite : bouton « Essayer la démo » (identifiant et mot de passe : demo), avec des données fictives du jour.',
    '# Boutika est publiée sur boutika.jawladev.com : la version PHP / MySQL se met à jour automatiquement.',
    '§ Remise à zéro quotidienne de la démonstration et liens du kit commercial vers la nouvelle adresse.'
  ] },
  { v: '1.1.0', date: '2026-10-28', titre: 'Version PHP / MySQL et aide intégrée', points: [
    'Aide complète dans l’application : guides pas à pas par profil, avec captures d’écran, en français, arabe et anglais.',
    'Traductions revues et complétées dans les trois langues.',
    '# Nouvelle version PHP / MySQL, identique à la version Apps Script, pour un hébergement classique.',
    '§ Déploiement automatique sur Apps Script et kit commercial (manuel, présentation, e-mails, flyer, dépliant).'
  ] },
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
