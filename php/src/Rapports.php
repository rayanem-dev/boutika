<?php
/** Tableau de bord et rapports (port de serveur/Rapports.gs). Les ventes annulées et les livraisons échouées ne comptent pas. */
class Rapports
{
    private static function staff($u) { return $u && ($u['role'] === 'admin' || $u['role'] === 'chef'); }
    private static function compte($v) { return $v['statut'] !== 'annulee' && $v['statut'] !== 'echec'; }
    private static function realise($v) { return self::compte($v) && ($v['type'] !== 'livraison' || $v['statut'] === 'livree'); }
    private static function agreger($ventes)
    {
        $r = ['ventes' => 0, 'ca' => 0, 'cout' => 0, 'remises' => 0, 'tva' => 0, 'encaisse' => 0, 'panier_moyen' => 0]; $frais = 0;
        foreach ($ventes as $v) { if (!self::realise($v)) continue; $r['ventes']++; $r['ca'] += num_($v['total']); $r['cout'] += num_($v['cout']); $r['remises'] += num_($v['remise']); $r['tva'] += num_($v['tva']); $r['encaisse'] += num_($v['paye']); $frais += num_($v['frais']); }
        $r['ca'] = round2_($r['ca']); $r['cout'] = round2_($r['cout']); $r['benefice'] = round2_($r['ca'] - $r['cout'] - $frais); $r['remises'] = round2_($r['remises']); $r['tva'] = round2_($r['tva']); $r['encaisse'] = round2_($r['encaisse']);
        $r['panier_moyen'] = $r['ventes'] ? round2_($r['ca'] / $r['ventes']) : 0; return $r;
    }
    private static function sel($ventes, $cond) { return array_values(array_filter($ventes, $cond)); }
    public static function dashboard($u)
    {
        $today = Dates::today(); $debutMois = substr($today, 0, 8) . '01'; $d13 = Dates::addDays($today, -13); $depuis = $d13 < $debutMois ? $d13 : $debutMois;
        $ventes = Store::since('Ventes', $depuis);
        if (!self::staff($u)) $ventes = self::sel($ventes, function ($v) use ($u) { return $v['agent_id'] === $u['id']; });
        $jour = self::agreger(self::sel($ventes, function ($v) use ($today) { return $v['jour'] === $today; })); $mois = self::agreger(self::sel($ventes, function ($v) use ($debutMois) { return $v['jour'] >= $debutMois; }));
        $serie = []; for ($i = 13; $i >= 0; $i--) { $j = Dates::addDays($today, -$i); $serie[] = ['jour' => $j, 'ca' => self::agreger(self::sel($ventes, function ($v) use ($j) { return $v['jour'] === $j; }))['ca']]; }
        $out = ['jour' => $jour, 'mois' => $mois, 'serie' => $serie, 'a_livrer' => 0, 'dette_clients' => 0, 'alertes' => ['rupture' => 0, 'bas' => 0, 'peremption' => 0], 'top' => [], 'modes' => new stdClass(), 'depenses_mois' => 0];
        if (!self::staff($u)) { unset($out['jour']['cout'], $out['jour']['benefice'], $out['mois']['cout'], $out['mois']['benefice']); return $out; }
        $lignes = Store::since('VenteLignes', $debutMois); $ok = []; $modes = [];
        foreach ($ventes as $v) if ($v['jour'] >= $debutMois && self::realise($v)) { $ok[$v['id']] = $v; $modes[$v['mode']] = round2_((isset($modes[$v['mode']]) ? $modes[$v['mode']] : 0) + num_($v['total'])); }
        $tops = []; foreach ($lignes as $l) { if (!isset($ok[$l['vente_id']])) continue; if (!isset($tops[$l['produit_id']])) $tops[$l['produit_id']] = ['nom' => $l['nom'], 'qte' => 0, 'ca' => 0]; $tops[$l['produit_id']]['qte'] += num_($l['qte']); $tops[$l['produit_id']]['ca'] += num_($l['total']); }
        $top = []; foreach ($tops as $t) { $t['ca'] = round2_($t['ca']); $t['qte'] = round3_($t['qte']); $top[] = $t; }
        usort($top, function ($a, $b) { return $b['ca'] <=> $a['ca']; }); $out['top'] = array_slice($top, 0, 5); $out['modes'] = $modes ?: new stdClass();
        $out['a_livrer'] = count(array_filter(Store::since('Ventes', Dates::addDays($today, -45)), function ($v) { return $v['type'] === 'livraison' && in_array($v['statut'], ['nouvelle', 'preparee', 'en_livraison'], true); }));
        $dette = 0; foreach (Store::readTable('Clientele') as $c) $dette += max(0, num_($c['solde'])); $out['dette_clients'] = round2_($dette);
        $al = Stock::alertes(); $out['alertes'] = ['rupture' => count($al['rupture']), 'bas' => count($al['bas']), 'peremption' => count($al['peremption'])];
        $dep = 0; foreach (Store::since('Depenses', $debutMois) as $d) $dep += num_($d['montant']); $out['depenses_mois'] = round2_($dep);
        $out['resultat_mois'] = round2_($mois['benefice'] - $out['depenses_mois']); return $out;
    }
    // Rapport détaillé sur une période (jours) : total, par jour, par produit, par catégorie, par vendeur, par mode de paiement.
    public static function rapport($u, $o)
    {
        $o = $o ?: []; $today = Dates::today(); $du = Dates::valid(g_($o, 'du')) ? $o['du'] : substr($today, 0, 8) . '01'; $au = Dates::valid(g_($o, 'au')) ? $o['au'] : $today;
        if ($du > $au) throw httpErr_('La date de début est après la date de fin'); if (Dates::diffDays($au, $du) > 366) throw httpErr_('Période limitée à un an');
        $tous = Store::since('Ventes', $du); $ventes = self::sel($tous, function ($v) use ($au) { return $v['jour'] <= $au && self::realise($v); }); $ids = []; foreach ($ventes as $v) $ids[$v['id']] = true;
        $prods = []; foreach (Store::readTable('Produits') as $p) $prods[$p['id']] = $p; $cats = []; foreach (Store::readTable('Categories') as $c) $cats[$c['id']] = $c['nom'];
        $lignes = self::sel(Store::since('VenteLignes', $du), function ($l) use ($ids) { return isset($ids[$l['vente_id']]); });
        $parProduit = []; $parCat = [];
        foreach ($lignes as $l) {
            $k = $l['produit_id']; if (!isset($parProduit[$k])) $parProduit[$k] = ['nom' => $l['nom'], 'qte' => 0, 'ca' => 0, 'marge' => 0];
            $parProduit[$k]['qte'] += num_($l['qte']); $parProduit[$k]['ca'] += num_($l['total']); $parProduit[$k]['marge'] += num_($l['total']) - num_($l['cout']);
            $cn = (isset($prods[$k]) && isset($cats[$prods[$k]['categorie_id']])) ? $cats[$prods[$k]['categorie_id']] : 'Sans catégorie'; if (!isset($parCat[$cn])) $parCat[$cn] = ['nom' => $cn, 'ca' => 0, 'marge' => 0];
            $parCat[$cn]['ca'] += num_($l['total']); $parCat[$cn]['marge'] += num_($l['total']) - num_($l['cout']);
        }
        $liste = function ($m, $tri) { $r = []; foreach ($m as $x) { foreach ($x as $f => $v) if (is_int($v) || is_float($v)) $x[$f] = round2_($v); $r[] = $x; } usort($r, function ($a, $b) use ($tri) { return $b[$tri] <=> $a[$tri]; }); return $r; };
        $parJour = []; $parVendeur = []; $modes = [];
        foreach ($ventes as $v) {
            $parJour[$v['jour']][] = $v; if (!isset($parVendeur[$v['agent_nom']])) $parVendeur[$v['agent_nom']] = ['nom' => $v['agent_nom'], 'ventes' => 0, 'ca' => 0]; $parVendeur[$v['agent_nom']]['ventes']++; $parVendeur[$v['agent_nom']]['ca'] += num_($v['total']);
            $modes[$v['mode']] = round2_((isset($modes[$v['mode']]) ? $modes[$v['mode']] : 0) + num_($v['total']));
        }
        ksort($parJour); $jours = []; foreach ($parJour as $j => $vs) { $a = self::agreger($vs); $jours[] = ['jour' => $j, 'ventes' => $a['ventes'], 'ca' => $a['ca'], 'benefice' => $a['benefice']]; }
        $dep = self::sel(Store::since('Depenses', $du), function ($d) use ($au) { return $d['jour'] <= $au; }); $depTotal = 0; $parDep = [];
        foreach ($dep as $d) { $depTotal += num_($d['montant']); $parDep[$d['categorie']] = round2_((isset($parDep[$d['categorie']]) ? $parDep[$d['categorie']] : 0) + num_($d['montant'])); }
        $depTotal = round2_($depTotal); $tot = self::agreger($ventes);
        return ['du' => $du, 'au' => $au, 'total' => $tot, 'depenses' => $depTotal, 'depenses_par_categorie' => $parDep ?: new stdClass(), 'resultat' => round2_($tot['benefice'] - $depTotal), 'jours' => $jours, 'produits' => array_slice($liste($parProduit, 'ca'), 0, 100),
            'categories' => $liste($parCat, 'ca'), 'vendeurs' => $liste($parVendeur, 'ca'), 'modes' => $modes ?: new stdClass(), 'annulees' => count(self::sel($tous, function ($v) use ($au) { return $v['jour'] <= $au && $v['statut'] === 'annulee'; }))];
    }
    // Pastilles du menu (et signe de vie de l'utilisateur) : stock à surveiller, livraisons à traiter.
    public static function badges($u)
    {
        $out = ['stock' => 0, 'livraisons' => 0, 'peremption' => 0];
        if ($u['role'] === 'livreur') { $out['livraisons'] = count(array_filter(Livraison::liste($u, []), function ($v) { return $v['statut'] === 'en_livraison'; })); return $out; }
        if (self::staff($u) || $u['role'] === 'agent') $out['livraisons'] = count(array_filter(Livraison::liste($u, []), function ($v) { return in_array($v['statut'], ['nouvelle', 'preparee'], true); }));
        if (self::staff($u)) { $a = Stock::alertes(); $out['stock'] = count($a['rupture']) + count($a['bas']); $out['peremption'] = count($a['peremption']); }
        return $out;
    }
}
