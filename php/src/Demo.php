<?php
/**
 * Démonstration en un clic : identifiant « demo », mot de passe « demo » (gérant) ; « demo-vendeur » et « demo-livreur » pour les autres profils.
 * La boutique fictive DEMO est (re)créée avec des données relatives à la date du jour dès qu'elle date de la veille
 * (ou chaque nuit par `php bin/demo-reset.php`, voir php/README.md). Aucune donnée réelle, aucun e-mail envoyé.
 */
class Demo
{
    const CODE = 'DEMO';
    const MDP = 'demo-boutika-0';
    /** identifiant saisi -> e-mail du compte fictif */
    private static $comptes = ['demo' => 'gerant@demo.boutika.invalid', 'demo-vendeur' => 'vendeur@demo.boutika.invalid', 'demo-livreur' => 'livreur@demo.boutika.invalid'];

    public static function estDemo($email, $password)
    {
        return (string) $password === 'demo' && isset(self::$comptes[strtolower(trim((string) $email))]);
    }
    public static function connexion($email)
    {
        if (!Setup::installed()) throw httpErr_('Démonstration indisponible : application non installée');
        self::preparer(false);
        Store::setTenant(1, ''); Tenants::use_(self::CODE);
        $a = Agents::byEmail(self::$comptes[strtolower(trim((string) $email))]);
        if (!$a) throw httpErr_('Démonstration indisponible : réessayez dans un instant');
        return Auth::openSession(self::CODE, $a);
    }
    /** Crée ou remet à zéro la démo si elle n'est pas du jour (ou si $force). */
    public static function preparer($force)
    {
        Store::setTenant(1, '');
        $jour = Dates::today();
        if (!$force && Kv::get('DEMO_JOUR') === $jour && Tenants::find(self::CODE)) return;
        $verrou = (int) Kv::get('DEMO_VERROU');
        if (!$force && $verrou > time() - 180) throw httpErr_('Démonstration en préparation : réessayez dans quelques secondes');
        Kv::set('DEMO_VERROU', (string) time());
        try { self::semer(); Kv::set('DEMO_JOUR', $jour); }
        finally { Dates::$offset = 0; Kv::set('DEMO_VERROU', '0'); Store::setTenant(1, ''); }
    }
    private static function ok($r) { if (!$r['ok']) throw new Exception(json_encode($r, JSON_UNESCAPED_UNICODE)); return $r['data']; }
    private static function rc($t, $fn, ...$a) { return Main::rpc($t, $fn, $a); }

    private static function semer()
    {
        $mails = array_values(array_filter(preg_split('/[\s,;]+/', strtolower(Kv::get('OWNER_EMAILS')))));
        $editeur = $mails ? Agents::byEmail($mails[0]) : null;
        if (!$editeur) throw httpErr_('Démonstration indisponible : compte éditeur introuvable');
        $ed = Auth::openSession(Cfg::CODE_EDITEUR, $editeur)['token'];
        if (Tenants::find(self::CODE)) self::ok(self::rc($ed, 'clientDelete', self::CODE, self::CODE));
        $mdp = self::MDP; $wilaya = 'Alger'; $mail = self::$comptes['demo'];
        self::ok(self::rc($ed, 'clientCreate', ['code' => self::CODE, 'nom' => 'Boutique Démo', 'admin_email' => $mail, 'admin_nom' => 'Gérant démo', 'admin_password' => $mdp, 'statut' => 'actif', 'fin_licence' => '2099-12-31']));
        $g = self::ok(self::rc(null, 'login', $mail, $mdp, self::CODE))['token'];
        self::ok(self::rc($g, 'paramsSave', ['adresse' => 'Rue des Frères, ' . $wilaya, 'tel' => '0555 12 34 56']));
        self::ok(self::rc($g, 'modeleAppliquer', 'alimentation', true));
        self::ok(self::rc($g, 'agentCreate', ['nom' => 'Sofia (vendeuse)', 'email' => self::$comptes['demo-vendeur'], 'password' => $mdp, 'role' => 'agent']));
        self::ok(self::rc($g, 'agentCreate', ['nom' => 'Yacine (livreur)', 'email' => self::$comptes['demo-livreur'], 'password' => $mdp, 'role' => 'livreur', 'tel' => '0661 00 11 22']));
        self::ok(self::rc($g, 'zoneSave', ['wilaya' => $wilaya, 'tarif' => 300, 'delai' => '24 h']));
        self::ok(self::rc($g, 'zoneSave', ['wilaya' => 'Blida', 'tarif' => 400, 'delai' => '48 h']));
        $kl = self::ok(self::rc($g, 'clienteleSave', ['nom' => 'Mourad Benali', 'tel' => '0770 11 22 33', 'wilaya' => $wilaya]));
        $k2 = self::ok(self::rc($g, 'clienteleSave', ['nom' => 'Samira Khelifi', 'tel' => '0771 22 33 44', 'wilaya' => 'Blida']));
        $prods = self::ok(self::rc($g, 'catalogue'))['produits'];
        foreach ($prods as $p) self::ok(self::rc($g, 'stockAjuster', ['produit_id' => $p['id'], 'mode' => 'entree', 'quantite' => $p['unite'] === 'pce' ? 60 : 80, 'note' => 'Réapprovisionnement']));
        self::ok(self::rc($g, 'fournisseurSave', ['nom' => 'Grossiste Sahel', 'tel' => '0661 23 45 67']));
        $alea = 42; $rnd = function () use (&$alea) { $alea = ($alea * 16807) % 2147483647; return $alea / 2147483647; };
        for ($d = 13; $d >= 0; $d--) {
            Dates::$offset = $d === 0 ? 0 : -$d * 86400 + 9 * 3600;
            $dj = $d === 0 ? 3 : 4 + (int) floor($rnd() * 7);
            for ($i = 0; $i < $dj; $i++) {
                $lignes = []; $k = 1 + (int) floor($rnd() * 3);
                for ($j = 0; $j < $k; $j++) { $p = $prods[(int) floor($rnd() * count($prods))]; $lignes[] = ['produit_id' => $p['id'], 'qte' => $p['unite'] === 'pce' ? 1 + (int) floor($rnd() * 3) : round((0.5 + $rnd() * 2) * 2) / 2]; }
                $mode = ['especes', 'especes', 'especes', 'carte', 'ccp'][(int) floor($rnd() * 5)];
                self::rc($g, 'venteCreer', ['lignes' => $lignes, 'mode' => $mode]);
            }
            Dates::$offset = 0;
        }
        self::ok(self::rc($g, 'venteCreer', ['lignes' => [['produit_id' => $prods[0]['id'], 'qte' => 2]], 'mode' => 'credit', 'client_id' => $kl['id'], 'acompte' => 100]));
        self::ok(self::rc($g, 'venteCreer', ['lignes' => [['produit_id' => $prods[1]['id'], 'qte' => 3]], 'mode' => 'credit', 'client_id' => $k2['id'], 'acompte' => 0]));
        self::ok(self::rc($g, 'stockAjuster', ['produit_id' => $prods[count($prods) - 1]['id'], 'mode' => 'inventaire', 'quantite' => 0, 'note' => 'Inventaire']));
        self::ok(self::rc($g, 'stockAjuster', ['produit_id' => $prods[count($prods) - 2]['id'], 'mode' => 'inventaire', 'quantite' => 3, 'note' => 'Inventaire']));
        $liv = self::ok(self::rc($g, 'livreurs'))[0];
        $cmd = function ($nom, $tel, $adr, $wil, $lignes, $extra = []) use ($g) { return self::ok(self::rc($g, 'venteCreer', array_merge(['type' => 'livraison', 'lignes' => $lignes, 'nom' => $nom, 'tel' => $tel, 'adresse' => $adr, 'wilaya' => $wil], $extra)))['vente']; };
        $cmd('Amel Haddad', '0550 98 76 54', '12 rue des Fleurs', $wilaya, [['produit_id' => $prods[1]['id'], 'qte' => 2], ['produit_id' => $prods[2]['id'], 'qte' => 1]]);
        $cmd('Karim Saidi', '0661 55 44 33', 'Cité 5 Juillet, bât. C', $wilaya, [['produit_id' => $prods[3]['id'], 'qte' => 1]], ['deja_paye' => true, 'mode' => 'ccp']);
        $c3 = $cmd('Lydia Merabet', '0770 12 12 12', '8 avenue de l’Indépendance', $wilaya, [['produit_id' => $prods[0]['id'], 'qte' => 1]]); self::ok(self::rc($g, 'livraisonStatut', $c3['id'], 'preparee'));
        $c4 = $cmd('Yanis Bouzid', '0555 77 88 99', 'Résidence Les Pins, B12', $wilaya, [['produit_id' => $prods[2]['id'], 'qte' => 2]]); self::ok(self::rc($g, 'livraisonStatut', $c4['id'], 'en_livraison', ['livreur_id' => $liv['id']]));
        $c5 = $cmd('Nadia Ferhat', '0661 33 22 11', '27 rue Larbi Ben M’hidi', $wilaya, [['produit_id' => $prods[1]['id'], 'qte' => 1]]); self::ok(self::rc($g, 'livraisonStatut', $c5['id'], 'en_livraison', ['livreur_id' => $liv['id']]));
        $lv = self::ok(self::rc(null, 'login', self::$comptes['demo-livreur'], $mdp, self::CODE))['token']; self::ok(self::rc($lv, 'livraisonStatut', $c5['id'], 'livree'));
        self::ok(self::rc($g, 'depenseSave', ['categorie' => 'Loyer', 'libelle' => 'Loyer du local', 'montant' => 12000]));
        Db::run('DELETE FROM ' . Db::q(Db::t('sessions')) . ' WHERE token IN (?,?)', [$ed, $lv]);
    }
}
