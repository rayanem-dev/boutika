<?php
/** Utilisateurs d'une boutique (port de serveur/Agents.gs). Mots de passe : empreinte bcrypt, jamais en clair. */
class Agents
{
    const ROLES = ['admin', 'chef', 'agent', 'livreur'];
    public static function hash($password) { return password_hash($password, PASSWORD_BCRYPT, ['cost' => 10]); }
    public static function publicAgent($a) { return ['id' => $a['id'], 'nom' => $a['nom'], 'email' => $a['email'], 'role' => $a['role'], 'contrat' => $a['contrat'], 'tel' => $a['tel'], 'actif' => $a['actif']]; }
    public static function all() { return Store::readTable('Agents'); }
    public static function get($id) { foreach (self::all() as $a) if ($a['id'] === $id) return $a; return null; }
    public static function byEmail($email) { $email = email_($email); foreach (self::all() as $a) if ($a['email'] === $email) return $a; return null; }
    public static function genPassword() { return substr(bin2hex(random_bytes(8)), 0, 10); }
    private static function checkPassword($p) { if (mb_strlen((string) $p, 'UTF-8') < 8) throw httpErr_('Mot de passe : 8 caractères minimum'); }
    private static function actifsAdmins() { return count(array_filter(self::all(), function ($x) { return $x['role'] === 'admin' && $x['actif'] === '1'; })); }

    public static function create($user, $o)
    {
        $o = $o ?: []; $email = email_(g_($o, 'email')); $nom = clip_(g_($o, 'nom'), 80); $role = g_($o, 'role') ?: 'agent';
        if (mb_strlen($nom, 'UTF-8') < 2) throw httpErr_('Nom obligatoire');
        if (!validEmail_($email)) throw httpErr_('Email invalide');
        if (!in_array($role, self::ROLES, true)) throw httpErr_('Profil invalide');
        if ($role === 'admin' && $user && $user['role'] !== 'admin') throw httpErr_('Seul un gérant peut créer un gérant', 'FORBIDDEN');
        if (self::byEmail($email)) throw httpErr_('Cet email est déjà utilisé');
        $password = (string) (g_($o, 'password') ?: ''); if ($password === '') $password = self::genPassword(); self::checkPassword($password);
        $a = ['id' => newId_('A'), 'nom' => $nom, 'email' => $email, 'hash' => self::hash($password), 'role' => $role, 'actif' => '1', 'type' => 'personne', 'contrat' => clip_(g_($o, 'contrat'), 40), 'tel' => clip_(g_($o, 'tel'), 30), 'cree_le' => Dates::today()];
        Store::append('Agents', $a);
        return ['agent' => self::publicAgent($a), 'password' => $password];
    }
    public static function ensureAdmin($email, $password, $nom)
    {
        $a = self::byEmail($email);
        if ($a) { $a['role'] = 'admin'; $a['actif'] = '1'; $a['hash'] = self::hash($password); if ($nom) $a['nom'] = $nom; Store::upsert('Agents', $a); return $a; }
        return self::create(null, ['nom' => $nom ?: 'Gérant', 'email' => $email, 'password' => $password, 'role' => 'admin'])['agent'];
    }
    public static function update($user, $id, $data)
    {
        $data = $data ?: []; $a = self::get($id); if (!$a) throw httpErr_('Utilisateur introuvable');
        if (array_key_exists('email', $data)) {
            $e = email_($data['email']); if (!validEmail_($e)) throw httpErr_('Email invalide');
            $other = self::byEmail($e); if ($other && $other['id'] !== $a['id']) throw httpErr_('Cet email est déjà utilisé'); $a['email'] = $e;
        }
        if (array_key_exists('nom', $data)) { $n = clip_($data['nom'], 80); if (mb_strlen($n, 'UTF-8') < 2) throw httpErr_('Nom obligatoire'); $a['nom'] = $n; }
        if (array_key_exists('role', $data)) {
            if (!in_array($data['role'], self::ROLES, true)) throw httpErr_('Profil invalide');
            if ($a['role'] === 'admin' && $data['role'] !== 'admin' && self::actifsAdmins() < 2) throw httpErr_('Il doit rester au moins un gérant actif');
            $a['role'] = $data['role'];
        }
        if (array_key_exists('actif', $data)) {
            $on = bool_($data['actif']);
            if (!$on && $a['role'] === 'admin' && self::actifsAdmins() < 2) throw httpErr_('Il doit rester au moins un gérant actif');
            if (!$on && $user && isset($user['id']) && $user['id'] === $a['id']) throw httpErr_('Vous ne pouvez pas désactiver votre propre compte');
            $a['actif'] = $on ? '1' : '0';
        }
        if (array_key_exists('contrat', $data)) $a['contrat'] = clip_($data['contrat'], 40);
        if (array_key_exists('tel', $data)) $a['tel'] = clip_($data['tel'], 30);
        Store::upsert('Agents', $a); return $a;
    }
    public static function setPassword($user, $id, $password)
    {
        $a = self::get($id); if (!$a) throw httpErr_('Utilisateur introuvable'); self::checkPassword($password);
        $a['hash'] = self::hash($password); Store::upsert('Agents', $a); return true;
    }
    public static function verify($a, $password)
    {
        if (!$a || $a['actif'] !== '1') return false;
        return password_verify((string) $password, $a['hash']);
    }
}
