<?php
/** Réglages de la boutique (port de serveur/Params.gs). */
class Params
{
    public static function defauts()
    {
        return [
            'prestataire_nom' => '', 'type_commerce' => '', 'devise' => 'DA', 'adresse' => '', 'tel' => '', 'email' => '', 'nif' => '',
            'tva' => '0', 'ticket_pied' => 'Merci de votre visite !', 'livraison_active' => '1', 'frais_livraison' => '400', 'livraison_gratuite_des' => '0',
            'seuil_defaut' => '5', 'alerte_peremption' => '30', 'stock_negatif' => '0', 'peremption_active' => '0', 'poids_actif' => '0', 'variantes_actives' => '0', 'emoji' => '🛍️',
        ];
    }
    public static function get()
    {
        $p = self::defauts();
        foreach (Store::readTable('Params') as $r) if (array_key_exists($r['cle'], $p)) $p[$r['cle']] = $r['valeur'];
        return $p;
    }
    public static function set($patch)
    {
        $patch = $patch ?: []; $def = self::defauts(); $upd = [];
        foreach ($patch as $k => $v) { if (!array_key_exists($k, $def)) continue; $upd[] = ['cle' => $k, 'valeur' => clip_($v, 200)]; }
        Store::upsertMany('Params', $upd);
        return self::get();
    }
    public static function save($user, $o)
    {
        $o = $o ?: []; $out = [];
        foreach (['prestataire_nom', 'adresse', 'tel', 'email', 'nif', 'ticket_pied', 'emoji', 'devise'] as $k) if (array_key_exists($k, $o)) $out[$k] = clip_($o[$k], 120);
        foreach (['tva', 'frais_livraison', 'livraison_gratuite_des', 'seuil_defaut', 'alerte_peremption'] as $k) {
            if (!array_key_exists($k, $o)) continue; $n = num_($o[$k]); if ($n < 0 || $n > 1000000) throw httpErr_('Valeur invalide : ' . $k); $out[$k] = str_($n);
        }
        if (isset($out['tva']) && num_($out['tva']) > 100) throw httpErr_('TVA : 0 à 100 %');
        foreach (['livraison_active', 'stock_negatif', 'peremption_active', 'poids_actif', 'variantes_actives'] as $k) if (array_key_exists($k, $o)) $out[$k] = bool_($o[$k]) ? '1' : '0';
        if (array_key_exists('type_commerce', $o)) {
            if (!in_array($o['type_commerce'], ['', 'kiosque', 'cosmetique', 'alimentation', 'general'], true)) throw httpErr_('Type de commerce invalide');
            $out['type_commerce'] = $o['type_commerce'];
        }
        if (isset($out['prestataire_nom']) && mb_strlen($out['prestataire_nom'], 'UTF-8') < 2) throw httpErr_('Nom de la boutique obligatoire');
        return self::set($out);
    }
}
