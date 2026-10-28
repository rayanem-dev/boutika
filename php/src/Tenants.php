<?php
/**
 * Plusieurs boutiques sur une même installation (port de serveur/Tenants.gs, brique comptespreme) : chaque boutique est un espace de données
 * séparé (tenant_id) ; l'annuaire (table tenants) donne pour un code entreprise le statut et la fin de licence.
 * L'espace n°1 est celui de l'éditeur (compte suprême) ; sans client, tout fonctionne comme une boutique seule (pas de code).
 */
class Tenants
{
    const STATUTS = ['essai', 'actif', 'suspendu'];

    public static function normCode($c) { return preg_replace('/[^A-Z0-9_-]/', '', strtoupper(str_($c))); }
    public static function validCode($c) { return (bool) preg_match('/^[A-Z0-9][A-Z0-9_-]{1,19}$/', $c) && $c !== Cfg::CODE_EDITEUR; }

    private static function tbl() { return Db::q(Db::t('tenants')); }
    public static function list_() { return Db::all('SELECT * FROM ' . self::tbl() . ' ORDER BY id ASC'); }
    public static function clientsRows() { return Db::all('SELECT * FROM ' . self::tbl() . " WHERE principal = '0' ORDER BY id ASC"); }
    public static function find($code) { $code = (string) $code; return $code === '' ? null : Db::one('SELECT * FROM ' . self::tbl() . ' WHERE code = ?', [$code]); }
    public static function master() { return Db::one('SELECT * FROM ' . self::tbl() . ' WHERE id = 1'); }
    public static function hasRegistry() { return (bool) Db::one('SELECT 1 AS x FROM ' . self::tbl() . " WHERE principal = '0'"); }
    public static function multi() { return self::hasRegistry(); }

    // Limite les essais de codes inconnus (évite de deviner les codes des autres clients).
    private static function failedCode()
    {
        if (Rate::count('CODE_FAILS') >= 60) throw httpErr_('Trop de codes incorrects, réessayez dans 10 minutes');
        Rate::hit('CODE_FAILS', 600);
        throw httpErr_('Code entreprise inconnu');
    }
    private static function frDate($iso) { return implode('/', array_reverse(explode('-', $iso))); }
    private static function checkLicense($c)
    {
        if ($c['statut'] === 'suspendu') throw httpErr_("Accès suspendu : contactez l'éditeur ou votre administrateur", 'SUSPENDU');
        if ($c['fin_licence'] !== '' && $c['fin_licence'] < Dates::today()) throw httpErr_('Licence expirée le ' . self::frDate($c['fin_licence']) . " : contactez l'éditeur", 'SUSPENDU');
    }
    /** Positionne la boutique courante. Sans client : espace de l'éditeur (comportement d'une boutique seule). */
    public static function use_($code)
    {
        $code = self::normCode($code);
        Store::setTenant(1, '');
        if ($code === Cfg::CODE_EDITEUR) return ['code' => $code, 'nom' => 'Administration', 'master' => true];
        if (!self::hasRegistry()) return ['code' => '', 'nom' => '', 'master' => true];
        if ($code === '') throw httpErr_('Code entreprise requis');
        $c = self::find($code);
        if (!$c) self::failedCode();
        self::checkLicense($c);
        Store::setTenant($c['principal'] === '1' ? 1 : (int) $c['id'], $c['code']);
        return $c;
    }

    private static function ownerEmails() { return array_values(array_filter(preg_split('/[\s,;]+/', strtolower(Kv::get('OWNER_EMAILS'))))); }
    // Éditeur : administrateur de l'espace n°1 (restreint à OWNER_EMAILS s'il est renseigné).
    public static function isOwner($user)
    {
        if (!$user || $user['role'] !== 'admin' || !Store::isMaster()) return false;
        $o = self::ownerEmails();
        return !$o || in_array(strtolower($user['email']), $o, true);
    }
    public static function requireOwner($user) { if (!self::isOwner($user)) throw httpErr_("Réservé à l'éditeur", 'FORBIDDEN'); }
    public static function lien($code) { return Cfg::shellUrl() . '?c=' . $code; }
    public static function view($c)
    {
        return ['code' => $c['code'], 'nom' => $c['nom'], 'statut' => $c['statut'], 'fin_licence' => $c['fin_licence'], 'contact' => $c['contact'], 'exec_url' => $c['exec_url'], 'note' => $c['note'], 'cree_le' => $c['cree_le'],
            'principal' => $c['principal'] === '1', 'vitrine' => $c['vitrine'] === '1', 'lien' => self::lien($c['code']), 'classeur' => ''];
    }
    public static function clients($user)
    {
        self::requireOwner($user);
        return ['clients' => array_map(['Tenants', 'view'], self::clientsRows()), 'base' => Cfg::shellUrl()];
    }
    // L'espace de l'éditeur devient une entrée de l'annuaire dès qu'un premier client est créé.
    private static function ensureMasterRow()
    {
        $m = self::master(); if (!$m || $m['code'] !== '') return;
        $p = Store::withMaster(function () { return Params::get(); });
        $code = substr(self::normCode($p['prestataire_nom']), 0, 14);
        if (!self::validCode($code) || self::find($code)) $code = 'PRINCIPAL';
        Db::run('UPDATE ' . self::tbl() . ' SET code = ?, nom = ?, note = ? WHERE id = 1', [$code, $p['prestataire_nom'] ?: 'Espace principal', 'Espace principal (annuaire)']);
    }

    public static function create($user, $o)
    {
        self::requireOwner($user); $o = $o ?: [];
        $code = self::normCode(g_($o, 'code')); $nom = trim(str_(g_($o, 'nom'))); $email = strtolower(trim(str_(g_($o, 'admin_email'))));
        if (!self::validCode($code)) throw httpErr_('Code : 2 à 20 caractères (lettres, chiffres, - ou _)');
        if ($nom === '') throw httpErr_('Nom de la société obligatoire');
        if (!validEmail_($email)) throw httpErr_("E-mail de l'administrateur invalide");
        $fin = (string) (g_($o, 'fin_licence') ?: '');
        if ($fin !== '' && !Dates::valid($fin)) throw httpErr_('Fin de licence : AAAA-MM-JJ');
        self::ensureMasterRow();
        if (self::find($code)) throw httpErr_('Ce code existe déjà');
        $statut = g_($o, 'statut') === 'essai' ? 'essai' : 'actif';
        Db::run('INSERT INTO ' . self::tbl() . " (code, nom, statut, fin_licence, contact, exec_url, cree_le, note, vitrine, principal) VALUES (?,?,?,?,?,?,?,?,?,'0')",
            [$code, $nom, $statut, $fin, trim(str_(g_($o, 'contact'))), '', Dates::today(), '', '0']);
        $id = (int) Db::one('SELECT id FROM ' . self::tbl() . ' WHERE code = ?', [$code])['id'];
        $password = (string) (g_($o, 'admin_password') ?: ''); if ($password === '') $password = Agents::genPassword();
        $keep = [Store::tenantId(), Store::tenantCode()];
        Store::setTenant($id, $code);
        try {
            Agents::ensureAdmin($email, $password, trim(str_(g_($o, 'admin_nom'))) ?: 'Gestionnaire ' . $nom);
            Params::set(['prestataire_nom' => $nom]);
        } finally { Store::setTenant($keep[0], $keep[1]); }
        $row = self::find($code); $url = self::lien($code);
        return ['client' => self::view($row), 'admin' => ['email' => $email, 'password' => $password],
            'message' => "Bonjour,\nVotre espace Boutika « $nom » est prêt.\nLien : $url\nCode entreprise : $code\nIdentifiant : $email\nMot de passe provisoire : $password\n(à changer à la première connexion)"];
    }

    // Entreprises affichées sur la page d'accueil (« Ils nous font confiance ») : celles dont la case « vitrine » est cochée.
    public static function vitrine()
    {
        $out = [];
        foreach (self::clientsRows() as $c) if ($c['vitrine'] === '1' && $c['statut'] !== 'suspendu') $out[] = ['code' => $c['code'], 'nom' => $c['nom']];
        usort($out, function ($a, $b) { return strcmp($a['nom'], $b['nom']); });
        return $out;
    }
    public static function resolve($code)
    {
        $code = self::normCode($code);
        if (!self::hasRegistry()) return ['nom' => '', 'exec_url' => ''];
        if ($code === '') throw httpErr_('Code entreprise requis');
        $c = self::find($code); if (!$c) self::failedCode();
        self::checkLicense($c);
        return ['nom' => $c['nom'], 'exec_url' => $c['exec_url']];
    }
    private static function inClient($c, callable $fn)
    {
        $keep = [Store::tenantId(), Store::tenantCode()];
        try { Store::setTenant($c['principal'] === '1' ? 1 : (int) $c['id'], $c['principal'] === '1' ? '' : $c['code']); return $fn(); } finally { Store::setTenant($keep[0], $keep[1]); }
    }
    private static function mustFind($code) { $c = self::find(self::normCode($code)); if (!$c || $c['principal'] === '1') throw httpErr_('Client introuvable'); return $c; }
    public static function test($user, $code)
    {
        self::requireOwner($user);
        $c = self::find(self::normCode($code)); if (!$c) throw httpErr_('Client introuvable');
        return self::inClient($c, function () use ($c) {
            $ag = Agents::all();
            return ['ok' => true, 'classeur' => 'Boutika — ' . $c['nom'] . ' (' . ($c['code'] ?: 'principal') . ')', 'onglets' => Store::countTables(),
                'agents' => count(array_filter($ag, function ($a) { return $a['role'] !== 'admin'; })), 'administrateurs' => count(array_filter($ag, function ($a) { return $a['role'] === 'admin'; })), 'adresse' => $c['exec_url'] !== '' ? 'dédiée' : 'déploiement commun'];
        });
    }
    public static function update($user, $code, $patch)
    {
        self::requireOwner($user); $patch = $patch ?: [];
        $c = self::find(self::normCode($code)); if (!$c) throw httpErr_('Client introuvable');
        if (array_key_exists('statut', $patch)) {
            if (!in_array($patch['statut'], self::STATUTS, true)) throw httpErr_('Statut invalide');
            if ($c['principal'] === '1' && $patch['statut'] === 'suspendu') throw httpErr_("Le classeur principal (annuaire, éditeur) ne peut pas être suspendu");
            $c['statut'] = $patch['statut'];
        }
        if (array_key_exists('fin_licence', $patch)) {
            if ($patch['fin_licence'] && !Dates::valid($patch['fin_licence'])) throw httpErr_('Fin de licence : AAAA-MM-JJ');
            $c['fin_licence'] = (string) $patch['fin_licence'];
        }
        if (!empty($patch['exec_url']) && !preg_match('#^https://\S+$#', trim($patch['exec_url']))) throw httpErr_('Adresse dédiée : https://…');
        if (array_key_exists('vitrine', $patch)) $c['vitrine'] = ($patch['vitrine'] === true || $patch['vitrine'] === '1' || $patch['vitrine'] === 1) ? '1' : '0';
        foreach (['nom', 'contact', 'note', 'exec_url'] as $k) if (array_key_exists($k, $patch)) $c[$k] = trim(str_($patch[$k]));
        Db::run('UPDATE ' . self::tbl() . ' SET nom = ?, statut = ?, fin_licence = ?, contact = ?, exec_url = ?, note = ?, vitrine = ? WHERE id = ?', [$c['nom'], $c['statut'], $c['fin_licence'], $c['contact'], $c['exec_url'], $c['note'], $c['vitrine'], (int) $c['id']]);
        return self::view($c);
    }
    // Éditeur : l'activité de toutes les entreprises (l'espace principal puis chaque client) : qui est en ligne, dernières connexions.
    public static function activityAll($user)
    {
        self::requireOwner($user); $out = [];
        foreach (self::list_() as $c) {
            $principal = $c['principal'] === '1';
            $item = ['code' => $principal ? '' : $c['code'], 'nom' => $c['nom'] ?: ($principal ? 'Espace principal' : $c['code']), 'statut' => $c['statut'] ?: 'actif', 'fin_licence' => $c['fin_licence'], 'principal' => $principal, 'gens' => [], 'erreur' => ''];
            try { $item['gens'] = self::inClient($c, function () { return Auth::activity(); }); } catch (Throwable $e) { $item['erreur'] = $e->getMessage(); }
            if ($principal) { $item['nom'] = Store::withMaster(function () { return Params::get()['prestataire_nom']; }) ?: 'Espace principal'; }
            $out[] = $item;
        }
        return $out;
    }
    public static function admins($user, $code)
    {
        self::requireOwner($user);
        return self::inClient(self::mustFind($code), function () {
            $r = []; foreach (Agents::all() as $a) if ($a['role'] === 'admin') $r[] = ['id' => $a['id'], 'nom' => $a['nom'], 'email' => $a['email'], 'actif' => $a['actif']]; return $r;
        });
    }
    // Modifie l'e-mail / le nom / le mot de passe d'un administrateur du client. reinit : un mot de passe provisoire est généré.
    public static function adminUpdate($user, $code, $o)
    {
        self::requireOwner($user); $o = $o ?: [];
        return self::inClient(self::mustFind($code), function () use ($o) {
            $a = null; foreach (Agents::all() as $x) if ($x['role'] === 'admin' && $x['id'] === g_($o, 'id')) $a = $x;
            if (!$a) throw httpErr_('Administrateur introuvable');
            $pseudo = ['role' => 'admin', 'id' => ''];
            $data = [];
            if (array_key_exists('email', $o) && strtolower(trim(str_($o['email']))) !== $a['email']) $data['email'] = $o['email'];
            if (array_key_exists('nom', $o) && trim(str_($o['nom'])) !== '' && trim(str_($o['nom'])) !== $a['nom']) $data['nom'] = $o['nom'];
            if ($data) Agents::update($pseudo, $a['id'], $data);
            $password = '';
            if (!empty($o['reinit']) || (string) (g_($o, 'password') ?: '') !== '') { $password = (string) (g_($o, 'password') ?: '') ?: Agents::genPassword(); Agents::setPassword($pseudo, $a['id'], $password); }
            $b = Agents::get($a['id']);
            return ['id' => $b['id'], 'nom' => $b['nom'], 'email' => $b['email'], 'password' => $password];
        });
    }
    // Suppression : l'annuaire perd la ligne et toutes les données du client sont effacées. L'espace principal ne se supprime pas.
    public static function remove($user, $code, $confirm)
    {
        self::requireOwner($user);
        $c = self::find(self::normCode($code)); if (!$c) throw httpErr_('Client introuvable');
        if ($c['principal'] === '1') throw httpErr_("Le classeur principal (annuaire, éditeur) ne peut pas être supprimé");
        if (self::normCode($confirm) !== $c['code']) throw httpErr_('Confirmation incorrecte : tapez le code du client (' . $c['code'] . ')');
        Store::purgeTenant((int) $c['id']);
        Db::run('DELETE FROM ' . self::tbl() . ' WHERE id = ?', [(int) $c['id']]);
        return ['supprime' => $c['code']];
    }
    // Accès direct à l'espace d'un client (support) : session de son administrateur, ou de l'utilisateur choisi, sans mot de passe.
    public static function access($user, $code, $userId)
    {
        self::requireOwner($user);
        $c = self::mustFind($code);
        self::checkLicense($c);
        $cible = self::inClient($c, function () use ($userId) {
            foreach (Agents::all() as $a) { if ($a['actif'] !== '1' || $a['type'] === 'vehicule') continue; if ($userId ? $a['id'] === $userId : $a['role'] === 'admin') return $a; }
            return null;
        });
        if (!$cible) throw httpErr_($userId ? 'Utilisateur introuvable' : 'Aucun administrateur actif dans ce classeur');
        Auth::journalSupport($c['code'], $user, $cible);
        return array_merge(['code' => $c['code'], 'societe' => $c['nom'], 'statut' => $c['statut']], Auth::openSession($c['code'], $cible));
    }
    // Utilisateurs actifs d'un client (pour se connecter à leur place).
    public static function users($user, $code)
    {
        self::requireOwner($user); $ordre = ['admin' => 1, 'chef' => 2, 'agent' => 3, 'livreur' => 4, 'client' => 5];
        return self::inClient(self::mustFind($code), function () use ($ordre) {
            $r = [];
            foreach (Agents::all() as $a) if ($a['actif'] === '1' && $a['type'] !== 'vehicule') $r[] = ['id' => $a['id'], 'nom' => $a['nom'], 'role' => $a['role'], 'contrat' => $a['contrat'], 'email' => $a['email']];
            usort($r, function ($x, $y) use ($ordre) { $d = ($ordre[$x['role']] ?? 9) - ($ordre[$y['role']] ?? 9); return $d ?: strcmp(fold_($x['nom']), fold_($y['nom'])); });
            return $r;
        });
    }
    // Contact de l'éditeur, montré aux clients (onglet « À propos »).
    public static function contact() { return ['nom' => Kv::get('EDITEUR_NOM') ?: Cfg::EDITEUR, 'email' => Kv::get('EDITEUR_EMAIL'), 'tel' => Kv::get('EDITEUR_TEL')]; }
    public static function setContact($user, $o)
    {
        self::requireOwner($user); $o = $o ?: []; $email = trim(str_(g_($o, 'email')));
        if ($email !== '' && !validEmail_($email)) throw httpErr_('E-mail invalide');
        Kv::set('EDITEUR_NOM', trim(str_(g_($o, 'nom')))); Kv::set('EDITEUR_EMAIL', $email); Kv::set('EDITEUR_TEL', trim(str_(g_($o, 'tel'))));
        return self::contact();
    }
    // « À propos » pour les utilisateurs d'un client : licence et contact de l'éditeur.
    public static function apropos($user)
    {
        $code = Store::tenantCode(); $c = $code !== '' ? self::find($code) : null; $lic = ['statut' => 'actif', 'fin' => '', 'jours' => null, 'illimitee' => true];
        if ($c) {
            $lic = ['statut' => $c['statut'], 'fin' => $c['fin_licence'], 'jours' => null, 'illimitee' => $c['fin_licence'] === ''];
            if ($c['fin_licence'] !== '') $lic['jours'] = Dates::diffDays($c['fin_licence'], Dates::today());
        }
        return ['societe' => $c ? $c['nom'] : Params::get()['prestataire_nom'], 'code' => $code, 'licence' => $lic, 'editeur' => self::contact(), 'version' => Cfg::VERSION, 'copyright' => Cfg::COPYRIGHT];
    }
    // Commentaire d'un utilisateur envoyé par e-mail à l'éditeur (réponse directe possible : « reply-to »).
    public static function commentaire($user, $o)
    {
        $o = $o ?: []; $sujet = clip_(g_($o, 'sujet'), 120); $message = mb_substr(trim(str_(g_($o, 'message'))), 0, 4000, 'UTF-8');
        if (mb_strlen($message, 'UTF-8') < 5) throw httpErr_('Écrivez votre commentaire');
        $key = 'CMT_' . Store::tenantCode() . '_' . $user['id'];
        if (Rate::count($key) >= 5) throw httpErr_('Trop de messages : réessayez dans une heure');
        $to = self::contact()['email'] ?: (self::ownerEmails()[0] ?? '');
        if ($to === '') throw httpErr_("L'éditeur n'a pas encore indiqué son adresse e-mail : contactez-le directement");
        $c = Store::tenantCode() !== '' ? self::find(Store::tenantCode()) : null;
        Mail::send(['to' => $to, 'replyTo' => $user['email'], 'subject' => '[Boutika] ' . ($c ? $c['nom'] : 'Client') . ' — ' . ($sujet ?: 'Commentaire'),
            'body' => $message . "\n\n— " . $user['nom'] . ' <' . $user['email'] . ">\nSociété : " . ($c ? $c['nom'] . ' (' . $c['code'] . ')' : Params::get()['prestataire_nom']) . "\nVersion : " . Cfg::VERSION]);
        Rate::hit($key, 3600);
        return ['envoye' => true];
    }
    // Envoi du message de bienvenue (lien, code, mot de passe provisoire) par e-mail, depuis le compte de l'éditeur.
    public static function envoyerMessage($user, $to, $message, $nom)
    {
        self::requireOwner($user); $to = strtolower(trim(str_($to)));
        if (!validEmail_($to)) throw httpErr_('Adresse e-mail invalide');
        $message = trim(str_($message)); $len = mb_strlen($message, 'UTF-8');
        if ($len < 10 || $len > 3000) throw httpErr_('Message vide ou trop long');
        $reply = self::contact()['email'];
        Mail::send(['to' => $to, 'replyTo' => $reply ?: null, 'cta' => ['label' => 'Ouvrir Boutika', 'url' => Cfg::shellUrl()], 'subject' => 'Votre espace Boutika' . ($nom ? ' — ' . mb_substr(str_($nom), 0, 80, 'UTF-8') : ''), 'body' => $message]);
        return ['envoye' => true, 'to' => $to];
    }
}
