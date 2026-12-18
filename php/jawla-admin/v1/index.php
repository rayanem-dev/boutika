<?php
/** Point d'entrée de l'API d'administration (lecture seule) : GET /jawla-admin/v1/ping, /clients, /sauvegardes, POST /evaluation, /licence, /sauvegarde, /restauration. Voir src/JawlaAdmin.php. */
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
function jd_fin($code, $body) { http_response_code($code); echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https') || (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443);
if (!$https) jd_fin(403, ['ok' => false]);                      // HTTPS seulement, jamais de redirection
require dirname(__DIR__, 2) . '/src/bootstrap.php';
try { $cfg = boutika_boot(); } catch (Throwable $e) { jd_fin(503, ['ok' => false]); }
$chemin = (string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
// Téléchargement d'une sauvegarde : lien signé à usage unique (5 minutes), jamais public ; HTTPS déjà exigé plus haut.
if (preg_match('#/jawla-admin/v1/telechargement/([a-f0-9]{32})$#', $chemin, $mt)) {
    try { $f = $_SERVER['REQUEST_METHOD'] === 'GET' ? Sauvegardes::fichierParJeton($mt[1]) : null; } catch (Throwable $e) { error_log('jawla-admin : ' . $e->getMessage()); $f = null; }
    if (!$f) jd_fin(404, ['ok' => false]);
    header('Content-Type: application/octet-stream'); header('Content-Disposition: attachment; filename="' . $f['nom'] . '"'); header('Content-Length: ' . strlen($f['octets'])); header('X-Content-SHA256: ' . $f['sha256']);
    echo $f['octets']; exit;
}
$cle = JawlaAdmin::cle($cfg);
$hdr = ['x-jd-time' => isset($_SERVER['HTTP_X_JD_TIME']) ? $_SERVER['HTTP_X_JD_TIME'] : '', 'x-jd-nonce' => isset($_SERVER['HTTP_X_JD_NONCE']) ? $_SERVER['HTTP_X_JD_NONCE'] : '', 'x-jd-sig' => isset($_SERVER['HTTP_X_JD_SIG']) ? $_SERVER['HTTP_X_JD_SIG'] : '', 'x-jd-idem' => isset($_SERVER['HTTP_X_JD_IDEM']) ? $_SERVER['HTTP_X_JD_IDEM'] : ''];
try { list($code, $body) = JawlaAdmin::handle($_SERVER['REQUEST_METHOD'], $chemin, $hdr, (string) file_get_contents('php://input'), $cle); }
catch (Throwable $e) { error_log('jawla-admin : ' . $e); jd_fin(503, ['ok' => false]); }
jd_fin($code, $body);
