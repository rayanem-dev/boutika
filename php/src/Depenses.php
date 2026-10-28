<?php
/** Dépenses de la boutique (port de serveur/Depenses.gs). */
class Depenses
{
    public static function liste($u, $o)
    {
        $o = $o ?: []; $du = Dates::valid(g_($o, 'du')) ? $o['du'] : Dates::addDays(Dates::today(), -30); $au = Dates::valid(g_($o, 'au')) ? $o['au'] : Dates::today();
        $rows = array_values(array_filter(Store::since('Depenses', $du), function ($d) use ($au) { return $d['jour'] <= $au; }));
        return array_map(function ($d) { $d['montant'] = num_($d['montant']); return $d; }, array_reverse($rows));
    }
    public static function save($u, $o)
    {
        $o = $o ?: []; $m = round2_(num_(g_($o, 'montant'))); if (!($m > 0)) throw httpErr_('Montant invalide');
        $lib = clip_(g_($o, 'libelle'), 120); if (mb_strlen($lib, 'UTF-8') < 2) throw httpErr_('Libellé obligatoire');
        $jour = Dates::valid(g_($o, 'jour')) ? $o['jour'] : Dates::today(); if ($jour > Dates::today()) throw httpErr_('Date dans le futur');
        $d = ['id' => newId_('D'), 'date' => Dates::now(), 'jour' => $jour, 'categorie' => clip_(g_($o, 'categorie'), 40) ?: 'Divers', 'libelle' => $lib, 'montant' => str_($m), 'agent_nom' => $u['nom']];
        Store::append('Depenses', $d); $d['montant'] = $m; return $d;
    }
    public static function supprimer($u, $id) { Store::remove('Depenses', $id); return ['supprime' => $id]; }
}
