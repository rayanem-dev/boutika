<?php
/** Installation et modèles de commerce (port de serveur/Setup.gs). Les modèles viennent de modeles.json (généré depuis Setup.gs). */
class Setup
{
    public static function modelesData() { static $m = null; if ($m === null) $m = json_decode(file_get_contents(__DIR__ . '/modeles.json'), true); return $m; }
    public static function installed()
    {
        try { return (bool) Db::one('SELECT 1 AS x FROM ' . Db::q(Db::t('agents')) . ' WHERE tenant_id = 1'); } catch (Throwable $e) { return false; }
    }
    /** Premier lancement : crée les tables, l'espace de l'éditeur et son compte (gérant de l'espace n°1). */
    public static function install($email, $password, $nom)
    {
        Db::createSchema();          // hors transaction : MySQL valide aussitôt les créations de tables
        return Db::write(function () use ($email, $password, $nom) { return self::installerCompte($email, $password, $nom); });
    }
    private static function installerCompte($email, $password, $nom)
    {
        if (!Tenants::master()) Db::run('INSERT INTO ' . Db::q(Db::t('tenants')) . " (id, code, nom, statut, fin_licence, contact, exec_url, cree_le, note, vitrine, principal) VALUES (1,'',?,'actif','','','',?,'','0','1')", [Cfg::NOM, Dates::today()]);
        Store::setTenant(1, '');
        if (Agents::all()) throw httpErr_("L'application est déjà installée");
        $a = Agents::ensureAdmin($email, $password, $nom ?: 'Éditeur');
        if (Params::get()['prestataire_nom'] === '') Params::set(['prestataire_nom' => Cfg::NOM]);
        return $a;
    }
    public static function modeles()
    {
        $out = []; foreach (self::modelesData() as $k => $m) $out[] = ['code' => $k, 'nom' => $m['nom'], 'emoji' => $m['emoji'], 'categories' => array_map(function ($c) { return $c[0]; }, $m['categories'])];
        return $out;
    }
    // Applique un modèle à la boutique courante : options, catégories, et produits d'exemple si demandé (seulement si le catalogue est vide).
    public static function appliquerModele($user, $type, $exemples)
    {
        $all = self::modelesData(); if (!isset($all[$type])) throw httpErr_('Type de commerce invalide'); $m = $all[$type];
        Params::set(array_merge(['type_commerce' => $type, 'emoji' => $m['emoji']], $m['options']));
        $cats = Store::readTable('Categories'); $neuf = [];
        foreach ($m['categories'] as $c) {
            $dej = false; foreach ($cats as $x) if (mb_strtolower($x['nom'], 'UTF-8') === mb_strtolower($c[0], 'UTF-8')) $dej = true;
            if ($dej) continue;
            $neuf[] = ['id' => newId_('C'), 'nom' => $c[0], 'icone' => $c[1], 'couleur' => $c[2], 'ordre' => (string) (count($cats) + count($neuf) + 1)];
        }
        Store::append('Categories', $neuf);
        $n = 0;
        if ($exemples && !Store::readTable('Produits')) $n = Catalogue::exemples($user, $m, Store::readTable('Categories'));
        return ['type' => $type, 'categories' => count($neuf), 'produits' => $n];
    }
}
