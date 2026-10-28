<?php
/**
 * Données de démonstration (équivalent de dev/seed.js) : l'éditeur et trois boutiques types avec deux semaines de ventes.
 * Usage : BOUTIKA_CONFIG=config.php php bin/seed-demo.php      (base vide : les tables sont créées au besoin)
 */
require __DIR__ . '/../src/bootstrap.php';
$cfg = boutika_boot();
Db::createSchema();
if (Setup::installed()) { fwrite(STDERR, "La base contient déjà une installation : démonstration non créée.\n"); exit(1); }
$mdpEditeur = 'boutika123'; $mdpBoutiques = 'demo1234';
function ok($r) { if (!$r['ok']) throw new Exception(json_encode($r, JSON_UNESCAPED_UNICODE)); return $r['data']; }
function rc($t, $fn, ...$a) { return Main::rpc($t, $fn, $a); }
$alea = 42; $rnd = function () use (&$alea) { $alea = ($alea * 16807) % 2147483647; return $alea / 2147483647; };
Setup::install('admin@boutika.local', $mdpEditeur, 'Rayane (éditeur)'); Store::setTenant(1, ''); Params::set(['prestataire_nom' => 'Boutika Démo']);
Kv::set('OWNER_EMAILS', 'admin@boutika.local'); Kv::set('EDITEUR_NOM', 'Rayane M.'); Kv::set('EDITEUR_EMAIL', 'admin@boutika.local');
$ed = ok(rc(null, 'login', 'admin@boutika.local', $mdpEditeur, 'ADMIN'))['token'];
ok(rc($ed, 'modeleAppliquer', 'general', true));
$boutiques = [['KIOSQUE', 'Kiosque El Amel', 'kiosque', 'gerant@kiosque.dz', 'Alger'], ['BELLE', 'Belle & Éclat Cosmétique', 'cosmetique', 'gerant@belle.dz', 'Oran'], ['MARCHE', 'Épicerie du Marché', 'alimentation', 'gerant@marche.dz', 'Blida']];
foreach ($boutiques as $b) {
    list($code, $nom, $type, $mail, $wilaya) = $b;
    ok(rc($ed, 'clientCreate', ['code' => $code, 'nom' => $nom, 'admin_email' => $mail, 'admin_nom' => 'Gérant ' . $nom, 'admin_password' => $mdpBoutiques, 'statut' => 'actif', 'fin_licence' => '2030-12-31']));
    ok(rc($ed, 'clientUpdate', $code, ['vitrine' => true]));
    $g = ok(rc(null, 'login', $mail, $mdpBoutiques, $code))['token'];
    ok(rc($g, 'paramsSave', ['adresse' => 'Rue des Frères, ' . $wilaya, 'tel' => '0555 12 34 56']));
    ok(rc($g, 'modeleAppliquer', $type, true));
    ok(rc($g, 'agentCreate', ['nom' => 'Sofia (vendeuse)', 'email' => str_replace('gerant', 'vendeur', $mail), 'password' => $mdpBoutiques, 'role' => 'agent']));
    ok(rc($g, 'agentCreate', ['nom' => 'Yacine (livreur)', 'email' => str_replace('gerant', 'livreur', $mail), 'password' => $mdpBoutiques, 'role' => 'livreur', 'tel' => '0661 00 11 22']));
    ok(rc($g, 'zoneSave', ['wilaya' => $wilaya, 'tarif' => 300, 'delai' => '24 h']));
    $kl = ok(rc($g, 'clienteleSave', ['nom' => 'Mourad Benali', 'tel' => '0770 11 22 33', 'wilaya' => $wilaya]));
    $prods = ok(rc($g, 'catalogue'))['produits'];
    foreach ($prods as $p) ok(rc($g, 'stockAjuster', ['produit_id' => $p['id'], 'mode' => 'entree', 'quantite' => $p['unite'] === 'pce' ? 60 : 80, 'note' => 'Réapprovisionnement']));
    ok(rc($g, 'fournisseurSave', ['nom' => 'Grossiste Sahel', 'tel' => '0661 23 45 67']));
    for ($d = 13; $d >= 0; $d--) {
        Dates::$offset = $d === 0 ? 0 : -$d * 86400 + 9 * 3600;
        $dj = $d === 0 ? 3 : 4 + (int) floor($rnd() * 7);
        for ($i = 0; $i < $dj; $i++) {
            $lignes = []; $k = 1 + (int) floor($rnd() * 3);
            for ($j = 0; $j < $k; $j++) { $p = $prods[(int) floor($rnd() * count($prods))]; $lignes[] = ['produit_id' => $p['id'], 'qte' => $p['unite'] === 'pce' ? 1 + (int) floor($rnd() * 3) : round((0.5 + $rnd() * 2) * 2) / 2]; }
            $mode = ['especes', 'especes', 'especes', 'carte', 'ccp'][(int) floor($rnd() * 5)];
            rc($g, 'venteCreer', ['lignes' => $lignes, 'mode' => $mode]);
        }
        Dates::$offset = 0;
    }
    ok(rc($g, 'venteCreer', ['lignes' => [['produit_id' => $prods[0]['id'], 'qte' => 2]], 'mode' => 'credit', 'client_id' => $kl['id'], 'acompte' => 100]));
    ok(rc($g, 'venteCreer', ['type' => 'livraison', 'lignes' => [['produit_id' => $prods[1]['id'], 'qte' => 2], ['produit_id' => $prods[2]['id'], 'qte' => 1]], 'nom' => 'Amel Haddad', 'tel' => '0550 98 76 54', 'adresse' => '12 rue des Fleurs', 'wilaya' => $wilaya]));
    ok(rc($g, 'venteCreer', ['type' => 'livraison', 'lignes' => [['produit_id' => $prods[3]['id'], 'qte' => 1]], 'nom' => 'Karim Saidi', 'tel' => '0661 55 44 33', 'adresse' => 'Cité 5 Juillet, bât. C', 'wilaya' => 'Alger', 'deja_paye' => true, 'mode' => 'ccp']));
    ok(rc($g, 'depenseSave', ['categorie' => 'Loyer', 'libelle' => 'Loyer du local', 'montant' => 12000]));
}
echo "Démonstration créée.\n  Éditeur : code ADMIN · admin@boutika.local · $mdpEditeur\n  Boutiques : KIOSQUE, BELLE, MARCHE · gerant@<code en minuscules>.dz · $mdpBoutiques\n";
