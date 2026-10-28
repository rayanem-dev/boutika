<?php
/** Point d'entrée de l'API (même contrat que le déploiement Apps Script) : POST { token, fn, args } -> { ok, data } ; GET ?ping | ?resolve=CODE | ?entreprises | ?prospect=… */
require __DIR__ . '/src/bootstrap.php';
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
try { $cfg = boutika_boot(); } catch (Throwable $e) { http_response_code(500); echo json_encode(['ok' => false, 'error' => 'Configuration manquante ou base inaccessible']); error_log('Boutika boot : ' . $e); exit; }
if (!empty($cfg['cors_origin'])) { header('Access-Control-Allow-Origin: ' . $cfg['cors_origin']); header('Access-Control-Allow-Headers: Content-Type'); }
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $b = json_decode(file_get_contents('php://input'), true);
    if (!is_array($b)) { echo json_encode(['ok' => false, 'error' => 'Requête illisible']); exit; }
    $out = Main::rpc(isset($b['token']) ? $b['token'] : null, isset($b['fn']) ? $b['fn'] : '', isset($b['args']) ? $b['args'] : []);
} else $out = Main::get($_GET);
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
