<?php
/** Chargement des classes et connexion à la base. */
foreach (['Util', 'Cfg', 'Schema', 'Db', 'Store', 'Kv', 'Params', 'Agents', 'Mail', 'Auth', 'Tenants', 'Prospects', 'Setup', 'Catalogue', 'Stock', 'Ventes', 'Livraison', 'Clientele', 'Achats', 'Depenses', 'Rapports', 'Changelog', 'Main', 'Demo', 'JawlaAdmin', 'Sauvegardes', 'SauvegardesBoutika'] as $c) require_once __DIR__ . '/' . $c . '.php';
function boutika_boot($cfgFile = null)
{
    $cfgFile = $cfgFile ?: (getenv('BOUTIKA_CONFIG') ?: dirname(__DIR__) . '/config.php');
    if (!is_file($cfgFile)) throw new RuntimeException('config.php introuvable : copiez config.sample.php en config.php');
    $cfg = require $cfgFile; Db::connect($cfg); Sauvegardes::hote(new SauvegardesHoteBoutika()); return $cfg;
}
