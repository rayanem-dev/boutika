const test = require('node:test');
const assert = require('node:assert');
const { creer } = require('./aide');
const dans = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('sv-SE', { timeZone: 'Africa/Algiers' });
const app = creer(); const { call, ok, fail } = app; const T = {};
const prod = (nom) => ok(call(T.g, 'catalogue')).produits.find((p) => p.nom === nom);
const stock = (nom) => prod(nom).stock;

test('installation et modèle alimentation (poids, péremption)', () => {
  app.install('g@b.dz', 'gerantpw12', 'Gérant'); app.setParams({ prestataire_nom: 'ÉPICERIE TEST' });
  T.g = ok(call(null, 'login', 'g@b.dz', 'gerantpw12', '')).token;
  fail(call(T.g, 'modeleAppliquer', 'inconnu'), /invalide/);
  const r = ok(call(T.g, 'modeleAppliquer', 'alimentation', true)); assert.ok(r.categories >= 8 && r.produits >= 10);
  const me = ok(call(T.g, 'me')); assert.strictEqual(me.params.type_commerce, 'alimentation'); assert.strictEqual(me.params.peremption_active, '1'); assert.strictEqual(me.params.poids_actif, '1');
  assert.strictEqual(ok(call(T.g, 'modeleAppliquer', 'alimentation', true)).produits, 0, 'les exemples ne sont pas recréés');
});

test('équipe : profils et droits', () => {
  ok(call(T.g, 'agentCreate', { nom: 'Sofia Vendeuse', email: 'sofia@b.dz', password: 'sofiapw123', role: 'agent' }));
  ok(call(T.g, 'agentCreate', { nom: 'Yacine Livreur', email: 'yacine@b.dz', password: 'yacinepw12', role: 'livreur', tel: '0555' }));
  ok(call(T.g, 'agentCreate', { nom: 'Nadia Responsable', email: 'nadia@b.dz', password: 'nadiapw123', role: 'chef' }));
  fail(call(T.g, 'agentCreate', { nom: 'Doublon', email: 'SOFIA@b.dz', password: 'xxxxxxxx1' }), /déjà utilisé/);
  fail(call(T.g, 'agentCreate', { nom: 'Court', email: 'c@b.dz', password: 'court' }), /8 caractères/);
  T.v = ok(call(null, 'login', 'sofia@b.dz', 'sofiapw123', '')).token; T.l = ok(call(null, 'login', 'yacine@b.dz', 'yacinepw12', '')).token; T.c = ok(call(null, 'login', 'nadia@b.dz', 'nadiapw123', '')).token;
  fail(call(T.v, 'agentsManage'), /refusé/); fail(call(T.v, 'paramsSave', {}), /refusé/); fail(call(T.v, 'rapport', {}), /refusé/); fail(call(T.l, 'catalogue'), /refusé/); fail(call(T.l, 'venteCreer', {}), /refusé/);
  assert.ok(!('prix_achat' in ok(call(T.v, 'catalogue')).produits[0]), 'le vendeur ne voit pas les prix d\'achat');
  assert.ok('prix_achat' in ok(call(T.c, 'catalogue')).produits[0]);
  const liste = ok(call(T.g, 'agentsManage')); fail(call(T.g, 'agentUpdate', liste.find((a) => a.role === 'admin').id, { actif: false }), /au moins un gérant|propre compte/);
  ok(call(T.v, 'monMotDePasse', { actuel: 'sofiapw123', nouveau: 'nouveaupw99' })); fail(call(T.v, 'monMotDePasse', { actuel: 'faux', nouveau: 'nouveaupw99' }), /incorrect/);
  ok(call(null, 'login', 'sofia@b.dz', 'nouveaupw99', ''));
});

test('catalogue : validations, code-barres unique, archivage, import CSV', () => {
  const cat = ok(call(T.g, 'catalogue')).categories[0].id;
  fail(call(T.g, 'produitSave', { nom: 'X', prix_vente: 10 }), /Nom/); fail(call(T.g, 'produitSave', { nom: 'Café', prix_vente: -1 }), /Prix/);
  fail(call(T.g, 'produitSave', { nom: 'Café', prix_vente: 10, unite: 'tonne' }), /Unité/); fail(call(T.g, 'produitSave', { nom: 'Café', prix_vente: 10, peremption: '12/05/2027' }), /péremption/);
  const p = ok(call(T.g, 'produitSave', { nom: 'Café moulu 250 g', code: '6130001', categorie_id: cat, prix_achat: 200, prix_vente: 320, stock: 10, unite: 'pce', seuil: 3 }));
  assert.strictEqual(p.stock, 10); assert.strictEqual(ok(call(T.g, 'mouvements', { produit_id: p.id })).length, 1);
  fail(call(T.g, 'produitSave', { nom: 'Autre', code: '6130001', prix_vente: 5 }), /code-barres/);
  assert.strictEqual(ok(call(T.v, 'produitParCode', '6130001')).nom, 'Café moulu 250 g'); assert.strictEqual(ok(call(T.v, 'produitParCode', 'inconnu')), null);
  const e = ok(call(T.g, 'produitSave', { id: p.id, nom: 'Café moulu 250 g', code: '6130001', prix_vente: 340, stock: 999 })); assert.strictEqual(e.prix_vente, 340); assert.strictEqual(e.stock, 10, 'le stock ne se modifie que par un mouvement');
  ok(call(T.g, 'produitArchiver', p.id)); assert.ok(!ok(call(T.g, 'catalogue')).produits.some((x) => x.id === p.id)); ok(call(T.g, 'produitArchiver', p.id, false));
  const imp = ok(call(T.g, 'produitsImport', [{ code: '6130001', nom: 'Café moulu 250 g', prix_vente: 350 }, { code: '6139999', nom: 'Thé vert', categorie: 'Infusions', prix_achat: 80, prix_vente: 130, stock: 24, unite: 'pce', peremption: '2027-05-01' }, { nom: '', prix_vente: 1 }]));
  assert.deepStrictEqual([imp.crees, imp.modifies, imp.categories, imp.erreurs.length], [1, 1, 1, 1]);
  assert.strictEqual(prod('Thé vert').stock, 24); assert.strictEqual(prod('Café moulu 250 g').prix_vente, 350);
  fail(call(T.g, 'categorieDelete', cat), /utilisée/);
});

test('caisse : espèces, vente au poids, stock, remise, ticket', () => {
  const sucre = prod('Sucre'); const s0 = sucre.stock; const huile = prod('Huile de table 1 L');
  fail(call(T.v, 'venteCreer', { lignes: [] }), /vide/); fail(call(T.v, 'venteCreer', { lignes: [{ produit_id: 'zzz', qte: 1 }] }), /introuvable/);
  fail(call(T.v, 'venteCreer', { lignes: [{ produit_id: huile.id, qte: 1.5 }] }), /entière/); fail(call(T.v, 'venteCreer', { lignes: [{ produit_id: huile.id, qte: 0 }] }), /Quantité/);
  fail(call(T.v, 'venteCreer', { lignes: [{ produit_id: sucre.id, qte: s0 + 1 }] }), /Stock insuffisant/);
  const r = ok(call(T.v, 'venteCreer', { lignes: [{ produit_id: sucre.id, qte: 2.5 }, { produit_id: huile.id, qte: 2, pu: 1 }], remise: 20, mode: 'especes', recu: 1000 }));
  assert.strictEqual(r.vente.sous_total, 2.5 * 130 + 2 * 250, 'le vendeur ne peut pas changer les prix'); assert.strictEqual(r.vente.total, 325 + 500 - 20); assert.strictEqual(r.rendu, 1000 - 805);
  assert.match(r.vente.num, /^T\d{6}-001$/); assert.ok(!('cout' in r.vente), 'le coût est caché au vendeur');
  assert.strictEqual(stock('Sucre'), s0 - 2.5);
  const r2 = ok(call(T.v, 'venteCreer', { lignes: [{ produit_id: sucre.id, qte: 1 }] })); assert.match(r2.vente.num, /-002$/);
  const t = ok(call(T.v, 'vente', r.vente.id)); assert.strictEqual(t.lignes.length, 2); assert.strictEqual(t.vente.agent_nom, 'Sofia Vendeuse');
  const prix = ok(call(T.c, 'venteCreer', { lignes: [{ produit_id: huile.id, qte: 1, pu: 200 }] })); assert.strictEqual(prix.vente.total, 200, 'un responsable peut modifier un prix');
  assert.strictEqual(ok(call(T.v, 'ventes', {})).length, 2, 'le vendeur ne voit que ses ventes'); assert.ok(ok(call(T.g, 'ventes', {})).length >= 3);
  T.vente = r.vente;
});

test('annulation : remise en stock', () => {
  fail(call(T.v, 'venteAnnuler', T.vente.id, 'erreur'), /refusé/); fail(call(T.g, 'venteAnnuler', T.vente.id, ''), /motif/);
  const avant = stock('Sucre'); const a = ok(call(T.g, 'venteAnnuler', T.vente.id, 'client a changé d\'avis')); assert.strictEqual(a.statut, 'annulee'); assert.strictEqual(stock('Sucre'), avant + 2.5);
  fail(call(T.g, 'venteAnnuler', T.vente.id, 'encore'), /déjà annulée/);
});

test('crédit client : dette, acompte, versement qui solde les ventes les plus anciennes', () => {
  const k = ok(call(T.v, 'clienteleSave', { nom: 'Mourad Boulanger', tel: '0770 11 22 33' })); fail(call(T.v, 'clienteleSave', { nom: 'Autre', tel: '0770112233' }), /existe déjà/);
  const huile = prod('Huile de table 1 L');
  fail(call(T.v, 'venteCreer', { lignes: [{ produit_id: huile.id, qte: 1 }], mode: 'credit' }), /client/);
  const a = ok(call(T.v, 'venteCreer', { lignes: [{ produit_id: huile.id, qte: 2 }], mode: 'credit', client_id: k.id, acompte: 100 })); assert.deepStrictEqual([a.vente.total, a.vente.paye, a.vente.statut], [500, 100, 'credit']);
  const b = ok(call(T.v, 'venteCreer', { lignes: [{ produit_id: huile.id, qte: 1 }], mode: 'credit', client_id: k.id })); assert.strictEqual(b.vente.statut, 'credit');
  assert.strictEqual(ok(call(T.v, 'clienteleListe', { avec_dette: true }))[0].solde, 650);
  fail(call(T.v, 'clienteleVersement', { client_id: k.id, montant: 700 }), /dépasse/); fail(call(T.g, 'clienteleDelete', k.id), /dette/);
  ok(call(T.v, 'clienteleVersement', { client_id: k.id, montant: 450 }));
  const f = ok(call(T.v, 'clienteleFiche', k.id)); assert.strictEqual(f.client.solde, 200);
  assert.strictEqual(f.ventes.find((v) => v.id === a.vente.id).statut, 'payee', 'la plus ancienne est soldée en premier');
  assert.strictEqual(f.ventes.find((v) => v.id === b.vente.id).reste, 200);
  ok(call(T.v, 'clienteleVersement', { client_id: k.id, montant: 200 })); assert.strictEqual(ok(call(T.g, 'clienteleDelete', k.id)).supprime, k.id);
});

test('livraison : tarif par wilaya, paiement à la livraison, remise des fonds', () => {
  const lait = prod('Lait UHT 1 L'); const s0 = lait.stock;
  ok(call(T.g, 'zoneSave', { wilaya: 'Oran', tarif: 300, delai: '24 h' })); fail(call(T.g, 'zoneSave', { wilaya: 'Atlantide', tarif: 1 }), /inconnue/);
  fail(call(T.v, 'venteCreer', { type: 'livraison', lignes: [{ produit_id: lait.id, qte: 6 }], nom: 'Amel', tel: '0550123456', adresse: 'Rue 1', wilaya: '' }), /Wilaya/);
  const c = ok(call(T.v, 'venteCreer', { type: 'livraison', lignes: [{ produit_id: lait.id, qte: 6 }], nom: 'Amel', tel: '0550123456', adresse: '12 rue des Fleurs', wilaya: 'Oran' }));
  assert.deepStrictEqual([c.vente.frais, c.vente.total, c.vente.paye, c.vente.mode, c.vente.statut], [300, 660 + 300, 0, 'cod', 'nouvelle']);
  assert.strictEqual(stock('Lait UHT 1 L'), s0 - 6, 'le stock est réservé dès la commande');
  const d = ok(call(T.v, 'venteCreer', { type: 'livraison', lignes: [{ produit_id: lait.id, qte: 1 }], nom: 'Amel', tel: '0550 12 34 56', adresse: 'Autre', wilaya: 'Alger' })); assert.strictEqual(d.vente.frais, 400, 'tarif par défaut');
  assert.strictEqual(ok(call(T.g, 'clienteleListe', { q: 'Amel' })).length, 1, 'client retrouvé par téléphone');
  fail(call(T.v, 'livraisonStatut', c.vente.id, 'en_livraison'), /livreur/);
  fail(call(T.v, 'livraisonStatut', c.vente.id, 'livree'), /impossible/);
  ok(call(T.v, 'livraisonStatut', c.vente.id, 'preparee'));
  const liv = ok(call(T.v, 'livreurs'))[0]; ok(call(T.v, 'livraisonStatut', c.vente.id, 'en_livraison', { livreur_id: liv.id }));
  assert.strictEqual(ok(call(T.l, 'livraisons', {})).length, 1, 'le livreur ne voit que ses courses'); assert.strictEqual(ok(call(T.l, 'badges')).livraisons, 1);
  fail(call(T.l, 'livraisonStatut', d.vente.id, 'livree'), /refusé/); fail(call(T.l, 'livraisonStatut', c.vente.id, 'echec', {}), /raison/);
  const l = ok(call(T.l, 'livraisonStatut', c.vente.id, 'livree')); assert.deepStrictEqual([l.statut, l.paye, l.verse], ['livree', 960, false]);
  const rap = ok(call(T.g, 'livraisonRapport', {})).find((x) => x.id === liv.id); assert.deepStrictEqual([rap.livrees, rap.a_verser], [1, 960]);
  assert.strictEqual(ok(call(T.g, 'livraisonVerser', rap.ids)).montant, 960); assert.strictEqual(ok(call(T.g, 'livraisonRapport', {})).find((x) => x.id === liv.id).a_verser, 0);
  // échec : remise en stock
  ok(call(T.v, 'livraisonStatut', d.vente.id, 'en_livraison', { livreur_id: liv.id })); const av = stock('Lait UHT 1 L');
  ok(call(T.l, 'livraisonStatut', d.vente.id, 'echec', { note: 'client absent' })); assert.strictEqual(stock('Lait UHT 1 L'), av + 1);
  ok(call(T.c, 'livraisonStatut', d.vente.id, 'nouvelle')); assert.strictEqual(stock('Lait UHT 1 L'), av);
  fail(call(T.v, 'livraisonStatut', d.vente.id, 'annulee'), /responsable/); ok(call(T.c, 'livraisonStatut', d.vente.id, 'annulee')); assert.strictEqual(stock('Lait UHT 1 L'), av + 1);
});

test('stock : inventaire, perte, alertes (rupture, bas, péremption), achats et coût moyen', () => {
  const the = prod('Thé vert'); fail(call(T.g, 'stockAjuster', { produit_id: the.id, mode: 'perte', quantite: 999 }), /négatif/);
  ok(call(T.g, 'stockAjuster', { produit_id: the.id, mode: 'inventaire', quantite: 20, note: 'comptage' })); assert.strictEqual(stock('Thé vert'), 20);
  ok(call(T.g, 'stockAjuster', { produit_id: the.id, mode: 'perte', quantite: 2, note: 'cassé' })); assert.strictEqual(stock('Thé vert'), 18);
  const types = ok(call(T.g, 'mouvements', { produit_id: the.id })).map((m) => m.type); assert.ok(types.includes('inventaire') && types.includes('perte') && types.includes('ajustement'));
  const bas = prod('Baguette'); ok(call(T.g, 'stockAjuster', { produit_id: bas.id, mode: 'inventaire', quantite: 0 }));
  const p2 = prod('Yaourt nature'); ok(call(T.g, 'produitSave', { id: p2.id, nom: p2.nom, prix_vente: p2.prix_vente, prix_achat: p2.prix_achat, peremption: dans(3), seuil: 100 }));
  const al = ok(call(T.g, 'alertes')); assert.ok(al.rupture.some((x) => x.nom === 'Baguette')); assert.ok(al.bas.some((x) => x.nom === 'Yaourt nature')); assert.ok(al.peremption.some((x) => x.nom === 'Yaourt nature' && x.jours === 3));
  const f = ok(call(T.g, 'fournisseurSave', { nom: 'Grossiste Sahel', tel: '0661' }));
  const a = ok(call(T.g, 'achatCreer', { fournisseur_id: f.id, paye: 1000, lignes: [{ produit_id: bas.id, qte: 100, pa: 10, peremption: '2026-11-01' }] }));
  assert.deepStrictEqual([a.total, a.reste], [1000, 0]); assert.strictEqual(stock('Baguette'), 100); assert.strictEqual(prod('Baguette').prix_achat, 10, 'coût moyen pondéré');
  const a2 = ok(call(T.g, 'achatCreer', { fournisseur_id: f.id, paye: 0, lignes: [{ produit_id: bas.id, qte: 100, pa: 20 }] })); assert.strictEqual(prod('Baguette').prix_achat, 15); assert.strictEqual(ok(call(T.g, 'fournisseurs'))[0].dette, 2000);
  ok(call(T.g, 'achatPayer', a2.id, 500)); assert.strictEqual(ok(call(T.g, 'fournisseurs'))[0].dette, 1500); fail(call(T.g, 'fournisseurDelete', f.id), /achats/);
});

test('dépenses, tableau de bord et rapport', () => {
  fail(call(T.g, 'depenseSave', { libelle: 'Loyer', montant: 0 }), /Montant/); ok(call(T.g, 'depenseSave', { categorie: 'Loyer', libelle: 'Loyer octobre', montant: 5000 }));
  const d = ok(call(T.g, 'dashboard')); assert.ok(d.jour.ventes >= 4 && d.jour.ca > 0 && d.serie.length === 14 && d.top.length >= 1); assert.strictEqual(d.depenses_mois, 5000);
  assert.ok(d.alertes.bas >= 1 && d.alertes.peremption >= 1); assert.strictEqual(d.resultat_mois, d.mois.benefice - 5000);
  const dv = ok(call(T.v, 'dashboard')); assert.ok(!('benefice' in dv.jour) && dv.top.length === 0, 'le vendeur voit son activité sans marges');
  const r = ok(call(T.g, 'rapport', {})); assert.ok(r.total.ca > 0 && r.produits.length && r.categories.length && r.vendeurs.length && r.jours.length === 1); assert.strictEqual(r.annulees, 2);
  assert.strictEqual(r.resultat, r.total.benefice - 5000); assert.strictEqual(r.depenses_par_categorie.Loyer, 5000);
  fail(call(T.g, 'rapport', { du: '2026-10-10', au: '2026-10-01' }), /après/);
});

test('verrous et cohérence : TVA incluse, livraison gratuite, stock négatif interdit', () => {
  ok(call(T.g, 'paramsSave', { tva: 19, livraison_gratuite_des: 1000, frais_livraison: 500 })); fail(call(T.g, 'paramsSave', { tva: 150 }), /TVA/);
  const lait = prod('Lait UHT 1 L'); const r = ok(call(T.v, 'venteCreer', { lignes: [{ produit_id: lait.id, qte: 10 }] })); assert.strictEqual(r.vente.tva, Math.round(1100 * 19 / 119 * 100) / 100);
  const l = ok(call(T.v, 'venteCreer', { type: 'livraison', lignes: [{ produit_id: lait.id, qte: 10 }], nom: 'Samir', tel: '0551000000', adresse: 'Cité 5', wilaya: 'Blida' })); assert.strictEqual(l.vente.frais, 0, 'franco de port dès 1000');
  fail(call(T.g, 'paramsSave', { prestataire_nom: 'X' }), /Nom/);
});
