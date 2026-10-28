<?php
/** Clients de la boutique : fiches, crédit (solde dû) et versements (port de serveur/Clientele.gs). */
class Clientele
{
    private static function typed($c) { $o = $c; $o['solde'] = num_($c['solde']); return $o; }
    public static function liste($u, $o)
    {
        $o = $o ?: []; $rows = Store::readTable('Clientele');
        if (!empty($o['q'])) { $q = mb_strtolower((string) $o['q'], 'UTF-8'); $rows = array_filter($rows, function ($c) use ($q) { return mb_strpos(mb_strtolower($c['nom'] . ' ' . $c['tel'], 'UTF-8'), $q) !== false; }); }
        if (!empty($o['avec_dette'])) $rows = array_filter($rows, function ($c) { return num_($c['solde']) > 0; });
        $rows = array_values($rows); usort($rows, function ($a, $b) { return strcmp(fold_($a['nom']), fold_($b['nom'])); });
        return array_map(['Clientele', 'typed'], array_slice($rows, 0, 600));
    }
    public static function save($u, $o)
    {
        $o = $o ?: []; $nom = clip_(g_($o, 'nom'), 80); if (mb_strlen($nom, 'UTF-8') < 2) throw httpErr_('Nom du client obligatoire');
        $rows = Store::readTable('Clientele'); $c = null;
        if (!empty($o['id'])) { foreach ($rows as $x) if ($x['id'] === $o['id']) $c = $x; if (!$c) throw httpErr_('Client introuvable'); }
        $tel = clip_(g_($o, 'tel'), 30);
        if ($tel !== '') foreach ($rows as $x) if ($x['tel'] !== '' && preg_replace('/\s/', '', $x['tel']) === preg_replace('/\s/', '', $tel) && (!$c || $x['id'] !== $c['id'])) throw httpErr_('Un client avec ce téléphone existe déjà');
        $n = $c ?: ['id' => newId_('K'), 'solde' => '0', 'cree_le' => Dates::today()];
        $n['nom'] = $nom; $n['tel'] = $tel; $n['adresse'] = clip_(g_($o, 'adresse'), 200); $n['wilaya'] = clip_(g_($o, 'wilaya'), 40); $n['note'] = clip_(g_($o, 'note'), 300);
        Store::upsert('Clientele', $n); return self::typed($n);
    }
    public static function supprimer($u, $id)
    {
        $c = null; foreach (Store::readTable('Clientele') as $x) if ($x['id'] === $id) $c = $x; if (!$c) throw httpErr_('Client introuvable');
        if (num_($c['solde']) > 0) throw httpErr_('Ce client a une dette de ' . num_($c['solde']) . ' : encaissez-la avant de le supprimer');
        Store::remove('Clientele', $id); return ['supprime' => $id];
    }
    public static function fiche($u, $id)
    {
        $c = null; foreach (Store::readTable('Clientele') as $x) if ($x['id'] === $id) $c = $x; if (!$c) throw httpErr_('Client introuvable');
        $du = Dates::addDays(Dates::today(), -365);
        $ventes = array_values(array_filter(Store::since('Ventes', $du), function ($v) use ($id) { return $v['client_id'] === $id; }));
        $ventes = array_map(function ($v) use ($u) { return Ventes::typed($v, $u); }, array_slice(array_reverse($ventes), 0, 100));
        $paiements = array_values(array_filter(Store::since('Paiements', $du), function ($p) use ($id) { return $p['client_id'] === $id; }));
        $paiements = array_map(function ($p) { $p['montant'] = num_($p['montant']); return $p; }, array_reverse($paiements));
        $tot = 0; foreach ($ventes as $v) if ($v['statut'] !== 'annulee') $tot += $v['total'];
        return ['client' => self::typed($c), 'ventes' => $ventes, 'paiements' => $paiements, 'total_achats' => round2_($tot)];
    }
    // Encaissement d'une dette : le solde baisse et les ventes à crédit les plus anciennes sont soldées d'abord.
    public static function versement($u, $o)
    {
        $o = $o ?: []; $m = round2_(num_(g_($o, 'montant'))); if (!($m > 0)) throw httpErr_('Montant invalide');
        $c = null; foreach (Store::readTable('Clientele') as $x) if ($x['id'] === g_($o, 'client_id')) $c = $x; if (!$c) throw httpErr_('Client introuvable');
        if ($m > num_($c['solde'])) throw httpErr_('Le versement dépasse la dette (' . num_($c['solde']) . ')');
        $mode = in_array(g_($o, 'mode'), ['especes', 'carte', 'ccp'], true) ? $o['mode'] : 'especes'; $reste = $m; $maj = [];
        foreach (Store::since('Ventes', Dates::addDays(Dates::today(), -365)) as $v) {
            if ($v['client_id'] !== $c['id'] || $v['statut'] !== 'credit' || $reste <= 0) continue;
            $du = round2_(num_($v['total']) - num_($v['paye'])); $pris = min($du, $reste);
            $v['paye'] = str_(round2_(num_($v['paye']) + $pris)); if (num_($v['paye']) >= num_($v['total'])) $v['statut'] = 'payee'; $reste = round2_($reste - $pris); $maj[] = $v;
        }
        Store::upsertMany('Ventes', $maj);
        $c['solde'] = str_(round2_(num_($c['solde']) - $m)); Store::upsert('Clientele', $c);
        Store::append('Paiements', ['id' => newId_('R'), 'date' => Dates::now(), 'jour' => Dates::today(), 'client_id' => $c['id'], 'client_nom' => $c['nom'], 'vente_id' => '', 'montant' => str_($m), 'mode' => $mode, 'agent_nom' => $u['nom'], 'note' => clip_(g_($o, 'note'), 200) ?: 'Versement']);
        return self::typed($c);
    }
}
