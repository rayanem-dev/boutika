// Données de démonstration : l'éditeur (compte suprême) et trois boutiques types avec une dizaine de jours de ventes.
'use strict';
const DEMO = { editeur: { email: 'admin@boutika.local', mot_de_passe: 'boutika123' }, mot_de_passe_boutiques: 'demo1234' };
const BOUTIQUES = [
  { code: 'KIOSQUE', nom: 'Kiosque El Amel', type: 'kiosque', email: 'gerant@kiosque.dz', wilaya: 'Alger' },
  { code: 'BELLE', nom: 'Belle & Éclat Cosmétique', type: 'cosmetique', email: 'gerant@belle.dz', wilaya: 'Oran' },
  { code: 'MARCHE', nom: 'Épicerie du Marché', type: 'alimentation', email: 'gerant@marche.dz', wilaya: 'Blida' }
];
function seed(app) {
  const { call, run, env } = app;
  const ok = (r) => { if (!r.ok) throw new Error(JSON.stringify(r)); return r.data; };
  let alea = 42; const rnd = () => { alea = (alea * 16807) % 2147483647; return alea / 2147483647; };
  run(`Setup.install('${DEMO.editeur.email}', '${DEMO.editeur.mot_de_passe}', 'Rayane (éditeur)')`);
  run("Params.set({ prestataire_nom: 'Boutika Démo' })");
  app.env.props.OWNER_EMAILS = DEMO.editeur.email; app.env.props.EDITEUR_NOM = 'Rayane M.'; app.env.props.EDITEUR_EMAIL = DEMO.editeur.email;
  const ed = ok(call(null, 'login', DEMO.editeur.email, DEMO.editeur.mot_de_passe, 'ADMIN')).token;
  ok(call(ed, 'modeleAppliquer', 'general', true));
  BOUTIQUES.forEach((b) => {
    ok(call(ed, 'clientCreate', { code: b.code, nom: b.nom, admin_email: b.email, admin_nom: 'Gérant ' + b.nom, admin_password: DEMO.mot_de_passe_boutiques, statut: 'actif', fin_licence: '2030-12-31', vitrine: true }));
    ok(call(ed, 'clientUpdate', b.code, { vitrine: true }));
    const g = ok(call(null, 'login', b.email, DEMO.mot_de_passe_boutiques, b.code)).token;
    ok(call(g, 'paramsSave', { adresse: 'Rue des Frères, ' + b.wilaya, tel: '0555 12 34 56' }));
    ok(call(g, 'modeleAppliquer', b.type, true));
    ok(call(g, 'agentCreate', { nom: 'Sofia (vendeuse)', email: b.email.replace('gerant', 'vendeur'), password: DEMO.mot_de_passe_boutiques, role: 'agent' }));
    ok(call(g, 'agentCreate', { nom: 'Yacine (livreur)', email: b.email.replace('gerant', 'livreur'), password: DEMO.mot_de_passe_boutiques, role: 'livreur', tel: '0661 00 11 22' }));
    ok(call(g, 'zoneSave', { wilaya: b.wilaya, tarif: 300, delai: '24 h' }));
    const kl = ok(call(g, 'clienteleSave', { nom: 'Mourad Benali', tel: '0770 11 22 33', wilaya: b.wilaya }));
    const prods = ok(call(g, 'catalogue')).produits;
    prods.forEach((p) => ok(call(g, 'stockAjuster', { produit_id: p.id, mode: 'entree', quantite: p.unite === 'pce' ? 60 : 80, note: 'Réapprovisionnement' })));
    ok(call(g, 'fournisseurSave', { nom: 'Grossiste Sahel', tel: '0661 23 45 67' }));
    for (let d = 13; d >= 0; d -= 1) {
      env.decalage = d === 0 ? 0 : -d * 86400000 + 9 * 3600000;
      const n = 4 + Math.floor(rnd() * 7); const dj = d === 0 ? 3 : n;
      for (let i = 0; i < dj; i += 1) {
        const lignes = []; const k = 1 + Math.floor(rnd() * 3);
        for (let j = 0; j < k; j += 1) { const p = prods[Math.floor(rnd() * prods.length)]; lignes.push({ produit_id: p.id, qte: p.unite === 'pce' ? 1 + Math.floor(rnd() * 3) : Math.round((0.5 + rnd() * 2) * 2) / 2 }); }
        const mode = ['especes', 'especes', 'especes', 'carte', 'ccp'][Math.floor(rnd() * 5)];
        try { call(g, 'venteCreer', { lignes, mode }); } catch (e) { /* stock */ }
      }
      env.decalage = 0;
    }
    // Clients à crédit et clients de passage
    ok(call(g, 'venteCreer', { lignes: [{ produit_id: prods[0].id, qte: 2 }], mode: 'credit', client_id: kl.id, acompte: 100 }));
    const k2 = ok(call(g, 'clienteleSave', { nom: 'Samira Khelifi', tel: '0771 22 33 44', wilaya: b.wilaya })); ok(call(g, 'clienteleSave', { nom: 'Nacer Boudiaf', tel: '0661 98 76 54', wilaya: 'Alger' }));
    ok(call(g, 'venteCreer', { lignes: [{ produit_id: prods[1].id, qte: 3 }, { produit_id: prods[2].id, qte: 1 }], mode: 'credit', client_id: k2.id, acompte: 0 }));
    // Alertes : un produit en rupture, un en stock bas, deux bientôt périmés (si la péremption est activée)
    ok(call(g, 'stockAjuster', { produit_id: prods[prods.length - 1].id, mode: 'inventaire', quantite: 0, note: 'Inventaire' })); ok(call(g, 'stockAjuster', { produit_id: prods[prods.length - 2].id, mode: 'inventaire', quantite: 3, note: 'Inventaire' }));
    if (ok(call(g, 'me')).params.peremption_active === '1') [4, 5].forEach((i, n) => { const p = prods[i]; if (p) ok(call(g, 'produitSave', { id: p.id, nom: p.nom, code: p.code, categorie_id: p.categorie_id, unite: p.unite, prix_achat: p.prix_achat, prix_vente: p.prix_vente, seuil: p.seuil, marque: p.marque, variante: p.variante, peremption: new Date(Date.now() + (6 + n * 9) * 86400000).toISOString().slice(0, 10) })); });
    // Livraisons à différents stades : nouvelle, préparée, en livraison, livrée (argent à remettre)
    const livreur = ok(call(g, 'livreurs'))[0];
    const cmd = (nom, tel, adresse, wil, produits, extra) => ok(call(g, 'venteCreer', Object.assign({ type: 'livraison', lignes: produits, nom, tel, adresse, wilaya: wil }, extra || {}))).vente;
    cmd('Amel Haddad', '0550 98 76 54', '12 rue des Fleurs', b.wilaya, [{ produit_id: prods[1].id, qte: 2 }, { produit_id: prods[2].id, qte: 1 }]);
    cmd('Karim Saidi', '0661 55 44 33', 'Cité 5 Juillet, bât. C', 'Alger', [{ produit_id: prods[3].id, qte: 1 }], { deja_paye: true, mode: 'ccp' });
    const c3 = cmd('Lydia Merabet', '0770 12 12 12', '8 avenue de l’Indépendance', b.wilaya, [{ produit_id: prods[0].id, qte: 1 }, { produit_id: prods[4].id, qte: 1 }]); ok(call(g, 'livraisonStatut', c3.id, 'preparee'));
    const c4 = cmd('Yanis Bouzid', '0555 77 88 99', 'Résidence Les Pins, B12', b.wilaya, [{ produit_id: prods[2].id, qte: 2 }]); ok(call(g, 'livraisonStatut', c4.id, 'en_livraison', { livreur_id: livreur.id }));
    const c5 = cmd('Nadia Ferhat', '0661 33 22 11', '27 rue Larbi Ben M’hidi', b.wilaya, [{ produit_id: prods[1].id, qte: 1 }]); ok(call(g, 'livraisonStatut', c5.id, 'en_livraison', { livreur_id: livreur.id }));
    const lv = ok(call(null, 'login', b.email.replace('gerant', 'livreur'), DEMO.mot_de_passe_boutiques, b.code)).token; ok(call(lv, 'livraisonStatut', c5.id, 'livree'));
    ok(call(null, 'login', b.email.replace('gerant', 'vendeur'), DEMO.mot_de_passe_boutiques, b.code));
    ok(call(g, 'depenseSave', { categorie: 'Loyer', libelle: 'Loyer du local', montant: 12000 }));
  });
  // Demandes d'essai reçues depuis la page d'accueil
  ok(call(null, 'prospect', { societe: 'Parfumerie Nour', nom: 'Sara Meziane', email: 'sara@nour.dz', tel: '0555 44 33 22', message: '[Cosmétique] Parfumerie à Oran, deux vendeuses et un livreur.' }));
  ok(call(null, 'prospect', { societe: 'Superette Rayan', nom: 'Yacine Hamdi', email: 'yacine@rayan.dz', tel: '0661 20 20 20', message: '[Alimentation] Épicerie de quartier à Blida, vente au poids.' }));
  env.mails.length = 0;
}
module.exports = { seed, DEMO, BOUTIQUES };
