<?php
/** Stock : mouvements (journal), ajustements et inventaire, alertes (port de serveur/Stock.gs). */
class Stock
{
    private static function staff($u) { return $u && ($u['role'] === 'admin' || $u['role'] === 'chef'); }
    // Applique des variations de stock : items = [['produit' => ligne, 'delta', 'type', 'ref', 'note']] ; écrit le produit et une ligne du journal par variation.
    public static function appliquer($u, $items)
    {
        if (!$items) return;
        $now = Dates::now(); $jour = Dates::today(); $agent = $u ? $u['nom'] : 'système'; $mouvs = []; $prods = [];
        foreach ($items as $it) {
            $p = isset($prods[$it['produit']['id']]) ? $prods[$it['produit']['id']] : $it['produit'];
            $p['stock'] = str_(round3_(num_($p['stock']) + $it['delta'])); $prods[$p['id']] = $p;
            $mouvs[] = ['id' => newId_('M'), 'date' => $now, 'jour' => $jour, 'produit_id' => $p['id'], 'nom' => $p['nom'] . ($p['variante'] !== '' ? ' — ' . $p['variante'] : ''), 'type' => $it['type'], 'qte' => str_(round3_($it['delta'])), 'ref' => isset($it['ref']) ? $it['ref'] : '', 'agent_nom' => $agent, 'note' => clip_(isset($it['note']) ? $it['note'] : '', 200)];
        }
        Store::upsertMany('Produits', array_values($prods));
        Store::append('Mouvements', $mouvs);
    }
    // mode : « inventaire » (quantité comptée), « entree » (+), « perte » (−) ou « ajustement » (± relatif).
    public static function ajuster($u, $o)
    {
        $o = $o ?: []; $p = null; foreach (Store::readTable('Produits') as $x) if ($x['id'] === g_($o, 'produit_id')) $p = $x; if (!$p) throw httpErr_('Produit introuvable');
        $q = num_(g_($o, 'quantite')); $mode = g_($o, 'mode') ?: 'ajustement';
        if ($mode === 'inventaire') { if ($q < 0) throw httpErr_('Quantité invalide'); $delta = $q - num_($p['stock']); }
        elseif ($mode === 'perte') { if ($q <= 0) throw httpErr_('Quantité invalide'); $delta = -$q; }
        elseif ($mode === 'entree') { if ($q <= 0) throw httpErr_('Quantité invalide'); $delta = $q; }
        elseif ($mode === 'ajustement') $delta = $q;
        else throw httpErr_('Opération inconnue');
        if (!$delta) return ['produit_id' => $p['id'], 'stock' => num_($p['stock'])];
        if (num_($p['stock']) + $delta < 0 && Params::get()['stock_negatif'] !== '1') throw httpErr_('Le stock ne peut pas devenir négatif');
        $per = clip_(g_($o, 'peremption'), 10); if ($per !== '' && !Dates::valid($per)) throw httpErr_('Date de péremption : AAAA-MM-JJ');
        if ($per !== '' && $delta > 0) $p['peremption'] = ($p['peremption'] === '' || num_($p['stock']) <= 0 || $per < $p['peremption']) ? $per : $p['peremption'];
        self::appliquer($u, [['produit' => $p, 'delta' => $delta, 'type' => $mode === 'inventaire' ? 'inventaire' : ($mode === 'perte' ? 'perte' : 'ajustement'), 'ref' => '', 'note' => g_($o, 'note')]]);
        return ['produit_id' => $p['id'], 'stock' => num_($p['stock'])];
    }
    public static function mouvements($u, $o)
    {
        $o = $o ?: []; $du = Dates::valid(g_($o, 'du')) ? $o['du'] : Dates::addDays(Dates::today(), -30);
        $rows = Store::since('Mouvements', $du);
        if (!empty($o['produit_id'])) $rows = array_values(array_filter($rows, function ($m) use ($o) { return $m['produit_id'] === $o['produit_id']; }));
        $rows = array_slice(array_reverse($rows), 0, min(500, (int) num_(g_($o, 'limite')) ?: 200));
        return array_map(function ($m) { $m['qte'] = num_($m['qte']); return $m; }, $rows);
    }
    public static function alertes()
    {
        $p = Params::get(); $def = num_($p['seuil_defaut']); $jours = num_($p['alerte_peremption']); $today = Dates::today(); $bas = []; $rupture = []; $per = [];
        foreach (Store::readTable('Produits') as $x) {
            if ($x['actif'] !== '1') continue; $s = num_($x['stock']); $seuil = $x['seuil'] === '' ? $def : num_($x['seuil']);
            $base = ['id' => $x['id'], 'nom' => $x['nom'] . ($x['variante'] !== '' ? ' — ' . $x['variante'] : ''), 'stock' => $s, 'unite' => $x['unite'], 'seuil' => $seuil, 'peremption' => $x['peremption']];
            if ($s <= 0) $rupture[] = $base; elseif ($s <= $seuil) $bas[] = $base;
            if ($p['peremption_active'] === '1' && $x['peremption'] !== '' && $s > 0) { $d = Dates::diffDays($x['peremption'], $today); if ($d <= $jours) $per[] = array_merge(['jours' => $d], $base); }
        }
        usort($per, function ($a, $b) { return $a['jours'] <=> $b['jours']; });
        return ['rupture' => $rupture, 'bas' => $bas, 'peremption' => $per];
    }
}
