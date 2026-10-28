<?php
/** Connexion PDO (MySQL / MariaDB, ou SQLite pour les essais) et petits outils. */
class Db
{
    public static $pdo;
    public static $driver = 'mysql';
    public static $prefix = 'bk_';
    public static $cfg = [];
    private static $depth = 0;
    private static $lockName = '';

    public static function connect(array $cfg)
    {
        self::$cfg = $cfg; self::$prefix = isset($cfg['db_prefix']) ? $cfg['db_prefix'] : 'bk_';
        Dates::$tz = isset($cfg['timezone']) ? $cfg['timezone'] : 'Africa/Algiers';
        if (!empty($cfg['dsn'])) $dsn = $cfg['dsn'];
        else $dsn = 'mysql:host=' . $cfg['db_host'] . ';dbname=' . $cfg['db_name'] . ';charset=utf8mb4' . (!empty($cfg['db_port']) ? ';port=' . $cfg['db_port'] : '');
        self::$driver = strpos($dsn, 'sqlite') === 0 ? 'sqlite' : 'mysql';
        $opt = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC];
        if (self::$driver === 'mysql') { $opt[PDO::ATTR_EMULATE_PREPARES] = false; $opt[PDO::MYSQL_ATTR_INIT_COMMAND] = "SET NAMES utf8mb4, time_zone = '+00:00'"; }
        self::$pdo = new PDO($dsn, isset($cfg['db_user']) ? $cfg['db_user'] : null, isset($cfg['db_pass']) ? $cfg['db_pass'] : null, $opt);
        if (self::$driver === 'sqlite') { self::$pdo->exec('PRAGMA foreign_keys = OFF'); self::$pdo->exec('PRAGMA busy_timeout = 8000'); }
    }
    public static function t($name) { return self::$prefix . $name; }
    public static function q($ident) { return self::$driver === 'mysql' ? '`' . $ident . '`' : '"' . $ident . '"'; }

    public static function all($sql, array $args = [])
    {
        $st = self::$pdo->prepare($sql); $st->execute($args);
        return $st->fetchAll();
    }
    public static function one($sql, array $args = [])
    {
        $r = self::all($sql, $args); return $r ? $r[0] : null;
    }
    public static function run($sql, array $args = [])
    {
        $st = self::$pdo->prepare($sql); $st->execute($args); return $st->rowCount();
    }
    public static function lastId() { return (int) self::$pdo->lastInsertId(); }

    /** Transaction + verrou d'écriture (une seule écriture à la fois, comme le verrou du script Apps Script). */
    public static function write(callable $fn)
    {
        if (self::$depth > 0) return $fn();
        self::$depth = 1;
        try {
            if (self::$driver === 'mysql') { self::$pdo->query("SELECT GET_LOCK('boutika_write', 20)")->fetchAll(); self::$pdo->beginTransaction(); }
            else self::$pdo->exec('BEGIN IMMEDIATE');
            $r = $fn();
            if (self::$driver === 'mysql') self::$pdo->commit(); else self::$pdo->exec('COMMIT');
            return $r;
        } catch (Throwable $e) {
            try { if (self::$driver === 'mysql') { if (self::$pdo->inTransaction()) self::$pdo->rollBack(); } else self::$pdo->exec('ROLLBACK'); } catch (Throwable $e2) { /* déjà annulée */ }
            throw $e;
        } finally {
            self::$depth = 0;
            if (self::$driver === 'mysql') { try { self::$pdo->query("SELECT RELEASE_LOCK('boutika_write')")->fetchAll(); } catch (Throwable $e3) { /* ignore */ } }
        }
    }
    /** Crée les tables manquantes (idempotent). */
    public static function createSchema()
    {
        foreach (Schema::ddl(self::$prefix, self::$driver) as $sql) {
            try { self::$pdo->exec($sql); } catch (PDOException $e) { if (stripos($sql, 'CREATE INDEX') !== 0) throw $e; /* index déjà présent */ }
        }
    }
}
