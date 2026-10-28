<?php
/** Catalogue : catégories et produits (port de serveur/Catalogue.gs). */
class Catalogue
{
    private static function staff($u) { return $u && ($u['role'] === 'admin' || $u['role'] === 'chef'); }
    public static function typed($p, $u)
    {
        $o = $p;
        foreach (['prix_achat', 'prix_vente', 'stock'] as $k) $o[$k] = num_($p[$k]);
        $o['seuil'] = $p['seuil'] === '' ? null : num_($p['seuil']);
        $o['actif'] = $p['actif'] === '1';
        if (!self::staff($u)) unset($o['prix_achat']);
        return $o;
    }
    public static function categories()
    {
        $r = Store::readTable('Categories'); usort($r, function ($a, $b) { return num_($a['ordre']) <=> num_($b['ordre']); }); return $r;
    }
    public static function liste($u, $o)
    {
        $o = $o ?: []; $rows = Store::readTable('Produits');
        if (empty($o['archives'])) $rows = array_values(array_filter($rows, function ($p) { return $p['actif'] === '1'; }));
        return ['produits' => array_map(function ($p) use ($u) { return self::typed($p, $u); }, $rows), 'categories' => self::categories()];
    }
    public static function parCode($u, $code)
    {
        $code = clip_($code, 40); if ($code === '') return null;
        foreach (Store::readTable('Produits') as $x) if ($x['actif'] === '1' && ($x['code'] === $code || $x['id'] === $code)) return self::typed($x, $u);
        return null;
    }
    public static function categorieSave($u, $o)
    {
        $o = $o ?: []; $nom = clip_(g_($o, 'nom'), 40); if (mb_strlen($nom, 'UTF-8') < 2) throw httpErr_('Nom de la catégorie obligatoire');
        $rows = self::categories(); $c = null;
        if (!empty($o['id'])) { foreach ($rows as $x) if ($x['id'] === $o['id']) $c = $x; if (!$c) throw httpErr_('Catégorie introuvable'); }
        foreach ($rows as $x) if (mb_strtolower($x['nom'], 'UTF-8') === mb_strtolower($nom, 'UTF-8') && (!$c || $x['id'] !== $c['id'])) throw httpErr_('Cette catégorie existe déjà');
        $couleur = preg_match('/^#[0-9a-fA-F]{6}$/', (string) g_($o, 'couleur')) ? $o['couleur'] : ($c ? $c['couleur'] : '#64748B');
        $n = $c ?: ['id' => newId_('C'), 'ordre' => (string) (count($rows) + 1)];
        $n['nom'] = $nom; $n['icone'] = clip_(g_($o, 'icone'), 8) ?: ($c ? $c['icone'] : '📦'); $n['couleur'] = $couleur;
        if (array_key_exists('ordre', $o)) $n['ordre'] = str_(num_($o['ordre']));
        Store::upsert('Categories', $n); return $n;
    }
    public static function categorieDelete($u, $id)
    {
        $n = count(array_filter(Store::readTable('Produits'), function ($p) use ($id) { return $p['categorie_id'] === $id; }));
        if ($n) throw httpErr_('Catégorie utilisée par ' . $n . " produit(s) : déplacez-les ou archivez-les d'abord");
        Store::remove('Categories', $id); return ['supprime' => $id];
    }
    public static function produitSave($u, $o)
    {
        $o = $o ?: []; $rows = Store::readTable('Produits'); $cur = null;
        if (!empty($o['id'])) { foreach ($rows as $x) if ($x['id'] === $o['id']) $cur = $x; if (!$cur) throw httpErr_('Produit introuvable'); }
        $nom = clip_(g_($o, 'nom'), 80); if (mb_strlen($nom, 'UTF-8') < 2) throw httpErr_('Nom du produit obligatoire');
        $unite = g_($o, 'unite') ?: ($cur ? $cur['unite'] : 'pce'); if (!in_array($unite, Cfg::UNITES, true)) throw httpErr_('Unité invalide');
        $pv = num_(g_($o, 'prix_vente')); $pa = num_(g_($o, 'prix_achat'));
        if ($pv < 0 || $pa < 0 || $pv > 100000000) throw httpErr_('Prix invalide');
        $cat = clip_(g_($o, 'categorie_id'), 40);
        if ($cat !== '') { $ok = false; foreach (Store::readTable('Categories') as $c) if ($c['id'] === $cat) $ok = true; if (!$ok) throw httpErr_('Catégorie introuvable'); }
        $code = clip_(g_($o, 'code'), 40);
        if ($code !== '') foreach ($rows as $x) if ($x['code'] === $code && (!$cur || $x['id'] !== $cur['id'])) throw httpErr_('Ce code-barres est déjà utilisé par un autre produit');
        $per = clip_(g_($o, 'peremption'), 10); if ($per !== '' && !Dates::valid($per)) throw httpErr_('Date de péremption : AAAA-MM-JJ');
        $s = g_($o, 'seuil');
        $seuil = ($s === '' || $s === null) ? ($cur ? $cur['seuil'] : '') : str_(max(0, num_($s)));
        $n = $cur ?: ['id' => newId_('P'), 'stock' => '0', 'actif' => '1', 'cree_le' => Dates::today()];
        $n['code'] = $code; $n['nom'] = $nom; $n['categorie_id'] = $cat; $n['unite'] = $unite; $n['prix_vente'] = str_(round2_($pv)); $n['prix_achat'] = str_(round2_($pa)); $n['seuil'] = $seuil;
        $n['peremption'] = $per; $n['marque'] = clip_(g_($o, 'marque'), 60); $n['variante'] = clip_(g_($o, 'variante'), 60); $n['icone'] = clip_(g_($o, 'icone'), 8); $n['note'] = clip_(g_($o, 'note'), 300);
        if (!$cur) {
            $s0 = max(0, num_(g_($o, 'stock'))); $n['stock'] = '0'; Store::append('Produits', $n);
            if ($s0 > 0) Stock::appliquer($u, [['produit' => $n, 'delta' => $s0, 'type' => 'ajustement', 'ref' => 'initial', 'note' => 'Stock initial']]);
            foreach (Store::readTable('Produits') as $x) if ($x['id'] === $n['id']) return self::typed($x, $u);
        }
        Store::upsert('Produits', $n); return self::typed($n, $u);
    }
    public static function archiver($u, $id, $archive)
    {
        $p = null; foreach (Store::readTable('Produits') as $x) if ($x['id'] === $id) $p = $x; if (!$p) throw httpErr_('Produit introuvable');
        $p['actif'] = $archive === false ? '1' : '0'; Store::upsert('Produits', $p); return self::typed($p, $u);
    }
    // Import en masse (fichier CSV lu par la page) : crée les catégories manquantes, crée les nouveaux produits, met à jour les prix des codes déjà connus.
    public static function importer($u, $lignes)
    {
        if (!is_array($lignes) || !$lignes) throw httpErr_('Aucune ligne à importer');
        if (count($lignes) > 500) throw httpErr_('500 lignes maximum par import');
        $cats = self::categories(); $produits = Store::readTable('Produits'); $neufs = []; $maj = []; $crees = 0; $modifies = 0; $erreurs = []; $catNeuves = [];
        $catId = function ($nom) use (&$cats, &$catNeuves) {
            $nom = clip_($nom, 40); if ($nom === '') return '';
            foreach (array_merge($cats, $catNeuves) as $x) if (mb_strtolower($x['nom'], 'UTF-8') === mb_strtolower($nom, 'UTF-8')) return $x['id'];
            $c = ['id' => newId_('C'), 'nom' => $nom, 'icone' => '📦', 'couleur' => '#64748B', 'ordre' => (string) (count($cats) + count($catNeuves) + 1)]; $catNeuves[] = $c; return $c['id'];
        };
        $stocks0 = [];
        foreach ($lignes as $i => $l) {
            try {
                $nom = clip_(g_($l, 'nom'), 80); if (mb_strlen($nom, 'UTF-8') < 2) throw new Exception('nom manquant');
                $unite = in_array(g_($l, 'unite'), Cfg::UNITES, true) ? $l['unite'] : 'pce'; $code = clip_(g_($l, 'code'), 40);
                $per = clip_(g_($l, 'peremption'), 10); if ($per !== '' && !Dates::valid($per)) $per = '';
                $ex = null; if ($code !== '') foreach (array_merge($produits, $neufs) as $k => $x) if ($x['code'] === $code) { $ex = $k; }
                if ($ex !== null) {
                    $all = array_merge($produits, $neufs); $row = $all[$ex]; $row['nom'] = $nom; $row['prix_vente'] = str_(round2_(num_(g_($l, 'prix_vente'))));
                    $pa = g_($l, 'prix_achat'); if ($pa !== null && $pa !== '') $row['prix_achat'] = str_(round2_(num_($pa)));
                    $maj[$row['id']] = $row; foreach ($produits as $k => $x) if ($x['id'] === $row['id']) $produits[$k] = $row; foreach ($neufs as $k => $x) if ($x['id'] === $row['id']) $neufs[$k] = $row;
                    $modifies++; continue;
                }
                $sd = g_($l, 'seuil');
                $n = ['id' => newId_('P'), 'code' => $code, 'nom' => $nom, 'categorie_id' => $catId(g_($l, 'categorie')), 'unite' => $unite, 'prix_achat' => str_(round2_(num_(g_($l, 'prix_achat')))), 'prix_vente' => str_(round2_(num_(g_($l, 'prix_vente')))), 'stock' => '0',
                    'seuil' => ($sd === null || $sd === '') ? '' : str_(num_($sd)), 'peremption' => $per, 'marque' => clip_(g_($l, 'marque'), 60), 'variante' => clip_(g_($l, 'variante'), 60), 'icone' => '', 'actif' => '1', 'note' => '', 'cree_le' => Dates::today()];
                $neufs[] = $n; $crees++; $s0 = max(0, num_(g_($l, 'stock'))); if ($s0 > 0) $stocks0[$n['id']] = $s0;
            } catch (Exception $e) { $erreurs[] = 'Ligne ' . ($i + 1) . ' : ' . $e->getMessage(); }
        }
        Store::append('Categories', $catNeuves);
        Store::append('Produits', $neufs); Store::upsertMany('Produits', array_values($maj));
        $items = []; foreach ($neufs as $n) if (isset($stocks0[$n['id']])) $items[] = ['produit' => $n, 'delta' => $stocks0[$n['id']], 'type' => 'ajustement', 'ref' => 'import', 'note' => 'Stock initial (import)'];
        if ($items) Stock::appliquer($u, $items);
        return ['crees' => $crees, 'modifies' => $modifies, 'categories' => count($catNeuves), 'erreurs' => $erreurs];
    }
    // Produits d'exemple d'un modèle (démonstration / essai).
    public static function exemples($u, $modele, $cats)
    {
        $out = []; $i = 0;
        foreach ($modele['exemples'] as $e) {
            $cid = ''; foreach ($cats as $x) if ($x['nom'] === $e[0]) $cid = $x['id']; $i++;
            $n = ['id' => newId_('P'), 'code' => '613' . substr('000000000' . ((int) (microtime(true) * 1000) % 1000000 + $i), -9) . ($i % 10), 'nom' => $e[1], 'categorie_id' => $cid, 'unite' => $e[4], 'prix_achat' => str_($e[2]), 'prix_vente' => str_($e[3]), 'stock' => '0', 'seuil' => '',
                'peremption' => isset($e[8]) && $e[8] ? Dates::addDays(Dates::today(), $e[8]) : '', 'marque' => $e[6] ?? '', 'variante' => $e[7] ?? '', 'icone' => '', 'actif' => '1', 'note' => '', 'cree_le' => Dates::today()];
            $out[] = ['n' => $n, 'stock' => $e[5]];
        }
        Store::append('Produits', array_map(function ($x) { return $x['n']; }, $out));
        Stock::appliquer($u, array_map(function ($x) { return ['produit' => $x['n'], 'delta' => $x['stock'], 'type' => 'ajustement', 'ref' => 'exemple', 'note' => 'Stock initial']; }, $out));
        return count($out);
    }
}
