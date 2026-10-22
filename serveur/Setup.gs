/** Installation, structure des onglets et modèles de commerce (kiosque, cosmétique, alimentation, général). */
var Setup = (function () {
  // Chaque modèle : catégories [nom, icône, couleur], options activées, et quelques produits d'exemple [catégorie, nom, achat, vente, unité, stock, marque, variante, péremption (jours)].
  var MODELES = {
    kiosque: { nom: 'Kiosque', emoji: '🏪', options: { peremption_active: '0', poids_actif: '0', variantes_actives: '0' },
      categories: [['Boissons', '🥤', '#0EA5E9'], ['Snacks & confiserie', '🍫', '#F59E0B'], ['Tabac', '🚬', '#78716C'], ['Presse & papeterie', '📰', '#6366F1'], ['Recharges & cartes', '📱', '#10B981'], ['Divers', '🧴', '#EC4899']],
      exemples: [['Boissons', 'Eau minérale 1,5 L', 25, 40, 'pce', 60], ['Boissons', 'Soda 33 cl', 45, 70, 'pce', 48], ['Boissons', 'Jus d’orange 1 L', 110, 150, 'pce', 24], ['Snacks & confiserie', 'Chips nature', 35, 50, 'pce', 40],
        ['Snacks & confiserie', 'Barre chocolatée', 60, 90, 'pce', 36], ['Snacks & confiserie', 'Biscuits fourrés', 40, 60, 'pce', 50], ['Presse & papeterie', 'Cahier 96 pages', 70, 110, 'pce', 30], ['Presse & papeterie', 'Stylo bille', 10, 20, 'pce', 100],
        ['Recharges & cartes', 'Recharge mobile 500 DA', 480, 500, 'pce', 200], ['Divers', 'Mouchoirs de poche', 15, 30, 'pce', 40]] },
    cosmetique: { nom: 'Cosmétique', emoji: '💄', options: { peremption_active: '1', poids_actif: '0', variantes_actives: '1' },
      categories: [['Soins du visage', '🧴', '#EC4899'], ['Maquillage', '💄', '#F43F5E'], ['Parfums', '🌸', '#A855F7'], ['Cheveux', '💇', '#F59E0B'], ['Corps & bain', '🛁', '#06B6D4'], ['Ongles', '💅', '#E11D48'], ['Accessoires', '🪞', '#64748B']],
      exemples: [['Soins du visage', 'Crème hydratante 50 ml', 900, 1500, 'pce', 12, 'Nivéa', '', 540], ['Soins du visage', 'Sérum vitamine C', 1400, 2300, 'pce', 8, 'Garnier', '', 480], ['Maquillage', 'Rouge à lèvres', 450, 850, 'pce', 20, 'Maybelline', 'Rouge', 720],
        ['Maquillage', 'Rouge à lèvres', 450, 850, 'pce', 14, 'Maybelline', 'Nude', 720], ['Maquillage', 'Mascara volume', 700, 1200, 'pce', 15, 'L’Oréal', 'Noir', 420], ['Parfums', 'Eau de parfum 100 ml', 3200, 5200, 'pce', 6, '', '', 1000],
        ['Cheveux', 'Shampoing 400 ml', 450, 750, 'pce', 25, 'Dove', '', 700], ['Corps & bain', 'Gel douche 250 ml', 280, 480, 'pce', 30, 'Dove', '', 800], ['Ongles', 'Vernis à ongles', 250, 450, 'pce', 24, '', 'Rose', 600], ['Accessoires', 'Pinceau maquillage', 200, 400, 'pce', 18]] },
    alimentation: { nom: 'Alimentation', emoji: '🛒', options: { peremption_active: '1', poids_actif: '1', variantes_actives: '0' },
      categories: [['Épicerie', '🥫', '#F59E0B'], ['Produits laitiers', '🥛', '#38BDF8'], ['Boulangerie', '🥖', '#D97706'], ['Fruits & légumes', '🍎', '#22C55E'], ['Boucherie', '🥩', '#DC2626'], ['Boissons', '🥤', '#0EA5E9'], ['Surgelés', '❄️', '#60A5FA'], ['Hygiène & entretien', '🧽', '#8B5CF6']],
      exemples: [['Épicerie', 'Sucre', 95, 130, 'kg', 80, '', '', 600], ['Épicerie', 'Farine', 60, 85, 'kg', 120, '', '', 300], ['Épicerie', 'Huile de table 1 L', 190, 250, 'pce', 40, '', '', 400], ['Épicerie', 'Pâtes 500 g', 60, 90, 'pce', 70, '', '', 700],
        ['Produits laitiers', 'Lait UHT 1 L', 85, 110, 'pce', 60, '', '', 120], ['Produits laitiers', 'Yaourt nature', 22, 35, 'pce', 80, '', '', 20], ['Boulangerie', 'Baguette', 8, 15, 'pce', 100, '', '', 2], ['Fruits & légumes', 'Tomates', 60, 100, 'kg', 25, '', '', 6],
        ['Fruits & légumes', 'Pommes de terre', 40, 70, 'kg', 90, '', '', 30], ['Boucherie', 'Poulet entier', 380, 480, 'kg', 30, '', '', 4], ['Boissons', 'Eau minérale 1,5 L', 25, 40, 'pce', 120, '', '', 500], ['Hygiène & entretien', 'Lessive 3 kg', 480, 650, 'pce', 15, '', '', 900]] },
    general: { nom: 'Commerce général', emoji: '🛍️', options: { peremption_active: '0', poids_actif: '0', variantes_actives: '0' },
      categories: [['Alimentation', '🥫', '#F59E0B'], ['Boissons', '🥤', '#0EA5E9'], ['Hygiène & beauté', '🧴', '#EC4899'], ['Maison', '🏠', '#10B981'], ['Divers', '📦', '#64748B']],
      exemples: [['Alimentation', 'Biscuits', 40, 60, 'pce', 50], ['Boissons', 'Eau minérale 1,5 L', 25, 40, 'pce', 60], ['Hygiène & beauté', 'Savon', 50, 80, 'pce', 40], ['Maison', 'Éponges (lot de 3)', 60, 100, 'pce', 25]] }
  };

  function tablesDe(principal) { return Object.keys(CFG.TABLES).filter(function (n) { return principal || CFG.TABLES_PRINCIPAL.indexOf(n) < 0; }); }
  // Crée les onglets manquants de l'espace courant (le classeur principal a en plus Clients et Prospects).
  function repairStructure() { tablesDe(!Store.tenantId()).forEach(function (n) { Store.sheet(n); }); }
  function readme() {
    var book = Store.ss(); if (book.getSheetByName('Lisez-moi')) return;
    var sh = book.insertSheet('Lisez-moi');
    sh.getRange(1, 1, 3, 1).setValues([['Boutika — ce classeur est la base de données de la boutique.'], ['Ne modifiez pas les onglets à la main : utilisez l\'application (risque de perte de données).'], ['Les montants sont en texte ; ne changez pas le format des cellules.']]);
  }
  // Premier lancement : crée le compte de l'éditeur (gérant du classeur principal).
  function install(email, password, nom) {
    Store.setTenant('', ''); Store.reset(); repairStructure();
    if (Agents.all().length) throw httpErr_('L\'application est déjà installée');
    var a = Agents.ensureAdmin(email, password, nom || 'Éditeur');
    readme();
    if (!Params.get().prestataire_nom) Params.set({ prestataire_nom: CFG.NOM });
    return a;
  }
  function installed() { return Store.withMaster(function () { return Agents.all().length > 0; }); }

  function modeles() { return Object.keys(MODELES).map(function (k) { return { code: k, nom: MODELES[k].nom, emoji: MODELES[k].emoji, categories: MODELES[k].categories.map(function (c) { return c[0]; }) }; }); }
  // Applique un modèle à la boutique courante : options, catégories, et produits d'exemple si demandé (seulement si le catalogue est vide).
  function appliquerModele(user, type, exemples) {
    var m = MODELES[type]; if (!m) throw httpErr_('Type de commerce invalide');
    Params.set(Object.assign({ type_commerce: type, emoji: m.emoji }, m.options));
    var cats = Store.readTable('Categories'); var neuf = [];
    m.categories.forEach(function (c, i) {
      if (cats.some(function (x) { return x.nom.toLowerCase() === c[0].toLowerCase(); })) return;
      neuf.push({ id: newId_('C'), nom: c[0], icone: c[1], couleur: c[2], ordre: String(cats.length + neuf.length + 1) });
    });
    Store.append('Categories', neuf);
    var n = 0;
    if (exemples && !Store.readTable('Produits').length) n = Catalogue.exemples(user, m, Store.readTable('Categories'));
    return { type: type, categories: neuf.length, produits: n };
  }
  return { install: install, installed: installed, repairStructure: repairStructure, readme: readme, modeles: modeles, appliquerModele: appliquerModele, MODELES: MODELES };
})();
