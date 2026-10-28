<?php
/** Fournisseurs et achats : un achat augmente le stock et met à jour le coût moyen pondéré (port de serveur/Achats.gs). */
class Achats
{
    public static function fournisseurs()
    {
        $dettes = []; foreach (Store::since('Achats', Dates::addDays(Dates::today(), -730)) as $a) $dettes[$a['fournisseur_id']] = (isset($dettes[$a['fournisseur_id']]) ? $dettes[$a['fournisseur_id']] : 0) + num_($a['total']) - num_($a['paye']);
        $r = array_map(function ($f) use ($dettes) { $f['dette'] = round2_(isset($dettes[$f['id']]) ? $dettes[$f['id']] : 0); return $f; }, Store::readTable('Fournisseurs'));
        usort($r, function ($a, $b) { return strcmp(fold_($a['nom']), fold_($b['nom'])); }); return $r;
    }
    public static function fournisseurSave($u, $o)
    {
        $o = $o ?: []; $nom = clip_(g_($o, 'nom'), 80); if (mb_strlen($nom, 'UTF-8') < 2) throw httpErr_('Nom du fournisseur obligatoire');
        $f = null; if (!empty($o['id'])) { foreach (Store::readTable('Fournisseurs') as $x) if ($x['id'] === $o['id']) $f = $x; if (!$f) throw httpErr_('Fournisseur introuvable'); }
        $f = $f ?: ['id' => newId_('F')]; $f['nom'] = $nom; $f['tel'] = clip_(g_($o, 'tel'), 30); $f['adresse'] = clip_(g_($o, 'adresse'), 200); $f['note'] = clip_(g_($o, 'note'), 300);
        Store::upsert('Fournisseurs', $f); return $f;
    }
    public static function fournisseurDelete($u, $id)
    {
        foreach (Store::readTable('Achats') as $a) if ($a['fournisseur_id'] === $id) throw httpErr_('Ce fournisseur a des achats enregistrés : il ne peut pas être supprimé');
        Store::remove('Fournisseurs', $id); return ['supprime' => $id];
    }
    public static function typed($a)
    {
        $o = $a; $o['total'] = num_($a['total']); $o['paye'] = num_($a['paye']); $o['reste'] = round2_($o['total'] - $o['paye']);
        $l = json_decode($a['lignes'] !== '' ? $a['lignes'] : '[]', true); $o['lignes'] = is_array($l) ? $l : []; return $o;
    }
    public static function creer($u, $o)
    {
        $o = $o ?: []; $f = null;
        if (!empty($o['fournisseur_id'])) { foreach (Store::readTable('Fournisseurs') as $x) if ($x['id'] === $o['fournisseur_id']) $f = $x; if (!$f) throw httpErr_('Fournisseur introuvable'); }
        $items = g_($o, 'lignes'); if (!is_array($items) || !$items) throw httpErr_("Aucune ligne dans l'achat");
        $prods = []; foreach (Store::readTable('Produits') as $p) $prods[$p['id']] = $p; $total = 0; $lignes = []; $mouv = [];
        foreach ($items as $l) {
            $p = isset($prods[g_($l, 'produit_id')]) ? $prods[$l['produit_id']] : null; if (!$p) throw httpErr_('Produit introuvable');
            $q = round3_(num_(g_($l, 'qte'))); $pa = round2_(num_(g_($l, 'pa')));
            if (!($q > 0)) throw httpErr_('Quantité invalide : ' . $p['nom']); if ($pa < 0) throw httpErr_("Prix d'achat invalide : " . $p['nom']);
            $per = clip_(g_($l, 'peremption'), 10); if ($per !== '' && !Dates::valid($per)) throw httpErr_('Date de péremption : AAAA-MM-JJ');
            $avant = max(0, num_($p['stock'])); $p['prix_achat'] = str_($avant + $q > 0 ? round2_(($avant * num_($p['prix_achat']) + $q * $pa) / ($avant + $q)) : $pa);
            if ($per !== '') $p['peremption'] = ($p['peremption'] === '' || $avant <= 0 || $per < $p['peremption']) ? $per : $p['peremption'];
            $prods[$p['id']] = $p;
            $total += $q * $pa; $lignes[] = ['produit_id' => $p['id'], 'nom' => $p['nom'], 'qte' => $q, 'pa' => $pa, 'peremption' => $per, 'lot' => clip_(g_($l, 'lot'), 30)];
            $mouv[] = ['produit' => $p, 'delta' => $q, 'type' => 'achat', 'ref' => '', 'note' => $f ? $f['nom'] : ''];
        }
        $total = round2_($total); $payeDef = array_key_exists('paye', $o) && $o['paye'] !== null ? $o['paye'] : $total; $paye = min($total, max(0, round2_(num_($payeDef)))); $jour = Dates::today();
        $n = ['id' => newId_('H'), 'num' => 'A' . str_replace('-', '', substr($jour, 2)) . '-' . strtoupper(substr(bin2hex(random_bytes(2)), 0, 3)), 'date' => Dates::now(), 'jour' => $jour, 'fournisseur_id' => $f ? $f['id'] : '', 'fournisseur_nom' => $f ? $f['nom'] : clip_(g_($o, 'fournisseur_nom'), 80),
            'total' => str_($total), 'paye' => str_($paye), 'lignes' => json_encode($lignes, JSON_UNESCAPED_UNICODE), 'note' => clip_(g_($o, 'note'), 300), 'agent_nom' => $u['nom']];
        foreach ($mouv as $k => $m) $mouv[$k]['ref'] = $n['num'];
        Stock::appliquer($u, $mouv); Store::append('Achats', $n);
        return self::typed($n);
    }
    public static function liste($u, $o)
    {
        $o = $o ?: []; $du = Dates::valid(g_($o, 'du')) ? $o['du'] : Dates::addDays(Dates::today(), -90); $au = Dates::valid(g_($o, 'au')) ? $o['au'] : Dates::today();
        $rows = array_values(array_filter(Store::since('Achats', $du), function ($a) use ($au) { return $a['jour'] <= $au; }));
        return array_map(['Achats', 'typed'], array_reverse($rows));
    }
    public static function payer($u, $id, $montant)
    {
        $a = null; foreach (Store::since('Achats', Dates::addDays(Dates::today(), -730)) as $x) if ($x['id'] === $id) $a = $x; if (!$a) throw httpErr_('Achat introuvable');
        $m = round2_(num_($montant)); if (!($m > 0) || $m > round2_(num_($a['total']) - num_($a['paye']))) throw httpErr_('Montant invalide');
        $a['paye'] = str_(round2_(num_($a['paye']) + $m)); Store::upsert('Achats', $a); return self::typed($a);
    }
}
