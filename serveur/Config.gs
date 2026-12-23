/**
 * Boutika — configuration. Un seul espace global (Apps Script) : toutes les briques lisent CFG.
 * L'adresse publique du site (GitHub Pages, ou vide si la page est servie par Apps Script) vient de la propriété de script APP_SHELL_URL.
 */
var CFG = {
  VERSION: '1.2.16',
  NOM: 'Boutika',
  EDITEUR: 'Boutika',
  COPYRIGHT: '© 2026 JawlaDev — Tous droits réservés',
  CODE_EDITEUR: 'ADMIN',          // code entreprise réservé à la console de l'éditeur (compte suprême)
  SESSION_SECONDS: 21600,          // 6 h (maximum du cache Apps Script)
  TZ: 'Africa/Algiers',
  get APP_SHELL_URL() { var u = String(PropertiesService.getScriptProperties().getProperty('APP_SHELL_URL') || ''); return u && u.slice(-1) !== '/' ? u + '/' : u; },
  // Onglets du classeur : colonnes dans l'ordre. « Clients » et « Prospects » n'existent que dans le classeur principal (annuaire de l'éditeur).
  TABLES: {
    Agents: ['id', 'nom', 'email', 'hash', 'salt', 'role', 'actif', 'type', 'contrat', 'tel', 'cree_le'],
    Params: ['cle', 'valeur'],
    Categories: ['id', 'nom', 'icone', 'couleur', 'ordre'],
    Produits: ['id', 'code', 'nom', 'categorie_id', 'unite', 'prix_achat', 'prix_vente', 'stock', 'seuil', 'peremption', 'marque', 'variante', 'icone', 'actif', 'note', 'cree_le'],
    Fournisseurs: ['id', 'nom', 'tel', 'adresse', 'note'],
    Clientele: ['id', 'nom', 'tel', 'adresse', 'wilaya', 'solde', 'note', 'cree_le'],
    Ventes: ['id', 'num', 'date', 'jour', 'agent_id', 'agent_nom', 'client_id', 'client_nom', 'type', 'sous_total', 'remise', 'frais', 'tva', 'total', 'paye', 'mode', 'statut', 'cout', 'adresse', 'wilaya', 'tel', 'livreur_id', 'livreur_nom', 'verse', 'note'],
    VenteLignes: ['id', 'vente_id', 'jour', 'produit_id', 'nom', 'qte', 'pu', 'total', 'cout'],
    Paiements: ['id', 'date', 'jour', 'client_id', 'client_nom', 'vente_id', 'montant', 'mode', 'agent_nom', 'note'],
    Achats: ['id', 'num', 'date', 'jour', 'fournisseur_id', 'fournisseur_nom', 'total', 'paye', 'lignes', 'note', 'agent_nom'],
    Mouvements: ['id', 'date', 'jour', 'produit_id', 'nom', 'type', 'qte', 'ref', 'agent_nom', 'note'],
    Depenses: ['id', 'date', 'jour', 'categorie', 'libelle', 'montant', 'agent_nom'],
    Zones: ['id', 'wilaya', 'tarif', 'delai'],
    Clients: ['code', 'nom', 'classeur_id', 'statut', 'fin_licence', 'contact', 'exec_url', 'cree_le', 'note', 'vitrine'],
    Prospects: ['id', 'date', 'societe', 'nom', 'email', 'tel', 'message', 'statut', 'note', 'client']
  },
  TABLES_PRINCIPAL: ['Clients', 'Prospects'],
  ROLES: ['admin', 'chef', 'agent', 'livreur'],
  UNITES: ['pce', 'kg', 'g', 'l', 'ml', 'm', 'boite', 'pack'],
  MODES: ['especes', 'carte', 'ccp', 'credit', 'cod']
};
var ONLINE_SECONDS = 180;
