<?php
/**
 * Pilotage pour les essais automatiques (tests/aide.js) : une opération JSON sur l'entrée standard, la réponse JSON sur la sortie.
 * Opérations : rpc, get, install, setParams, setProp, clearLimits, mails, clearMails. La base vient de BOUTIKA_CONFIG.
 */
require __DIR__ . '/../src/bootstrap.php';
$req = json_decode(stream_get_contents(STDIN), true);
$cfg = boutika_boot();
switch ($req['op']) {
    case 'rpc': $out = Main::rpc(isset($req['token']) ? $req['token'] : null, $req['fn'], isset($req['args']) ? $req['args'] : []); break;
    case 'get': $out = Main::get($req['q']); break;
    case 'install': Setup::install($req['email'], $req['password'], $req['nom']); $out = true; break;
    case 'setParams': Store::setTenant(1, ''); Db::write(function () use ($req) { Params::set($req['params']); }); $out = true; break;
    case 'setProp': Db::createSchema(); Db::write(function () use ($req) { Kv::set($req['k'], $req['v']); }); $out = true; break;
    case 'clearLimits': Db::run('DELETE FROM ' . Db::q(Db::t('ratelimit'))); $out = true; break;
    case 'mails': $f = $cfg['mail_log']; $out = is_file($f) ? array_values(array_filter(array_map(function ($l) { return json_decode($l, true); }, file($f, FILE_IGNORE_NEW_LINES)))) : []; break;
    case 'clearMails': @unlink($cfg['mail_log']); $out = true; break;
    case 'jawla': list($code, $b) = JawlaAdmin::handle($req['method'], $req['path'], isset($req['headers']) ? $req['headers'] : [], isset($req['body']) ? $req['body'] : '', isset($req['key']) ? $req['key'] : '', isset($req['now']) ? $req['now'] : null); $out = ['code' => $code, 'body' => $b]; break;
    case 'telechargement': $f = Sauvegardes::fichierParJeton((string) $req['token']); $out = $f ? ['nom' => $f['nom'], 'sha256' => $f['sha256'], 'taille' => strlen($f['octets']), 'octets_b64' => base64_encode($f['octets'])] : null; break;
    case 'prospectSeed': Store::setTenant(1, ''); try { $out = Db::write(function () use ($req) { return Prospects::soumettre($req['fiche']); }); } catch (HttpErr $e) { $out = ['ok' => false, 'error' => $e->getMessage()]; } break;   // essais seulement : le dépôt public a été retiré (1.2.12)
    case 'jawlaActions': $out = json_decode(Kv::get('JDA_ACT_LOG', '[]'), true); break;
    case 'jawlaLog': $out = json_decode(Kv::get('JDA_LOG', '[]'), true); break;
    default: $out = ['error' => 'op inconnue'];
}
echo json_encode($out, JSON_UNESCAPED_UNICODE);
