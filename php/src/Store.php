<?php
/**
 * Accès aux données de la boutique courante (port de serveur/Store.gs) : mêmes noms de tables et mêmes lignes « tout en texte »
 * que la version Apps Script, pour que le reste du code reste identique. Chaque requête est limitée à la boutique courante (tenant_id).
 */
class Store
{
    private static $tenantId = 0;
    private static $tenantCode = '';

    public static function setTenant($id, $code) { self::$tenantId = (int) $id; self::$tenantCode = (string) $code; }
    public static function tenantCode() { return self::$tenantCode; }
    public static function tenantId() { return self::$tenantId; }
    /** Vrai dans l'espace de l'éditeur (le premier espace, celui qui porte l'annuaire). */
    public static function isMaster() { return self::$tenantId === 1; }
    public static function reset() { /* aucun cache entre deux requêtes */ }
    public static function withMaster(callable $fn)
    {
        $keep = [self::$tenantId, self::$tenantCode]; self::$tenantId = 1; self::$tenantCode = '';
        try { return $fn(); } finally { self::$tenantId = $keep[0]; self::$tenantCode = $keep[1]; }
    }

    private static function def($name)
    {
        static $defs = null; if ($defs === null) $defs = Schema::tenantTables();
        if (!isset($defs[$name])) throw new Exception('Onglet inconnu : ' . $name);
        return $defs[$name];
    }
    public static function cols($name) { return array_keys(self::def($name)[1]); }
    private static function tbl($name) { return Db::t(self::def($name)[0]); }
    private static function norm(array $row, array $cols)
    {
        $o = []; foreach ($cols as $c) $o[$c] = isset($row[$c]) ? str_($row[$c]) : ''; return $o;
    }
    private static function select($name, $where = '', array $args = [], $order = 'seq ASC', $limit = '')
    {
        $cols = self::cols($name);
        $sql = 'SELECT ' . implode(',', array_map(['Db', 'q'], $cols)) . ' FROM ' . Db::q(self::tbl($name)) . ' WHERE tenant_id = ?' . ($where ? ' AND ' . $where : '') . ' ORDER BY ' . $order . ($limit ? ' LIMIT ' . (int) $limit : '');
        $rows = Db::all($sql, array_merge([self::$tenantId], $args));
        return array_map(function ($r) use ($cols) { return self::norm($r, $cols); }, $rows);
    }

    public static function readTable($name) { return self::select($name); }
    /** Dernières lignes (ordre chronologique). */
    public static function tail($name, $n)
    {
        return array_reverse(self::select($name, '', [], 'seq DESC', (int) $n));
    }
    /** Lignes dont le jour est >= $jour (journaux : ventes, mouvements…), ordre chronologique. */
    public static function since($name, $jour) { return self::select($name, Db::q('jour') . ' >= ?', [(string) $jour]); }

    public static function append($name, $rows)
    {
        if (!$rows) return;
        if (!isset($rows[0])) $rows = [$rows];
        $cols = self::cols($name); $t = Db::q(self::tbl($name));
        $sql = 'INSERT INTO ' . $t . ' (tenant_id,' . implode(',', array_map(['Db', 'q'], $cols)) . ') VALUES (?' . str_repeat(',?', count($cols)) . ')';
        $st = Db::$pdo->prepare($sql);
        foreach ($rows as $r) { $r = self::norm($r, $cols); $st->execute(array_merge([self::$tenantId], array_values($r))); }
    }
    public static function upsertMany($name, array $objs)
    {
        $cols = self::cols($name); $key = $cols[0]; $t = Db::q(self::tbl($name));
        foreach ($objs as $o) {
            $o = self::norm($o, $cols);
            $set = []; $args = []; foreach ($cols as $c) { if ($c === $key) continue; $set[] = Db::q($c) . ' = ?'; $args[] = $o[$c]; }
            $exists = Db::one('SELECT 1 AS x FROM ' . $t . ' WHERE tenant_id = ? AND ' . Db::q($key) . ' = ?', [self::$tenantId, $o[$key]]);
            if ($exists) { if ($set) Db::run('UPDATE ' . $t . ' SET ' . implode(',', $set) . ' WHERE tenant_id = ? AND ' . Db::q($key) . ' = ?', array_merge($args, [self::$tenantId, $o[$key]])); }
            else self::append($name, [$o]);
        }
    }
    public static function upsert($name, array $obj) { self::upsertMany($name, [$obj]); }
    public static function remove($name, $id)
    {
        $key = self::cols($name)[0];
        Db::run('DELETE FROM ' . Db::q(self::tbl($name)) . ' WHERE tenant_id = ? AND ' . Db::q($key) . ' = ?', [self::$tenantId, (string) $id]);
    }
    /** Supprime toutes les données d'une boutique (suppression d'un client). */
    public static function purgeTenant($tenantId)
    {
        foreach (Schema::tenantTables() as $def) Db::run('DELETE FROM ' . Db::q(Db::t($def[0])) . ' WHERE tenant_id = ?', [(int) $tenantId]);
        Db::run('DELETE FROM ' . Db::q(Db::t('presence')) . ' WHERE tenant_id = ?', [(int) $tenantId]);
    }
    public static function countTables() { return count(Schema::tenantTables()) + 1; }
}
