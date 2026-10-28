<?php
/** Utilitaires communs (port de serveur/Util.gs) : erreurs, identifiants, dates, nombres. */

class HttpErr extends Exception
{
    public $errCode;
    public function __construct($message, $code = 'ERREUR') { parent::__construct($message); $this->errCode = $code; }
}
function httpErr_($message, $code = 'ERREUR') { return new HttpErr($message, $code); }

function newId_($prefix = '')
{
    $t = substr(base_convert((string) (int) (microtime(true) * 1000), 10, 36), -6);
    return ($prefix !== '' ? $prefix . '-' : '') . $t . substr(bin2hex(random_bytes(3)), 0, 5);
}

/** Nombre : int si entier, sinon float (le JSON reste identique à celui de la version Apps Script). */
function num_($v)
{
    if (is_int($v)) return $v;
    $s = trim(str_replace(',', '.', is_bool($v) ? ($v ? '1' : '0') : (string) ($v === null ? '' : $v)));
    if ($s === '' || !is_numeric($s)) return 0;
    $f = $s + 0;
    if (is_float($f) && (is_nan($f) || is_infinite($f))) return 0;
    if (is_float($f) && floor($f) === $f && abs($f) < 1e15) return (int) $f;
    return $f;
}
function round2_($n) { $r = floor(((float) $n + PHP_FLOAT_EPSILON) * 100 + 0.5) / 100; return num_($r); }
function round3_($n) { $r = floor(((float) $n + PHP_FLOAT_EPSILON) * 1000 + 0.5) / 1000; return num_($r); }
/** Texte d'un nombre pour la base (sans zéros inutiles). */
function numstr_($x)
{
    $s = rtrim(rtrim(number_format((float) $x, 3, '.', ''), '0'), '.');
    return ($s === '' || $s === '-' || $s === '-0') ? '0' : $s;
}
function str_($v)
{
    if ($v === null) return '';
    if (is_bool($v)) return $v ? '1' : '0';
    if (is_float($v)) return numstr_($v);
    return (string) $v;
}
function clip_($v, $n)
{
    $s = trim(preg_replace('/[\x00-\x1f]+/', ' ', str_($v)));
    return function_exists('mb_substr') ? mb_substr($s, 0, $n, 'UTF-8') : substr($s, 0, $n);
}
/** Clé de tri insensible à la casse et aux accents (équivalent de localeCompare « base » du français). */
function fold_($s)
{
    return strtr(mb_strtolower((string) $s, 'UTF-8'), ['à' => 'a', 'â' => 'a', 'ä' => 'a', 'á' => 'a', 'ç' => 'c', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'î' => 'i', 'ï' => 'i', 'í' => 'i', 'ô' => 'o', 'ö' => 'o', 'ó' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ú' => 'u', 'ÿ' => 'y', 'œ' => 'oe', 'æ' => 'ae']);
}
function bool_($v) { return $v === true || $v === 1 || $v === '1' || $v === 'true'; }
function email_($v) { return strtolower(trim(str_($v))); }
function validEmail_($v) { return (bool) preg_match('/^\S+@\S+\.\S+$/', (string) $v); }
function arg_($a, $i, $default = null) { return array_key_exists($i, $a) ? $a[$i] : $default; }
/** Valeur d'un tableau (équivalent de o.x en JavaScript : absent = null). */
function g_($o, $k) { return is_array($o) && array_key_exists($k, $o) ? $o[$k] : null; }

class Dates
{
    public static $offset = 0;          // secondes ajoutées à l'heure (démonstration : ventes des jours passés)
    public static $tz = 'Africa/Algiers';
    private static function dt() { return new DateTime('@' . (time() + self::$offset)); }
    public static function fmt($f) { $d = self::dt(); $d->setTimezone(new DateTimeZone(self::$tz)); return $d->format($f); }
    public static function today() { return self::fmt('Y-m-d'); }
    public static function now() { return self::fmt('Y-m-d H:i:s'); }
    public static function addDays($iso, $n)
    {
        $d = new DateTime($iso . ' 12:00:00', new DateTimeZone('UTC')); $d->modify(($n >= 0 ? '+' : '') . (int) $n . ' day'); return $d->format('Y-m-d');
    }
    public static function valid($s)
    {
        $s = (string) $s; if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $s)) return false;
        $p = explode('-', $s); return checkdate((int) $p[1], (int) $p[2], (int) $p[0]);
    }
    public static function diffDays($a, $b)
    {
        return (int) round((strtotime($a . ' 00:00:00 UTC') - strtotime($b . ' 00:00:00 UTC')) / 86400);
    }
}
