<?php
/**
 * API d'administration en lecture seule pour la console https://jawladev.com/admin (appel de serveur à serveur).
 * GET /jawla-admin/v1/ping et /jawla-admin/v1/clients, signées par HMAC-SHA256 avec la clé secrète JAWLA_ADMIN_KEY (≥ 32 caractères).
 * Aucune écriture dans les données de l'application (seuls le compteur d'appels, les nonces et le journal d'appels sont tenus) ;
 * aucune donnée hors contrat : ni mot de passe, ni hash, ni jeton, ni liste d'utilisateurs, ni donnée métier.
 */
class JawlaAdmin
{
    const API = 1;
    const MAX_CLIENTS = 2000;

    /** Clé secrète : variable d'environnement JAWLA_ADMIN_KEY (ou, à défaut, « jawla_admin_key » de config.php sur le serveur, jamais dans le dépôt). */
    public static function cle($cfg = null)
    {
        $k = getenv('JAWLA_ADMIN_KEY'); if (!$k && isset($_SERVER['JAWLA_ADMIN_KEY'])) $k = $_SERVER['JAWLA_ADMIN_KEY'];
        if (!$k && is_array($cfg) && !empty($cfg['jawla_admin_key'])) $k = $cfg['jawla_admin_key'];
        return (string) $k;
    }

    /** @return array [code HTTP, corps JSON (tableau)] */
    public static function handle($method, $path, array $hdr, $body, $cle, $now = null)
    {
        $now = $now === null ? time() : (int) $now;
        $nok = function ($code) use ($path) { self::journal($path, $code); return [$code, ['ok' => false]]; };
        if (strlen((string) $cle) < 32) return [503, ['ok' => false]];
        $raw = (string) $path; $route = rtrim($raw, '/');                // la signature porte sur le chemin tel que reçu
        if ($route !== '/jawla-admin/v1/clients' && $route !== '/jawla-admin/v1/ping') return [404, ['ok' => false]];
        if (strtoupper((string) $method) !== 'GET') return [405, ['ok' => false]];
        // 30 appels par minute (les appels refusés comptent aussi)
        if (Rate::count('JDA_RATE') >= 30) return $nok(429);
        Rate::hit('JDA_RATE', 60);
        // authentification : heure, nonce, signature (en temps constant), puis anti-rejeu
        $t = (int) (isset($hdr['x-jd-time']) ? $hdr['x-jd-time'] : 0); $n = (string) (isset($hdr['x-jd-nonce']) ? $hdr['x-jd-nonce'] : ''); $s = (string) (isset($hdr['x-jd-sig']) ? $hdr['x-jd-sig'] : '');
        if (abs($now - $t) > 120 || !preg_match('/^[a-f0-9]{16,64}$/', $n)) return $nok(401);
        $attendu = hash_hmac('sha256', strtoupper((string) $method) . "\n" . $raw . "\n" . $t . "\n" . $n . "\n" . hash('sha256', (string) $body), (string) $cle);
        if (!hash_equals($attendu, $s)) return $nok(401);
        if (Rate::count('JDN_' . $n) > 0) return $nok(401);
        Rate::hit('JDN_' . $n, 300);
        self::journal($path, 200);
        if (substr($route, -5) === '/ping') return [200, ['api' => self::API, 'app' => 'boutika', 'version' => Cfg::VERSION]];
        return [200, self::clients($now)];
    }

    /** Statut réel appliqué par l'application (Tenants::checkLicense) : suspendu et licence expirée bloquent l'accès. */
    public static function statut($c)
    {
        if ($c['statut'] === 'suspendu') return 'suspendu';
        if ($c['fin_licence'] !== '' && $c['fin_licence'] < Dates::today()) return 'expire';
        return $c['statut'] === 'essai' ? 'essai' : 'actif';
    }
    private static function date($v) { $v = (string) $v; return preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : null; }
    private static function iso($v) { $v = (string) $v; return preg_match('/^\d{4}-\d{2}-\d{2}T[\d:]+Z$/', $v) ? $v : null; }

    public static function clients($now)
    {
        $out = [];
        $rows = Setup::installed() ? Tenants::clientsRows() : [];
        foreach ($rows as $c) {
            if ($c['code'] === Demo::CODE) continue;                 // boutique de démonstration : pas un client
            $tid = (int) $c['id'];
            $nb = Db::one('SELECT COUNT(*) AS n FROM ' . Db::q(Db::t('agents')) . ' WHERE tenant_id = ? AND actif = ? AND type <> ?', [$tid, '1', 'vehicule']);
            $der = Db::one('SELECT MAX(derniere) AS d FROM ' . Db::q(Db::t('presence')) . ' WHERE tenant_id = ?', [$tid]);
            $mail = trim((string) $c['contact']);
            if (!validEmail_($mail)) {
                $a = Db::one('SELECT email FROM ' . Db::q(Db::t('agents')) . ' WHERE tenant_id = ? AND role = ? AND actif = ? ORDER BY id ASC', [$tid, 'admin', '1']);
                $mail = $a && validEmail_($a['email']) ? $a['email'] : null;
            }
            $out[] = ['id' => (string) $c['code'], 'nom' => (string) $c['nom'], 'contact_email' => $mail,
                'licence' => ['type' => $c['statut'] === 'essai' ? 'essai' : 'autre', 'debut' => null, 'fin' => $c['fin_licence'] !== '' ? self::date($c['fin_licence']) : null, 'statut' => self::statut($c)],
                'utilisateurs' => $nb ? (int) $nb['n'] : null, 'limite_utilisateurs' => null, 'modules' => [], 'cree' => self::date($c['cree_le']),
                'derniere_connexion' => $der && $der['d'] ? self::iso($der['d']) : null];
            if (count($out) >= self::MAX_CLIENTS) break;
        }
        return ['api' => self::API, 'app' => 'boutika', 'version' => Cfg::VERSION, 'generated' => gmdate('Y-m-d\TH:i:s\Z', $now), 'clients' => $out];
    }

    /** Journal des appels (date, chemin, résultat ; jamais la clé) : les 100 derniers, dans la table kv. */
    public static function journal($path, $code)
    {
        try {
            $l = json_decode(Kv::get('JDA_LOG', '[]'), true); if (!is_array($l)) $l = [];
            array_unshift($l, [gmdate('Y-m-d\TH:i:s\Z'), (string) $path, (int) $code]);
            Kv::set('JDA_LOG', json_encode(array_slice($l, 0, 100)));
        } catch (Throwable $e) { /* le journal ne doit jamais bloquer la réponse */ }
    }
}
