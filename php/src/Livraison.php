<?php
/** Livraison : tarifs par wilaya, suivi des commandes, paiement à la livraison, remise des fonds (port de serveur/Livraison.gs). */
class Livraison
{
    const WILAYAS = ['Adrar', 'Chlef', 'Laghouat', 'Oum El Bouaghi', 'Batna', 'Béjaïa', 'Biskra', 'Béchar', 'Blida', 'Bouira', 'Tamanrasset', 'Tébessa', 'Tlemcen', 'Tiaret', 'Tizi Ouzou', 'Alger', 'Djelfa', 'Jijel', 'Sétif', 'Saïda', 'Skikda', 'Sidi Bel Abbès', 'Annaba', 'Guelma', 'Constantine', 'Médéa', 'Mostaganem', "M'Sila", 'Mascara', 'Ouargla', 'Oran', 'El Bayadh', 'Illizi', 'Bordj Bou Arréridj', 'Boumerdès', 'El Tarf', 'Tindouf', 'Tissemsilt', 'El Oued', 'Khenchela', 'Souk Ahras', 'Tipaza', 'Mila', 'Aïn Defla', 'Naâma', 'Aïn Témouchent', 'Ghardaïa', 'Relizane', 'Timimoun', 'Bordj Badji Mokhtar', 'Ouled Djellal', 'Béni Abbès', 'In Salah', 'In Guezzam', 'Touggourt', 'Djanet', "El M'Ghair", 'El Meniaa'];
    const OUVERTES = ['nouvelle', 'preparee', 'en_livraison'];
    private static $TRANSITIONS = ['nouvelle' => ['preparee', 'en_livraison', 'annulee'], 'preparee' => ['en_livraison', 'annulee', 'nouvelle'], 'en_livraison' => ['livree', 'echec', 'preparee'], 'echec' => ['nouvelle'], 'livree' => [], 'annulee' => []];
    private static function staff($u) { return $u && ($u['role'] === 'admin' || $u['role'] === 'chef'); }

    public static function zones()
    {
        $r = array_map(function ($z) { return ['id' => $z['id'], 'wilaya' => $z['wilaya'], 'tarif' => num_($z['tarif']), 'delai' => $z['delai']]; }, Store::readTable('Zones'));
        usort($r, function ($a, $b) { return strcmp($a['wilaya'], $b['wilaya']); }); return $r;
    }
    public static function tarif($wilaya)
    {
        foreach (Store::readTable('Zones') as $z) if (mb_strtolower($z['wilaya'], 'UTF-8') === mb_strtolower((string) $wilaya, 'UTF-8')) return num_($z['tarif']);
        return num_(Params::get()['frais_livraison']);
    }
    public static function zoneSave($u, $o)
    {
        $o = $o ?: []; $w = clip_(g_($o, 'wilaya'), 40); if (!in_array($w, self::WILAYAS, true)) throw httpErr_('Wilaya inconnue');
        $t = num_(g_($o, 'tarif')); if ($t < 0 || $t > 1000000) throw httpErr_('Tarif invalide');
        $z = null; foreach (Store::readTable('Zones') as $x) if ($x['wilaya'] === $w) $z = $x; if (!$z) $z = ['id' => newId_('Z'), 'wilaya' => $w];
        $z['tarif'] = str_($t); $z['delai'] = clip_(g_($o, 'delai'), 20); Store::upsert('Zones', $z); return $z;
    }
    public static function zoneDelete($u, $id) { Store::remove('Zones', $id); return ['supprime' => $id]; }
    public static function livreurs()
    {
        $r = []; foreach (Agents::all() as $a) if ($a['actif'] === '1' && $a['role'] === 'livreur') $r[] = ['id' => $a['id'], 'nom' => $a['nom'], 'tel' => $a['tel']]; return $r;
    }
    public static function liste($u, $o)
    {
        $o = $o ?: []; $today = Dates::today(); $jours = !empty($o['jours']) ? min(90, (int) $o['jours']) : 45; $du = Dates::addDays($today, -$jours);
        $rows = array_values(array_filter(Store::since('Ventes', $du), function ($v) { return $v['type'] === 'livraison'; }));
        if ($u['role'] === 'livreur') $rows = array_values(array_filter($rows, function ($v) use ($u, $today) { return $v['livreur_id'] === $u['id'] && ($v['statut'] === 'en_livraison' || $v['jour'] === $today || substr($v['date'], 0, 10) === $today); }));
        else { $lim = Dates::addDays($today, empty($o['historique']) ? -1 : -7); $rows = array_values(array_filter($rows, function ($v) use ($lim) { return in_array($v['statut'], self::OUVERTES, true) || $v['jour'] >= $lim; })); }
        if (!empty($o['statut'])) $rows = array_values(array_filter($rows, function ($v) use ($o) { return $v['statut'] === $o['statut']; }));
        return array_map(function ($v) use ($u) { return Ventes::typed($v, $u); }, array_reverse($rows));
    }
    public static function statut($u, $id, $nouveau, $o)
    {
        $o = $o ?: []; $v = Ventes::trouver($id); if (!$v || $v['type'] !== 'livraison') throw httpErr_('Commande introuvable');
        if ($u['role'] === 'livreur') { if ($v['livreur_id'] !== $u['id'] || !in_array($nouveau, ['livree', 'echec'], true)) throw httpErr_('Accès refusé', 'FORBIDDEN'); }
        elseif ($u['role'] === 'agent' && $nouveau === 'annulee') throw httpErr_('Seul un responsable peut annuler une commande', 'FORBIDDEN');
        if (!in_array($nouveau, isset(self::$TRANSITIONS[$v['statut']]) ? self::$TRANSITIONS[$v['statut']] : [], true)) throw httpErr_('Changement impossible : ' . $v['statut'] . ' → ' . $nouveau);
        $note = clip_(g_($o, 'note'), 200);
        if ($nouveau === 'en_livraison') {
            $lid = g_($o, 'livreur_id') ?: $v['livreur_id']; $l = $lid ? Agents::get($lid) : null;
            if (!$l || $l['role'] !== 'livreur' || $l['actif'] !== '1') throw httpErr_('Choisissez un livreur');
            $v['livreur_id'] = $l['id']; $v['livreur_nom'] = $l['nom'];
        }
        if ($nouveau === 'livree') {
            $du = round2_(num_($v['total']) - num_($v['paye']));
            if ($du > 0) { Store::append('Paiements', ['id' => newId_('R'), 'date' => Dates::now(), 'jour' => Dates::today(), 'client_id' => $v['client_id'], 'client_nom' => $v['client_nom'], 'vente_id' => $v['id'], 'montant' => str_($du), 'mode' => 'cod', 'agent_nom' => $u['nom'], 'note' => 'Paiement à la livraison']); $v['paye'] = $v['total']; }
            $v['verse'] = $du > 0 ? '0' : '1';
        }
        if ($nouveau === 'echec') { if (mb_strlen($note, 'UTF-8') < 3) throw httpErr_("Indiquez la raison de l'échec"); Ventes::remettreEnStock($u, $v, 'retour', 'Livraison échouée : ' . $note); }
        if ($nouveau === 'nouvelle' && $v['statut'] === 'echec') {
            $prods = []; foreach (Store::readTable('Produits') as $x) $prods[$x['id']] = $x; $ls = Ventes::lignesDe($v);
            foreach ($ls as $l) { $p = isset($prods[$l['produit_id']]) ? $prods[$l['produit_id']] : null; if ($p && num_($p['stock']) < num_($l['qte']) && Params::get()['stock_negatif'] !== '1') throw httpErr_('Stock insuffisant pour reprogrammer : ' . $p['nom']); }
            $items = []; foreach ($ls as $l) if (isset($prods[$l['produit_id']])) $items[] = ['produit' => $prods[$l['produit_id']], 'delta' => -num_($l['qte']), 'type' => 'vente', 'ref' => $v['num'], 'note' => 'Reprogrammée'];
            Stock::appliquer($u, $items);
        }
        if ($nouveau === 'annulee') Ventes::remettreEnStock($u, $v, 'retour', 'Commande annulée');
        $v['statut'] = $nouveau; if ($note !== '') $v['note'] = clip_(($v['note'] !== '' ? $v['note'] . ' | ' : '') . $u['nom'] . ' : ' . $note, 300);
        Store::upsert('Ventes', $v); return Ventes::typed($v, $u);
    }
    // Remise des fonds : le gérant confirme avoir reçu l'argent encaissé par un livreur.
    public static function verser($u, $ids)
    {
        $ids = is_array($ids) ? $ids : []; $n = 0; $total = 0; $maj = [];
        foreach (Store::since('Ventes', Dates::addDays(Dates::today(), -90)) as $v) if (in_array($v['id'], $ids, true) && $v['type'] === 'livraison' && $v['statut'] === 'livree' && $v['verse'] !== '1') { $v['verse'] = '1'; $maj[] = $v; $n++; $total += num_($v['total']); }
        Store::upsertMany('Ventes', $maj); return ['verses' => $n, 'montant' => round2_($total)];
    }
    public static function rapportLivreurs($u, $o)
    {
        $o = $o ?: []; $jour = Dates::valid(g_($o, 'jour')) ? $o['jour'] : Dates::today(); $out = [];
        $vide = function ($id, $nom) { return ['id' => $id, 'nom' => $nom, 'en_cours' => 0, 'livrees' => 0, 'echecs' => 0, 'encaisse' => 0, 'a_verser' => 0, 'ids' => []]; };
        foreach (self::livreurs() as $l) $out[$l['id']] = $vide($l['id'], $l['nom']);
        foreach (Store::since('Ventes', Dates::addDays($jour, -30)) as $v) {
            if ($v['type'] !== 'livraison' || $v['livreur_id'] === '') continue;
            if (!isset($out[$v['livreur_id']])) $out[$v['livreur_id']] = $vide($v['livreur_id'], $v['livreur_nom']); $r = &$out[$v['livreur_id']];
            if ($v['statut'] === 'en_livraison') $r['en_cours']++;
            if ($v['statut'] === 'livree') { $r['livrees']++; if ($v['mode'] === 'cod') { $r['encaisse'] += num_($v['total']); if ($v['verse'] !== '1') { $r['a_verser'] += num_($v['total']); $r['ids'][] = $v['id']; } } }
            if ($v['statut'] === 'echec') $r['echecs']++;
            unset($r);
        }
        $res = []; foreach ($out as $r) { $r['encaisse'] = round2_($r['encaisse']); $r['a_verser'] = round2_($r['a_verser']); $res[] = $r; } return $res;
    }
}
