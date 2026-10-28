<?php
/** Petites valeurs communes (équivalent des propriétés du script) et limites de fréquence (équivalent du cache du script). */
class Kv
{
    public static function get($k, $default = '')
    {
        try { $r = Db::one('SELECT ' . Db::q('v') . ' AS v FROM ' . Db::q(Db::t('kv')) . ' WHERE ' . Db::q('k') . ' = ?', [$k]); }
        catch (PDOException $e) { return $default; }      // tables pas encore créées (avant l'installation)
        return $r ? (string) $r['v'] : $default;
    }
    public static function set($k, $v)
    {
        $t = Db::q(Db::t('kv')); $kk = Db::q('k'); $vv = Db::q('v');
        if (Db::one('SELECT 1 AS x FROM ' . $t . ' WHERE ' . $kk . ' = ?', [$k])) Db::run('UPDATE ' . $t . ' SET ' . $vv . ' = ? WHERE ' . $kk . ' = ?', [(string) $v, $k]);
        else Db::run('INSERT INTO ' . $t . ' (' . $kk . ',' . $vv . ') VALUES (?,?)', [$k, (string) $v]);
    }
}
class Rate
{
    private static function tbl() { return Db::q(Db::t('ratelimit')); }
    /** Nombre d'essais déjà comptés pour cette clé (fenêtre en cours). */
    public static function count($k)
    {
        $r = Db::one('SELECT n, expires FROM ' . self::tbl() . ' WHERE ' . Db::q('k') . ' = ?', [$k]);
        if (!$r || (int) $r['expires'] < time() + Dates::$offset) return 0;
        return (int) $r['n'];
    }
    public static function hit($k, $ttl)
    {
        $n = self::count($k) + 1; $exp = time() + Dates::$offset + $ttl; $t = self::tbl(); $kk = Db::q('k');
        if (Db::one('SELECT 1 AS x FROM ' . $t . ' WHERE ' . $kk . ' = ?', [$k])) {
            // la fenêtre court depuis le premier essai : on ne la repousse pas
            $r = Db::one('SELECT expires FROM ' . $t . ' WHERE ' . $kk . ' = ?', [$k]);
            $keep = (int) $r['expires'] >= time() + Dates::$offset && $n > 1 ? (int) $r['expires'] : $exp;
            Db::run('UPDATE ' . $t . ' SET n = ?, expires = ? WHERE ' . $kk . ' = ?', [$n, $keep, $k]);
        } else Db::run('INSERT INTO ' . $t . ' (' . $kk . ', n, expires) VALUES (?,?,?)', [$k, $n, $exp]);
        return $n;
    }
    public static function clear($k) { Db::run('DELETE FROM ' . self::tbl() . ' WHERE ' . Db::q('k') . ' = ?', [$k]); }
    public static function purge() { Db::run('DELETE FROM ' . self::tbl() . ' WHERE expires < ?', [time() + Dates::$offset]); }
}
