<?php
/** Constantes de l'application (port de serveur/Config.gs). */
class Cfg
{
    const VERSION = '1.2.15';
    const NOM = 'Boutika';
    const SCHEMA = 1;   // version de la structure des données : une sauvegarde plus récente que l'application est refusée
    const EDITEUR = 'Boutika';
    const COPYRIGHT = '© 2026 JawlaDev — Tous droits réservés';
    const CODE_EDITEUR = 'ADMIN';
    const SESSION_SECONDS = 21600;
    const ONLINE_SECONDS = 180;
    const UNITES = ['pce', 'kg', 'g', 'l', 'ml', 'm', 'boite', 'pack'];
    const MODES = ['especes', 'carte', 'ccp', 'credit', 'cod'];

    /** Adresse publique du site, avec le / final : réglage app_shell_url, sinon déduite de la requête (dossier de api.php). */
    public static function shellUrl()
    {
        $u = isset(Db::$cfg['app_shell_url']) ? (string) Db::$cfg['app_shell_url'] : '';
        if ($u === '' && !empty($_SERVER['HTTP_HOST']) && !empty($_SERVER['SCRIPT_NAME'])) {
            $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
            $u = ($https ? 'https://' : 'http://') . $_SERVER['HTTP_HOST'] . rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/';
        }
        return $u !== '' && substr($u, -1) !== '/' ? $u . '/' : $u;
    }
}
