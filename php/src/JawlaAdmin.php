<?php
/**
 * API d'administration en lecture seule pour la console https://jawladev.com/admin (appel de serveur à serveur).
 * GET /jawla-admin/v1/ping et /jawla-admin/v1/clients, signées par HMAC-SHA256 avec la clé secrète JAWLA_ADMIN_KEY (≥ 32 caractères).
 * Lecture : aucune écriture dans les données (seuls le compteur d'appels, les nonces et le journal d'appels sont tenus).
 * Actions (contrat v2) : POST /evaluation et POST /licence (prolonger, fin, suspendre, réactiver, convertir), idempotentes (X-JD-Idem),
 * un seul client par action, aucune suppression ; l'ancien compte suprême reste intact.
 * Aucune donnée hors contrat : ni mot de passe, ni hash, ni jeton, ni liste d'utilisateurs, ni donnée métier.
 */
class JdErr extends Exception
{
    public $http; public $err;
    public function __construct($http, $err) { parent::__construct($err); $this->http = $http; $this->err = $err; }
}
class JawlaAdmin
{
    const API = 1;
    const MAX_CLIENTS = 2000;

    /** Clé secrète : variable d'environnement JAWLA_ADMIN_KEY (ou, à défaut, « jawla_admin_key » de config.php sur le serveur, jamais dans le dépôt). */
    public static function cle($cfg = null)
    {
        $k = getenv('JAWLA_ADMIN_KEY'); if (!$k && isset($_SERVER['JAWLA_ADMIN_KEY'])) $k = $_SERVER['JAWLA_ADMIN_KEY'];
        if (!$k && is_array($cfg) && !empty($cfg['jawla_admin_key'])) $k = $cfg['jawla_admin_key'];
        return (string) $k;
    }

    /** @return array [code HTTP, corps JSON (tableau)] */
    public static function handle($method, $path, array $hdr, $body, $cle, $now = null)
    {
        $now = $now === null ? time() : (int) $now;
        $nok = function ($code) use ($path) { self::journal($path, $code); return [$code, ['ok' => false]]; };
        if (strlen((string) $cle) < 32) return [503, ['ok' => false]];
        $raw = (string) $path; $route = rtrim($raw, '/');                // la signature porte sur le chemin tel que reçu
        $post = $route === '/jawla-admin/v1/evaluation' || $route === '/jawla-admin/v1/licence';
        $idSauv = ''; $sauv = '';
        if (preg_match('#^/jawla-admin/v1/(sauvegardes|sauvegarde|restauration)$#', $route, $m)) $sauv = $m[1];
        elseif (preg_match('#^/jawla-admin/v1/sauvegardes/(S\d{14}[a-f0-9]{8})/fichier$#', $route, $m)) { $sauv = 'fichier'; $idSauv = $m[1]; }
        $post = $post || $sauv === 'sauvegarde' || $sauv === 'restauration';
        if (!$post && !$sauv && $route !== '/jawla-admin/v1/clients' && $route !== '/jawla-admin/v1/ping') return [404, ['ok' => false]];
        if (strtoupper((string) $method) !== ($post ? 'POST' : 'GET')) return [405, ['ok' => false]];
        // 30 appels par minute (les appels refusés comptent aussi)
        if (Rate::count('JDA_RATE') >= 30) return $nok(429);
        Rate::hit('JDA_RATE', 60);
        // authentification : heure, nonce, signature (en temps constant), puis anti-rejeu
        $t = (int) (isset($hdr['x-jd-time']) ? $hdr['x-jd-time'] : 0); $n = (string) (isset($hdr['x-jd-nonce']) ? $hdr['x-jd-nonce'] : ''); $s = (string) (isset($hdr['x-jd-sig']) ? $hdr['x-jd-sig'] : '');
        if (abs($now - $t) > 120 || !preg_match('/^[a-f0-9]{16,64}$/', $n)) return $nok(401);
        $attendu = hash_hmac('sha256', strtoupper((string) $method) . "\n" . $raw . "\n" . $t . "\n" . $n . "\n" . hash('sha256', (string) $body), (string) $cle);
        if (!hash_equals($attendu, $s)) return $nok(401);
        if (Rate::count('JDN_' . $n) > 0) return $nok(401);
        Rate::hit('JDN_' . $n, 300);
        $idem = isset($hdr['x-jd-idem']) ? (string) $hdr['x-jd-idem'] : '';
        if ($sauv === 'sauvegarde' || $sauv === 'restauration') return self::actionSauv($sauv, (string) $body, $idem, $now);
        if ($post) return self::action($route, (string) $body, $idem, $now);
        if ($sauv) return self::lectureSauv($sauv, $idSauv, $path, $now);
        self::journal($path, 200);
        if (substr($route, -5) === '/ping') return [200, ['api' => self::API, 'app' => 'boutika', 'version' => Cfg::VERSION]];
        return [200, self::clients($now)];
    }

    // ---------------------------------------------------------------- Sauvegardes (règle commune des applications multisites, contrat v3)

    private static function lectureSauv($sauv, $id, $path, $now)
    {
        try {
            if ($sauv === 'fichier') $r = ['ok' => true] + Sauvegardes::lienFichier($id, $now);
            else $r = ['api' => self::API, 'app' => Sauvegardes::application(), 'version' => Sauvegardes::version(), 'sauvegardes' => Sauvegardes::lister(), 'derniere_ok' => Sauvegardes::derniereOk(), 'prochaine' => Sauvegardes::prochaine($now)];
        } catch (SauvegardesErreur $e) { $c = $e->errCode === 'INTROUVABLE' ? 404 : 400; self::journal($path, $c); return [$c, ['ok' => false, 'err' => strtolower($e->errCode)]]; }
        catch (Throwable $e) { error_log('jawla-admin : ' . $e->getMessage()); self::journal($path, 500); return [500, ['ok' => false]]; }
        self::journal($path, 200);
        return [200, $r];
    }
    /** POST /sauvegarde et /restauration. Une action déjà vue (même X-JD-Idem) renvoie le résultat déjà obtenu sans rien refaire ; seul un succès est mémorisé. */
    private static function actionSauv($route, $body, $idem, $now)
    {
        $p = '/jawla-admin/v1/' . $route;
        if (!preg_match('/^[a-f0-9]{16,64}$/', $idem)) { self::journal($p, 400); return [400, ['ok' => false, 'err' => 'idem']]; }
        $vu = Kv::get(self::kidem($idem), '');
        if ($vu !== '') { $r = json_decode($vu, true); if (is_array($r)) { self::journal($p . ' idem', $r[0]); return $r; } }
        $b = json_decode($body, true);
        if (!is_array($b)) { self::journal($p, 400); return [400, ['ok' => false, 'err' => 'corps']]; }
        try { list($code, $rep, $client) = $route === 'sauvegarde' ? self::sauvegarde($b) : self::restauration($b); }
        catch (Throwable $e) { error_log('jawla-admin : ' . $e->getMessage()); self::journal($p, 500); return [500, ['ok' => false, 'err' => 'erreur']]; }
        self::journal($p, $code);
        if ($code !== 200) return [$code, $rep];
        Db::write(function () use ($idem, $code, $rep, $route, $client) { Kv::set(self::kidem($idem), json_encode([$code, $rep])); self::journalAction($route, $client, $idem, $code); });
        return [$code, $rep];
    }
    /** {espace|"tous", type?} : lance une sauvegarde (« auto » par défaut ; « manuelle » depuis le bouton de la console). */
    private static function sauvegarde(array $b)
    {
        $esp = trim((string) (isset($b['espace']) ? $b['espace'] : '')); $type = (string) (isset($b['type']) ? $b['type'] : 'auto');
        if ($esp === '' || !in_array($type, ['auto', 'manuelle'], true)) return [400, ['ok' => false, 'err' => 'corps'], $esp ?: '-'];
        $tous = strtolower($esp) === 'tous'; $cibles = $tous ? array_map('strval', array_keys(Sauvegardes::espaces())) : [strtoupper($esp)];
        if (!$tous && !isset(Sauvegardes::espaces()[$cibles[0]])) return [404, ['ok' => false, 'err' => 'espace'], $esp];
        $faites = []; $echecs = [];
        foreach ($cibles as $c) { try { $faites[] = Sauvegardes::creer($c, $type, 'console'); } catch (Throwable $e) { error_log('jawla-admin sauvegarde ' . $c . ' : ' . $e->getMessage()); $echecs[] = ['espace' => $c, 'err' => 'echec']; } }
        if (!$faites) return [500, ['ok' => false, 'err' => 'echec', 'echecs' => $echecs], $esp];
        return [200, ['ok' => true, 'sauvegardes' => $faites, 'echecs' => $echecs], $tous ? 'tous' : $cibles[0]];
    }
    /** {id, espace, confirme} : UN espace ; refus si le fichier n'appartient pas à l'espace cible (jamais entreprise ↔ éditeur). */
    private static function restauration(array $b)
    {
        $id = (string) (isset($b['id']) ? $b['id'] : ''); $esp = strtoupper(trim((string) (isset($b['espace']) ? $b['espace'] : ''))); $conf = (string) (isset($b['confirme']) ? $b['confirme'] : '');
        if ($id === '' || $esp === '' || $esp === 'TOUS' || $conf === '') return [400, ['ok' => false, 'err' => 'corps'], $esp ?: '-'];
        try { $r = Sauvegardes::restaurer($id, $esp, $conf, 'console'); }
        catch (SauvegardesErreur $e) {
            $map = ['INTROUVABLE' => 404, 'ESPACE' => 409, 'ALTEREE' => 409, 'CONFIRMATION' => 400, 'SCHEMA' => 422];
            return [isset($map[$e->errCode]) ? $map[$e->errCode] : 400, ['ok' => false, 'err' => strtolower($e->errCode)], $esp];
        }
        return [200, ['ok' => true, 'restauration' => ['espace' => $esp, 'id' => $id] + $r], $esp];
    }

    /** Statut réel appliqué par l'application (Tenants::checkLicense) : suspendu et licence expirée bloquent l'accès. */
    public static function statut($c)
    {
        if ($c['statut'] === 'suspendu') return 'suspendu';
        if ($c['fin_licence'] !== '' && $c['fin_licence'] < Dates::today()) return 'expire';
        return $c['statut'] === 'essai' ? 'essai' : 'actif';
    }
    private static function date($v) { $v = (string) $v; return preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : null; }
    private static function iso($v) { $v = (string) $v; return preg_match('/^\d{4}-\d{2}-\d{2}T[\d:]+Z$/', $v) ? $v : null; }

    /** Types de licence et limites d'utilisateurs posés par la console (convertir) : une seule requête pour tous les clients. */
    private static function extras()
    {
        $m = [];
        foreach (Db::all('SELECT ' . Db::q('k') . ' AS k, ' . Db::q('v') . ' AS v FROM ' . Db::q(Db::t('kv')) . ' WHERE ' . Db::q('k') . ' LIKE ? OR ' . Db::q('k') . ' LIKE ?', ['JDA_TYPE_%', 'JDA_LIM_%']) as $r) if (strpos($r['k'], 'JDA_TYPE_') === 0 || strpos($r['k'], 'JDA_LIM_') === 0) $m[$r['k']] = $r['v'];
        return $m;
    }
    private static function ligne($c, array $ex)
    {
        $tid = (int) $c['id'];
        $nb = Db::one('SELECT COUNT(*) AS n FROM ' . Db::q(Db::t('agents')) . ' WHERE tenant_id = ? AND actif = ? AND type <> ?', [$tid, '1', 'vehicule']);
        $der = Db::one('SELECT MAX(derniere) AS d FROM ' . Db::q(Db::t('presence')) . ' WHERE tenant_id = ?', [$tid]);
        $mail = trim((string) $c['contact']);
        if (!validEmail_($mail)) {
            $a = Db::one('SELECT email FROM ' . Db::q(Db::t('agents')) . ' WHERE tenant_id = ? AND role = ? AND actif = ? ORDER BY id ASC', [$tid, 'admin', '1']);
            $mail = $a && validEmail_($a['email']) ? $a['email'] : null;
        }
        $type = isset($ex['JDA_TYPE_' . $c['code']]) ? $ex['JDA_TYPE_' . $c['code']] : '';
        $type = $c['statut'] === 'essai' ? 'essai' : (in_array($type, ['mensuel', 'annuel'], true) ? $type : 'autre');
        $lim = isset($ex['JDA_LIM_' . $c['code']]) && ctype_digit((string) $ex['JDA_LIM_' . $c['code']]) ? (int) $ex['JDA_LIM_' . $c['code']] : null;
        return ['id' => (string) $c['code'], 'nom' => (string) $c['nom'], 'contact_email' => $mail,
            'licence' => ['type' => $type, 'debut' => null, 'fin' => $c['fin_licence'] !== '' ? self::date($c['fin_licence']) : null, 'statut' => self::statut($c)],
            'utilisateurs' => $nb ? (int) $nb['n'] : null, 'limite_utilisateurs' => $lim, 'modules' => [], 'cree' => self::date($c['cree_le']),
            'derniere_connexion' => $der && $der['d'] ? self::iso($der['d']) : null];
    }
    public static function clients($now)
    {
        $out = []; $ex = self::extras();
        $rows = Setup::installed() ? Tenants::clientsRows() : [];
        foreach ($rows as $c) {
            if ($c['code'] === Demo::CODE) continue;                 // boutique de démonstration : pas un client
            $out[] = self::ligne($c, $ex);
            if (count($out) >= self::MAX_CLIENTS) break;
        }
        return ['api' => self::API, 'app' => 'boutika', 'version' => Cfg::VERSION, 'generated' => gmdate('Y-m-d\TH:i:s\Z', $now), 'clients' => $out];
    }

    // ---------------------------------------------------------------- Actions (contrat v2)

    /** Clé du magasin kv (colonne de 40 caractères) : empreinte de l'idem. */
    private static function kidem($idem) { return 'JDA_I_' . substr(hash('sha256', $idem), 0, 32); }

    /** Client visé par une action : un seul, jamais l'espace de l'éditeur ni la démonstration. */
    private static function client($id)
    {
        $c = Setup::installed() ? Tenants::find(Tenants::normCode($id)) : null;
        if (!$c || $c['principal'] === '1' || $c['code'] === Demo::CODE) throw new JdErr(404, 'client');
        return $c;
    }
    private static function dateOk($d) { return is_string($d) && preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $d, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]); }
    private static function entier($v, $min, $max) { return (is_int($v) || (is_string($v) && ctype_digit($v))) && (int) $v >= $min && (int) $v <= $max ? (int) $v : null; }
    private static function jour($decalage = 0) { return gmdate('Y-m-d', time() + Dates::$offset + $decalage * 86400); }

    /** Exécute une action idempotente. @return array [code HTTP, corps] */
    private static function action($route, $body, $idem, $now)
    {
        if (!preg_match('/^[a-f0-9]{16,64}$/', $idem)) return [400, ['ok' => false, 'err' => 'idem']];
        $b = json_decode($body, true);
        if (!is_array($b) || (array_keys($b) === range(0, count($b) - 1) && count($b))) return [400, ['ok' => false, 'err' => 'corps']];
        $mail = null; $act = substr($route, strrpos($route, '/') + 1);
        $res = Db::write(function () use ($route, $b, $idem, &$mail, &$act) {
            $vu = Kv::get(self::kidem($idem), '');
            if ($vu !== '') { $r = json_decode($vu, true); if (is_array($r)) return $r; }        // déjà vue : même résultat, rien n'est refait
            try {
                if ($route === '/jawla-admin/v1/evaluation') { $r = self::evaluation($b, $mail); $client = $r['client']['id']; }
                else { $r = self::licence($b); $client = $r['client']['id']; $act = (string) $b['action']; }
                $r = [200, $r];
            } catch (JdErr $e) { $r = [$e->http, ['ok' => false, 'err' => $e->err]]; $client = isset($b['id']) && is_string($b['id']) ? Tenants::normCode($b['id']) : ''; $mail = null; }
            Kv::set(self::kidem($idem), json_encode($r));
            self::journalAction($act, $client, $idem, $r[0]);
            return $r;
        });
        if ($mail) { try { Mail::send($mail); } catch (Throwable $e) { error_log('jawla-admin : e-mail non envoyé : ' . $e->getMessage()); } }   // après validation des écritures
        return [$res[0], $res[1]];
    }

    /** Crée l'espace d'essai et son administrateur ; l'invitation (lien pour choisir le mot de passe) part par e-mail, jamais de mot de passe. */
    private static function evaluation(array $b, &$mail)
    {
        foreach (['nom', 'contact_email', 'jours'] as $k) if (!array_key_exists($k, $b)) throw new JdErr(400, 'corps');
        $nom = is_string($b['nom']) ? trim(preg_replace('/\s+/u', ' ', $b['nom'])) : ''; $email = is_string($b['contact_email']) ? strtolower(trim($b['contact_email'])) : ''; $jours = self::entier($b['jours'], 1, 60);
        if ($nom === '' || mb_strlen($nom, 'UTF-8') > 120 || !validEmail_($email) || $jours === null) throw new JdErr(422, 'valeurs');
        $ed = self::editeur();
        $base = strtoupper(substr(preg_replace('/[^A-Z0-9]/', '', strtoupper(iconv('UTF-8', 'ASCII//TRANSLIT', $nom) ?: $nom)), 0, 10)); if (strlen($base) < 2) $base = 'ESSAI';
        for ($i = 0; $i < 20; $i++) { $code = $base . ($i === 0 ? '' : random_int(10, 999)); if (Tenants::validCode($code) && !Tenants::find($code)) break; $code = null; }
        if (!$code) throw new JdErr(409, 'impossible');
        $fin = self::jour($jours);
        Store::setTenant(1, '');
        try { $r = Tenants::create($ed, ['code' => $code, 'nom' => $nom, 'admin_email' => $email, 'admin_nom' => 'Gérant ' . $nom, 'admin_password' => bin2hex(random_bytes(12)), 'statut' => 'essai', 'fin_licence' => $fin, 'contact' => $email]); }
        catch (HttpErr $e) { throw new JdErr(422, 'valeurs'); }
        Store::setTenant(1, '');
        $c = Tenants::find($code);
        $token = self::inviter($c, $email);
        $lien = self::base() . '?c=' . $code . '#/invitation/' . $token;
        $mail = ['to' => $email, 'replyTo' => 'boutika@jawladev.com', 'cta' => ['label' => 'Choisir mon mot de passe', 'url' => $lien], 'subject' => 'Votre espace d\'essai Boutika — ' . $nom,
            'body' => "Bonjour,\n\nVotre espace d'essai Boutika « $nom » est prêt jusqu'au " . implode('/', array_reverse(explode('-', $fin))) . ".\nCode entreprise : $code\nIdentifiant : $email\n\nPour choisir votre mot de passe et vous connecter (lien valable 7 jours, à usage unique) :\n$lien\n\nYour Boutika trial space is ready. Use the link above to choose your password.\nمساحة التجربة جاهزة. استخدم الرابط أعلاه لاختيار كلمة المرور."];
        return ['ok' => true, 'client' => self::ligne($c, self::extras())];
    }

    private static function licence(array $b)
    {
        if (!isset($b['id']) || !is_string($b['id']) || !isset($b['action']) || !is_string($b['action'])) throw new JdErr(400, 'corps');
        $c = self::client($b['id']); $code = $c['code']; $tb = Db::q(Db::t('tenants'));
        $maj = function (array $champs) use ($c, $tb) { $set = []; $val = []; foreach ($champs as $k => $v) { $set[] = Db::q($k) . ' = ?'; $val[] = $v; } $val[] = (int) $c['id']; Db::run('UPDATE ' . $tb . ' SET ' . implode(', ', $set) . ' WHERE id = ?', $val); };
        switch ($b['action']) {
            case 'prolonger':
                $n = array_key_exists('jours', $b) ? self::entier($b['jours'], 1, 3650) : null; if ($n === null) throw new JdErr(422, 'valeurs');
                $depart = $c['fin_licence'] !== '' && $c['fin_licence'] > self::jour() ? $c['fin_licence'] : self::jour();
                $maj(['fin_licence' => gmdate('Y-m-d', strtotime($depart . ' +' . $n . ' days'))]);
                break;
            case 'fin':
                if (!array_key_exists('date', $b) || !self::dateOk($b['date']) || $b['date'] < '2000-01-01') throw new JdErr(422, 'valeurs');
                $maj(['fin_licence' => $b['date']]);
                break;
            case 'suspendre':
                if ($c['statut'] === 'suspendu') throw new JdErr(409, 'action');
                Kv::set('JDA_PREV_' . $code, $c['statut']); $maj(['statut' => 'suspendu']);
                break;
            case 'reactiver':
                if ($c['statut'] !== 'suspendu') throw new JdErr(409, 'action');
                $prev = Kv::get('JDA_PREV_' . $code, 'actif'); $maj(['statut' => $prev === 'essai' ? 'essai' : 'actif']);
                break;
            case 'convertir':
                $type = isset($b['type']) && is_string($b['type']) ? $b['type'] : ''; $lim = null;
                if (!in_array($type, ['mensuel', 'annuel'], true) || !array_key_exists('fin', $b) || !self::dateOk($b['fin']) || $b['fin'] <= self::jour()) throw new JdErr(422, 'valeurs');
                if (array_key_exists('limite_utilisateurs', $b) && $b['limite_utilisateurs'] !== null) { $lim = self::entier($b['limite_utilisateurs'], 1, 100000); if ($lim === null) throw new JdErr(422, 'valeurs'); }
                if ($c['statut'] !== 'essai') throw new JdErr(409, 'deja_payant');                // déjà payant (ou suspendu)
                $maj(['statut' => 'actif', 'fin_licence' => $b['fin']]); Kv::set('JDA_TYPE_' . $code, $type); if ($lim !== null) Kv::set('JDA_LIM_' . $code, (string) $lim);
                break;
            default: throw new JdErr(422, 'action');
        }
        return ['ok' => true, 'client' => self::ligne(Tenants::find($code), self::extras())];
    }

    /** Compte de l'éditeur (agit comme lui, sans connexion) : seul moyen de créer un espace avec les règles existantes. */
    private static function editeur()
    {
        Store::setTenant(1, '');
        $mails = array_values(array_filter(preg_split('/[\s,;]+/', strtolower(Kv::get('OWNER_EMAILS')))));
        $a = $mails ? Agents::byEmail($mails[0]) : null;
        if (!$a) throw new JdErr(409, 'impossible');
        return $a;
    }
    /** Adresse publique du site (avec le / final) ; jamais celle de la route d'administration. */
    public static function adresse() { return self::base(); }
    private static function base()
    {
        $u = isset(Db::$cfg['app_shell_url']) ? (string) Db::$cfg['app_shell_url'] : '';
        if ($u === '') $u = 'https://boutika.jawladev.com/';
        return rtrim($u, '/') . '/';
    }

    // ---------------------------------------------------------------- Invitation : choisir son mot de passe (lien à usage unique, 7 jours)

    private static function inviter($c, $email)
    {
        $keep = [Store::tenantId(), Store::tenantCode()]; Store::setTenant((int) $c['id'], $c['code']);
        try { $a = Agents::byEmail($email); } finally { Store::setTenant($keep[0], $keep[1]); }
        $token = bin2hex(random_bytes(24));
        Kv::set('JDA_V_' . substr(hash('sha256', $token), 0, 32), json_encode(['code' => $c['code'], 'agent' => $a['id'], 'exp' => time() + 7 * 86400]));
        return $token;
    }
    private static function invitation($token)
    {
        if (Rate::count('INV_FAILS') >= 30) throw httpErr_('Trop de tentatives : réessayez dans 10 minutes');
        $tk = preg_match('/^[a-f0-9]{48}$/', (string) $token) ? (string) $token : '';
        $r = $tk !== '' ? json_decode(Kv::get('JDA_V_' . substr(hash('sha256', $tk), 0, 32), ''), true) : null;
        if (!is_array($r) || (int) $r['exp'] < time()) { Rate::hit('INV_FAILS', 600); throw httpErr_("Lien d'invitation invalide ou expiré"); }
        return [$tk, $r];
    }
    /** Public : à qui est destiné ce lien ? (nom de la boutique, e-mail de connexion) */
    public static function invitationInfo($token)
    {
        list($tk, $r) = self::invitation($token);
        $keep = [Store::tenantId(), Store::tenantCode()]; $c = Tenants::use_($r['code']);
        try { $a = Agents::get($r['agent']); return ['nom' => $c['nom'], 'code' => $c['code'], 'email' => $a ? $a['email'] : ''];
        } finally { Store::setTenant($keep[0], $keep[1]); }
    }
    /** Public : choisit le mot de passe (une seule fois) et ouvre la session. */
    public static function invitationAccepter($token, $password)
    {
        return Db::write(function () use ($token, $password) {
            list($tk, $r) = self::invitation($token);
            Tenants::use_($r['code']); $a = Agents::get($r['agent']); if (!$a) throw httpErr_("Lien d'invitation invalide ou expiré");
            Agents::setPassword(null, $a['id'], (string) $password);
            Kv::set('JDA_V_' . substr(hash('sha256', $tk), 0, 32), '');                                   // usage unique
            $a = Agents::get($a['id']); Auth::noteLogin($r['code'], $a);
            return Auth::openSession($r['code'], $a);
        });
    }

    /** Journal des actions (date, action, client, idem, résultat) : les 200 dernières. */
    private static function journalAction($act, $client, $idem, $code)
    {
        $l = json_decode(Kv::get('JDA_ACT_LOG', '[]'), true); if (!is_array($l)) $l = [];
        array_unshift($l, [gmdate('Y-m-d\TH:i:s\Z'), (string) $act, (string) $client, (string) $idem, (int) $code]);
        Kv::set('JDA_ACT_LOG', json_encode(array_slice($l, 0, 200)));
    }

    /** Journal des appels (date, chemin, résultat ; jamais la clé) : les 100 derniers, dans la table kv. */
    public static function journal($path, $code)
    {
        try {
            $l = json_decode(Kv::get('JDA_LOG', '[]'), true); if (!is_array($l)) $l = [];
            array_unshift($l, [gmdate('Y-m-d\TH:i:s\Z'), (string) $path, (int) $code]);
            Kv::set('JDA_LOG', json_encode(array_slice($l, 0, 100)));
        } catch (Throwable $e) { /* le journal ne doit jamais bloquer la réponse */ }
    }
}
