<?php
/**
 * Authentification (port de serveur/Auth.gs) : connexion, sessions (table sessions), présence « en ligne » et journal des connexions
 * (la brique comptespreme s'appuie sur journal / activity / openSession / journalSupport).
 */
class Auth
{
    public static function login($email, $password, $code)
    {
        if (Demo::estDemo($email, $password)) return Demo::connexion($email);
        Tenants::use_($code);
        $email = email_($email);
        $key = 'LF_' . (Store::tenantCode() ?: 'MAIN') . '_' . $email; $n = Rate::count($key);
        if ($n >= 8) throw httpErr_('Trop de tentatives : réessayez dans 10 minutes');
        $a = Agents::byEmail($email);
        if (!Agents::verify($a, $password)) { Rate::hit($key, 600); throw httpErr_('E-mail ou mot de passe incorrect'); }
        Rate::clear($key);
        self::noteLogin(Store::tenantCode(), $a);
        return self::openSession(Tenants::normCode($code), $a);
    }
    /** Retrouve l'utilisateur d'une session et positionne la boutique correspondante (refuse un client suspendu ou à licence expirée). */
    public static function resume($token)
    {
        if (!$token) throw httpErr_('Session expirée : reconnectez-vous', 'AUTH');
        $s = Db::one('SELECT code, agent_id, expires FROM ' . Db::q(Db::t('sessions')) . ' WHERE token = ?', [(string) $token]);
        if (!$s || (int) $s['expires'] < time() + Dates::$offset) throw httpErr_('Session expirée : reconnectez-vous', 'AUTH');
        $code = (string) $s['code'];
        if ($code === '' && Tenants::multi()) $code = Cfg::CODE_EDITEUR;
        Tenants::use_($code);
        $a = Agents::get($s['agent_id']);
        if (!$a || $a['actif'] !== '1') throw httpErr_('Compte désactivé', 'AUTH');
        self::touch(Store::tenantCode(), $a['id'], false);
        return $a;
    }
    public static function logout($token) { if ($token) Db::run('DELETE FROM ' . Db::q(Db::t('sessions')) . ' WHERE token = ?', [(string) $token]); return true; }
    public static function openSession($code, $agent)
    {
        $token = bin2hex(random_bytes(24));
        Db::run('DELETE FROM ' . Db::q(Db::t('sessions')) . ' WHERE expires < ?', [time() + Dates::$offset]);
        Db::run('INSERT INTO ' . Db::q(Db::t('sessions')) . ' (token, code, agent_id, expires) VALUES (?,?,?,?)', [$token, (string) $code, $agent['id'], time() + Dates::$offset + Cfg::SESSION_SECONDS]);
        return ['token' => $token, 'user' => Agents::publicAgent($agent)];
    }

    private static function iso($ts) { return gmdate('Y-m-d\TH:i:s\Z', $ts); }
    private static function journalAdd($code, $agent)
    {
        $t = Db::q(Db::t('journal'));
        Db::run('INSERT INTO ' . $t . ' (ts, code, nom, role) VALUES (?,?,?,?)', [self::iso(time() + Dates::$offset), (string) $code, mb_substr((string) ($agent['nom'] ?? ''), 0, 40, 'UTF-8'), (string) ($agent['role'] ?? '')]);
        Db::run('DELETE FROM ' . $t . ' WHERE seq <= (SELECT seq FROM (SELECT seq FROM ' . $t . ' ORDER BY seq DESC LIMIT 1 OFFSET 59) x)');
    }
    public static function journalSupport($code, $user, $cible)
    {
        try { self::journalAdd($code, ['nom' => 'Support → ' . ($cible && isset($cible['nom']) ? $cible['nom'] : ($user && isset($user['nom']) ? $user['nom'] : 'éditeur')), 'role' => 'support']); } catch (Throwable $e) { /* facultatif */ }
    }
    public static function journal()
    {
        $rows = Db::all('SELECT ts, code, nom, role FROM ' . Db::q(Db::t('journal')) . ' ORDER BY seq DESC LIMIT 60');
        return array_map(function ($r) { return [$r['ts'], $r['code'], $r['nom'], $r['role']]; }, $rows);
    }
    public static function noteLogin($code, $agent)
    {
        try {
            $now = self::iso(time() + Dates::$offset); $t = Db::q(Db::t('presence')); $tid = Store::tenantId();
            $r = Db::one('SELECT derniere, n FROM ' . $t . ' WHERE tenant_id = ? AND agent_id = ?', [$tid, $agent['id']]);
            if ($r) Db::run('UPDATE ' . $t . ' SET precedente = ?, derniere = ?, n = ?, vu = ? WHERE tenant_id = ? AND agent_id = ?', [(string) $r['derniere'], $now, (int) $r['n'] + 1, time() + Dates::$offset, $tid, $agent['id']]);
            else Db::run('INSERT INTO ' . $t . ' (tenant_id, agent_id, vu, derniere, precedente, n) VALUES (?,?,?,?,?,1)', [$tid, $agent['id'], time() + Dates::$offset, $now, '']);
            self::journalAdd($code, $agent);
        } catch (Throwable $e) { /* présence facultative */ }
    }
    public static function touch($code, $agentId, $force)
    {
        try {
            $t = Db::q(Db::t('presence')); $tid = Store::tenantId(); $now = time() + Dates::$offset;
            $r = Db::one('SELECT vu FROM ' . $t . ' WHERE tenant_id = ? AND agent_id = ?', [$tid, $agentId]);
            if ($r && !$force && $now - (int) $r['vu'] < 60) return;     // au plus une écriture par minute et par personne
            if ($r) Db::run('UPDATE ' . $t . ' SET vu = ? WHERE tenant_id = ? AND agent_id = ?', [$now, $tid, $agentId]);
            else Db::run('INSERT INTO ' . $t . ' (tenant_id, agent_id, vu, derniere, precedente, n) VALUES (?,?,?,?,?,0)', [$tid, $agentId, $now, '', '']);
        } catch (Throwable $e) { /* facultatif */ }
    }
    public static function activity()
    {
        $tid = Store::tenantId(); $now = time() + Dates::$offset; $pres = [];
        foreach (Db::all('SELECT agent_id, vu, derniere, precedente, n FROM ' . Db::q(Db::t('presence')) . ' WHERE tenant_id = ?', [$tid]) as $p) $pres[$p['agent_id']] = $p;
        $out = [];
        foreach (Store::readTable('Agents') as $a) {
            if ($a['actif'] !== '1' || $a['type'] === 'vehicule') continue;
            $p = isset($pres[$a['id']]) ? $pres[$a['id']] : null; $seen = $p ? (int) $p['vu'] : 0;
            $out[] = ['id' => $a['id'], 'nom' => $a['nom'], 'role' => $a['role'], 'contrat' => $a['contrat'], 'email' => $a['email'], 'en_ligne' => $seen > 0 && $now - $seen < Cfg::ONLINE_SECONDS,
                'vu' => $seen ? self::iso($seen) : '', 'derniere' => $p ? (string) $p['derniere'] : '', 'precedente' => $p ? (string) $p['precedente'] : '', 'n' => $p ? (int) $p['n'] : 0];
        }
        usort($out, function ($x, $y) {
            if ($x['en_ligne'] !== $y['en_ligne']) return $x['en_ligne'] ? -1 : 1;
            if ($x['derniere'] !== $y['derniere']) return $x['derniere'] < $y['derniere'] ? 1 : -1;
            return strcasecmp($x['nom'], $y['nom']);
        });
        return $out;
    }
}
