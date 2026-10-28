<?php
/** Ventes : caisse (comptoir) et commandes à livrer (port de serveur/Ventes.gs). */
class Ventes
{
    const ENTIERES = ['pce', 'boite', 'pack'];
    private static function staff($u) { return $u && ($u['role'] === 'admin' || $u['role'] === 'chef'); }
    public static function typed($v, $u)
    {
        $o = $v; foreach (['sous_total', 'remise', 'frais', 'tva', 'total', 'paye', 'cout'] as $k) $o[$k] = num_($v[$k]);
        $o['verse'] = $v['verse'] === '1'; $o['reste'] = round2_($o['total'] - $o['paye']); if ($v['statut'] === 'annulee') $o['reste'] = 0;
        if (!self::staff($u)) unset($o['cout']);
        return $o;
    }
    private static function jourDeId($id) { return preg_match('/^V(\d{4})(\d{2})(\d{2})-/', (string) $id, $m) ? $m[1] . '-' . $m[2] . '-' . $m[3] : ''; }
    private static function numero($jour)
    {
        $prefixe = 'T' . str_replace('-', '', substr($jour, 2)) . '-'; $max = 0;
        foreach (Store::tail('Ventes', 80) as $v) if ($v['jour'] === $jour && strpos($v['num'], $prefixe) === 0) $max = max($max, (int) substr($v['num'], strlen($prefixe)));
        return $prefixe . substr('00' . ($max + 1), -3);
    }
    public static function trouver($id)
    {
        $j = self::jourDeId($id); if ($j === '') return null;
        foreach (Store::since('Ventes', $j) as $v) if ($v['id'] === $id) return $v;
        return null;
    }
    public static function lignesDe($v)
    {
        return array_values(array_filter(Store::since('VenteLignes', $v['jour']), function ($l) use ($v) { return $l['vente_id'] === $v['id']; }));
    }
    private static function lignesTyped($ls, $u)
    {
        return array_map(function ($l) use ($u) { $o = $l; foreach (['qte', 'pu', 'total', 'cout'] as $k) $o[$k] = num_($l[$k]); if (!self::staff($u)) unset($o['cout']); return $o; }, $ls);
    }
    private static function nettoie($tel) { return preg_replace('/\s/', '', (string) $tel); }
    // Client de la boutique : celui choisi, sinon retrouvé par téléphone, sinon créé (livraison).
    public static function clientPour($o, $creer)
    {
        $liste = Store::readTable('Clientele'); $c = null;
        if (!empty($o['client_id'])) { foreach ($liste as $x) if ($x['id'] === $o['client_id']) $c = $x; if (!$c) throw httpErr_('Client introuvable'); return $c; }
        $tel = clip_(g_($o, 'tel'), 30);
        if ($tel !== '') foreach ($liste as $x) if ($x['tel'] !== '' && self::nettoie($x['tel']) === self::nettoie($tel)) { $c = $x; break; }
        if (!$c && $creer) {
            $nom = clip_(g_($o, 'nom'), 80); if (mb_strlen($nom, 'UTF-8') < 2) throw httpErr_('Nom du client obligatoire');
            $c = ['id' => newId_('K'), 'nom' => $nom, 'tel' => $tel, 'adresse' => clip_(g_($o, 'adresse'), 200), 'wilaya' => clip_(g_($o, 'wilaya'), 40), 'solde' => '0', 'note' => '', 'cree_le' => Dates::today()]; Store::append('Clientele', $c);
        }
        return $c;
    }
    public static function creer($u, $o)
    {
        $o = $o ?: []; $p = Params::get(); $jour = Dates::today();
        $type = g_($o, 'type') === 'livraison' ? 'livraison' : 'comptoir';
        if ($type === 'livraison' && $p['livraison_active'] !== '1') throw httpErr_('La livraison est désactivée dans les réglages');
        $items = g_($o, 'lignes'); if (!is_array($items) || !$items) throw httpErr_('Le panier est vide'); if (count($items) > 150) throw httpErr_('Panier trop long');
        $prods = []; foreach (Store::readTable('Produits') as $x) $prods[$x['id']] = $x;
        $lignes = []; $dem = []; $sous = 0; $cout = 0;
        foreach ($items as $l) {
            $pr = isset($prods[g_($l, 'produit_id')]) ? $prods[$l['produit_id']] : null; if (!$pr || $pr['actif'] !== '1') throw httpErr_('Produit introuvable ou archivé');
            $q = round3_(num_(g_($l, 'qte'))); if (!($q > 0)) throw httpErr_('Quantité invalide : ' . $pr['nom']);
            if (in_array($pr['unite'], self::ENTIERES, true) && fmod((float) $q, 1.0) != 0) throw httpErr_('Quantité entière requise : ' . $pr['nom']);
            $pu = (self::staff($u) && g_($l, 'pu') !== null && g_($l, 'pu') !== '') ? num_($l['pu']) : num_($pr['prix_vente']); if ($pu < 0) throw httpErr_('Prix invalide');
            $tot = round2_($q * $pu); $c = round2_($q * num_($pr['prix_achat']));
            $lignes[] = ['id' => newId_('L'), 'produit' => $pr, 'nom' => $pr['nom'] . ($pr['variante'] !== '' ? ' — ' . $pr['variante'] : ''), 'qte' => $q, 'pu' => $pu, 'total' => $tot, 'cout' => $c];
            $dem[$pr['id']] = (isset($dem[$pr['id']]) ? $dem[$pr['id']] : 0) + $q; $sous += $tot; $cout += $c;
        }
        if ($p['stock_negatif'] !== '1') foreach ($dem as $id => $q) if (num_($prods[$id]['stock']) < $q) throw httpErr_('Stock insuffisant : ' . $prods[$id]['nom'] . ' (disponible : ' . num_($prods[$id]['stock']) . ' ' . $prods[$id]['unite'] . ')');
        $sous = round2_($sous); $remise = min($sous, max(0, round2_(num_(g_($o, 'remise'))))); $frais = 0; $wilaya = clip_(g_($o, 'wilaya'), 40); $adresse = clip_(g_($o, 'adresse'), 200);
        $client = null; $mode = in_array(g_($o, 'mode'), Cfg::MODES, true) ? $o['mode'] : 'especes';
        $fraisImpose = self::staff($u) && g_($o, 'frais') !== null && g_($o, 'frais') !== '';
        if ($type === 'livraison') {
            if ($wilaya === '') throw httpErr_('Wilaya de livraison obligatoire'); if (mb_strlen($adresse, 'UTF-8') < 3) throw httpErr_('Adresse de livraison obligatoire'); if (mb_strlen(clip_(g_($o, 'tel'), 30), 'UTF-8') < 6) throw httpErr_('Téléphone du client obligatoire');
            $client = self::clientPour($o, true);
            $frais = $fraisImpose ? max(0, round2_(num_($o['frais']))) : Livraison::tarif($wilaya);
            $gratuit = num_($p['livraison_gratuite_des']); if ($gratuit > 0 && $sous - $remise >= $gratuit && !$fraisImpose) $frais = 0;
        } elseif (!empty($o['client_id']) || (!empty($o['nom']) && !empty($o['tel']))) $client = self::clientPour($o, false);
        $total = round2_($sous - $remise + $frais); $t = num_($p['tva']); $tva = $t > 0 ? round2_(($sous - $remise) * $t / (100 + $t)) : 0;
        if ($type === 'livraison') {
            if (bool_(g_($o, 'deja_paye')) && $mode !== 'cod' && $mode !== 'credit') $paye = $total; else { $mode = 'cod'; $paye = 0; }
            $statut = 'nouvelle';
        } else {
            if ($mode === 'cod') $mode = 'especes';
            if ($mode === 'credit') {
                if (!$client) throw httpErr_('Choisissez un client pour une vente à crédit');
                $paye = min($total, max(0, round2_(num_(g_($o, 'acompte'))))); $statut = $paye >= $total ? 'payee' : 'credit';
            } else { $paye = $total; $statut = 'payee'; }
        }
        $num = self::numero($jour); $id = 'V' . str_replace('-', '', $jour) . '-' . substr(bin2hex(random_bytes(4)), 0, 6);
        $v = ['id' => $id, 'num' => $num, 'date' => Dates::now(), 'jour' => $jour, 'agent_id' => $u['id'], 'agent_nom' => $u['nom'], 'client_id' => $client ? $client['id'] : '', 'client_nom' => $client ? $client['nom'] : clip_(g_($o, 'nom'), 80), 'type' => $type,
            'sous_total' => str_($sous), 'remise' => str_($remise), 'frais' => str_($frais), 'tva' => str_($tva), 'total' => str_($total), 'paye' => str_($paye), 'mode' => $mode, 'statut' => $statut, 'cout' => str_(round2_($cout)),
            'adresse' => $type === 'livraison' ? $adresse : '', 'wilaya' => $type === 'livraison' ? $wilaya : '', 'tel' => $type === 'livraison' ? clip_(g_($o, 'tel'), 30) : ($client ? $client['tel'] : ''), 'livreur_id' => '', 'livreur_nom' => '', 'verse' => '0', 'note' => clip_(g_($o, 'note'), 300)];
        Stock::appliquer($u, array_map(function ($l) use ($prods, $num) { return ['produit' => $prods[$l['produit']['id']], 'delta' => -$l['qte'], 'type' => 'vente', 'ref' => $num]; }, $lignes));
        Store::append('Ventes', $v);
        Store::append('VenteLignes', array_map(function ($l) use ($id, $jour) { return ['id' => $l['id'], 'vente_id' => $id, 'jour' => $jour, 'produit_id' => $l['produit']['id'], 'nom' => $l['nom'], 'qte' => str_($l['qte']), 'pu' => str_($l['pu']), 'total' => str_($l['total']), 'cout' => str_($l['cout'])]; }, $lignes));
        if ($client && $mode === 'credit' && $total - $paye > 0) { $client['solde'] = str_(round2_(num_($client['solde']) + $total - $paye)); Store::upsert('Clientele', $client); }
        if ($client && $mode === 'credit' && $paye > 0) Store::append('Paiements', ['id' => newId_('R'), 'date' => Dates::now(), 'jour' => $jour, 'client_id' => $client['id'], 'client_nom' => $client['nom'], 'vente_id' => $id, 'montant' => str_($paye), 'mode' => 'especes', 'agent_nom' => $u['nom'], 'note' => 'Acompte']);
        $recu = num_(g_($o, 'recu'));
        $lt = array_map(function ($l) use ($id, $jour) { return ['id' => $l['id'], 'vente_id' => $id, 'jour' => $jour, 'produit_id' => $l['produit']['id'], 'nom' => $l['nom'], 'qte' => $l['qte'], 'pu' => $l['pu'], 'total' => $l['total'], 'cout' => $l['cout']]; }, $lignes);
        return ['vente' => self::typed($v, $u), 'lignes' => self::lignesTyped($lt, $u), 'rendu' => ($mode === 'especes' && $recu > $total) ? round2_($recu - $total) : 0];
    }
    public static function liste($u, $o)
    {
        $o = $o ?: []; $today = Dates::today(); $du = Dates::valid(g_($o, 'du')) ? $o['du'] : $today; $au = Dates::valid(g_($o, 'au')) ? $o['au'] : $today;
        $rows = array_filter(Store::since('Ventes', $du), function ($v) use ($au) { return $v['jour'] <= $au; });
        if (!self::staff($u)) $rows = array_filter($rows, function ($v) use ($u) { return $v['agent_id'] === $u['id']; });
        if (!empty($o['statut'])) $rows = array_filter($rows, function ($v) use ($o) { return $v['statut'] === $o['statut']; });
        if (!empty($o['type'])) $rows = array_filter($rows, function ($v) use ($o) { return $v['type'] === $o['type']; });
        if (!empty($o['client_id'])) $rows = array_filter($rows, function ($v) use ($o) { return $v['client_id'] === $o['client_id']; });
        if (!empty($o['q'])) { $q = mb_strtolower((string) $o['q'], 'UTF-8'); $rows = array_filter($rows, function ($v) use ($q) { return mb_strpos(mb_strtolower($v['num'] . ' ' . $v['client_nom'] . ' ' . $v['tel'], 'UTF-8'), $q) !== false; }); }
        return array_map(function ($v) use ($u) { return self::typed($v, $u); }, array_slice(array_reverse(array_values($rows)), 0, 400));
    }
    public static function get($u, $id)
    {
        $v = self::trouver($id); if (!$v) throw httpErr_('Vente introuvable');
        if (!self::staff($u) && $v['agent_id'] !== $u['id'] && $v['livreur_id'] !== $u['id']) throw httpErr_('Accès refusé', 'FORBIDDEN');
        return ['vente' => self::typed($v, $u), 'lignes' => self::lignesTyped(self::lignesDe($v), $u)];
    }
    // Remet en stock les lignes d'une vente (annulation, retour, livraison échouée).
    public static function remettreEnStock($u, $v, $type, $note)
    {
        $prods = []; foreach (Store::readTable('Produits') as $x) $prods[$x['id']] = $x; $items = [];
        foreach (self::lignesDe($v) as $l) if (isset($prods[$l['produit_id']])) $items[] = ['produit' => $prods[$l['produit_id']], 'delta' => num_($l['qte']), 'type' => $type, 'ref' => $v['num'], 'note' => $note];
        Stock::appliquer($u, $items);
    }
    public static function annuler($u, $id, $motif)
    {
        $v = self::trouver($id); if (!$v) throw httpErr_('Vente introuvable'); if ($v['statut'] === 'annulee') throw httpErr_('Cette vente est déjà annulée');
        $motif = clip_($motif, 200); if (mb_strlen($motif, 'UTF-8') < 3) throw httpErr_("Indiquez le motif de l'annulation");
        if ($v['statut'] !== 'echec') self::remettreEnStock($u, $v, 'retour', 'Annulation : ' . $motif);
        $reste = num_($v['total']) - num_($v['paye']);
        if ($v['client_id'] !== '' && $v['mode'] === 'credit' && $reste > 0) { foreach (Store::readTable('Clientele') as $c) if ($c['id'] === $v['client_id']) { $c['solde'] = str_(round2_(num_($c['solde']) - $reste)); Store::upsert('Clientele', $c); } }
        $v['statut'] = 'annulee'; $v['note'] = clip_(($v['note'] !== '' ? $v['note'] . ' | ' : '') . 'Annulée par ' . $u['nom'] . ' : ' . $motif, 300); Store::upsert('Ventes', $v);
        return self::typed($v, $u);
    }
}
