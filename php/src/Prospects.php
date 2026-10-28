<?php
/** Demandes d'essai déposées depuis la page d'accueil (port de serveur/Prospects.gs). */
class Prospects
{
    const MAX_PAR_HEURE = 30;
    private static function tbl() { return Db::q(Db::t('prospects')); }
    private static function all() { return Db::all('SELECT * FROM ' . self::tbl() . ' ORDER BY date ASC, id ASC'); }
    private static function save($p)
    {
        $c = ['id', 'date', 'societe', 'nom', 'email', 'tel', 'message', 'statut', 'note', 'client'];
        if (Db::one('SELECT 1 AS x FROM ' . self::tbl() . ' WHERE id = ?', [$p['id']])) {
            $set = []; $args = []; foreach ($c as $k) { if ($k === 'id') continue; $set[] = Db::q($k) . ' = ?'; $args[] = (string) $p[$k]; }
            Db::run('UPDATE ' . self::tbl() . ' SET ' . implode(',', $set) . ' WHERE id = ?', array_merge($args, [$p['id']]));
        } else Db::run('INSERT INTO ' . self::tbl() . ' (' . implode(',', array_map(['Db', 'q'], $c)) . ') VALUES (?' . str_repeat(',?', count($c) - 1) . ')', array_map(function ($k) use ($p) { return (string) $p[$k]; }, $c));
    }
    // Dépôt public (aucune connexion) : champ piège, limite horaire, un seul dossier ouvert par e-mail.
    public static function soumettre($raw)
    {
        $raw = is_array($raw) ? $raw : [];
        if (clip_(g_($raw, 'site'), 50) !== '') return ['ok' => true];     // champ piège rempli (robot)
        $societe = clip_(g_($raw, 'societe'), 80); $email = strtolower(clip_(g_($raw, 'email'), 120));
        if (mb_strlen($societe, 'UTF-8') < 2) throw httpErr_('Indiquez le nom de votre société');
        if (!validEmail_($email)) throw httpErr_('Adresse e-mail invalide');
        if (Rate::count('PROSP_RL') >= self::MAX_PAR_HEURE) throw httpErr_('Trop de demandes pour le moment, réessayez plus tard');
        Rate::hit('PROSP_RL', 3600);
        $open = null; foreach (self::all() as $p) if ($p['email'] === $email && ($p['statut'] === 'nouveau' || $p['statut'] === 'contacté')) $open = $p;
        $data = ['societe' => $societe, 'nom' => clip_(g_($raw, 'nom'), 80), 'tel' => clip_(g_($raw, 'tel'), 30), 'message' => clip_(g_($raw, 'message'), 1000)];
        $isNew = !$open; $now = substr(Dates::now(), 0, 16);
        if ($open) { foreach ($data as $k => $v) if ($v !== '') $open[$k] = $v; $open['date'] = $now; self::save($open); }
        else self::save(['id' => newId_('P'), 'date' => $now, 'societe' => $societe, 'nom' => $data['nom'], 'email' => $email, 'tel' => $data['tel'], 'message' => $data['message'], 'statut' => 'nouveau', 'note' => '', 'client' => '']);
        if ($isNew) {
            try {
                $to = Store::withMaster(function () { return Tenants::contact()['email']; });
                if ($to) Mail::send(['to' => $to, 'replyTo' => $email, 'subject' => "[Boutika] Demande d'essai — " . $societe,
                    'body' => "Nouvelle demande d'essai\n\nSociété : $societe\nContact : " . $data['nom'] . " <$email>\nTéléphone : " . $data['tel'] . "\n\n" . $data['message'] . "\n\n(Console → Prospects pour créer l'essai.)"]);
            } catch (Throwable $e) { /* non notifié */ }
        }
        return ['ok' => true];
    }
    public static function list_($user)
    {
        Tenants::requireOwner($user); $r = self::all(); usort($r, function ($a, $b) { return $a['date'] < $b['date'] ? 1 : ($a['date'] > $b['date'] ? -1 : 0); }); return $r;
    }
    private static function mustGet($id) { foreach (self::all() as $p) if ($p['id'] === $id) return $p; throw httpErr_('Demande introuvable'); }
    public static function update($user, $id, $patch)
    {
        Tenants::requireOwner($user); $patch = $patch ?: []; $p = self::mustGet($id);
        if (array_key_exists('statut', $patch)) { if (!in_array($patch['statut'], ['nouveau', 'contacté', 'converti', 'rejeté'], true)) throw httpErr_('Statut invalide'); $p['statut'] = $patch['statut']; }
        if (array_key_exists('note', $patch)) $p['note'] = clip_($patch['note'], 500);
        self::save($p); return $p;
    }
    // Prospect -> client en essai (30 jours par défaut), avec message de bienvenue ; envoi facultatif par e-mail au prospect.
    public static function convertir($user, $id, $o)
    {
        Tenants::requireOwner($user); $o = $o ?: []; $p = self::mustGet($id);
        if ($p['statut'] === 'converti') throw httpErr_('Cette demande est déjà transformée en client (' . $p['client'] . ')');
        $jours = max(1, min(365, (int) num_(g_($o, 'jours')) ?: 30));
        $res = Tenants::create($user, ['code' => g_($o, 'code'), 'nom' => $p['societe'], 'admin_email' => $p['email'], 'admin_nom' => $p['nom'], 'contact' => $p['tel'], 'statut' => 'essai', 'fin_licence' => Dates::addDays(Dates::today(), $jours)]);
        $q = self::mustGet($id); $q['statut'] = 'converti'; $q['client'] = $res['client']['code']; self::save($q);
        $envoye = false;
        if (!empty($o['envoyer'])) {
            $reply = Tenants::contact()['email'];
            Mail::send(['to' => $p['email'], 'replyTo' => $reply ?: null, 'cta' => ['label' => 'Ouvrir Boutika', 'url' => Cfg::shellUrl()], 'subject' => 'Votre essai Boutika — ' . $p['societe'],
                'body' => $res['message'] . "\n\nEssai gratuit jusqu'au " . implode('/', array_reverse(explode('-', $res['client']['fin_licence']))) . '.']);
            $envoye = true;
        }
        return ['client' => $res['client'], 'admin' => $res['admin'], 'message' => $res['message'], 'envoye' => $envoye];
    }
}
