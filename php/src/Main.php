<?php
/**
 * Répartiteur d'appels (port de serveur/Main.gs) : rpc(jeton, fonction, arguments) -> { ok, data } | { ok:false, error, code }.
 * Chaque fonction déclare ses profils autorisés (roles) et si elle écrit (write : transaction + verrou).
 */
class Main
{
    const STAFF = ['admin', 'chef']; const VENTE = ['admin', 'chef', 'agent']; const TOUS = ['admin', 'chef', 'agent', 'livreur'];

    public static function rpc($token, $fn, $args)
    {
        try { return ['ok' => true, 'data' => self::dispatch((string) $token, (string) $fn, is_array($args) ? array_values($args) : [])]; }
        catch (HttpErr $e) { return ['ok' => false, 'error' => $e->getMessage(), 'code' => $e->errCode]; }
        catch (SauvegardesErreur $e) { return ['ok' => false, 'error' => $e->getMessage(), 'code' => $e->errCode ?: 'ERREUR']; }
        catch (Throwable $e) { error_log('Boutika rpc ' . $fn . ' : ' . $e); return ['ok' => false, 'error' => 'Erreur du serveur', 'code' => 'ERREUR']; }
    }
    private static function dispatch($token, $fn, $a)
    {
        Store::setTenant(1, '');
        $pub = self::publicFns();
        if (isset($pub[$fn])) { $f = $pub[$fn]; return $fn === 'prospect' ? Db::write(function () use ($f, $a) { return $f($a); }) : $f($a); }
        $h = self::handlers();
        if (!isset($h[$fn])) throw httpErr_('Fonction inconnue : ' . $fn);
        $hd = $h[$fn];
        $exec = function () use ($hd, $token, $a) {
            $u = Auth::resume($token);
            if (!in_array($u['role'], $hd[0], true)) throw httpErr_("Accès refusé : ce profil n'a pas ce droit", 'FORBIDDEN');
            return $hd[1]($u, $a);
        };
        return !empty($hd[2]) ? Db::write($exec) : $exec();
    }
    // Fonctions publiques (sans session).
    private static function publicFns()
    {
        return [
            'appInfo' => function ($a) {
                $info = ['installe' => Setup::installed(), 'version' => Cfg::VERSION, 'shell' => Cfg::shellUrl(), 'copyright' => Cfg::COPYRIGHT, 'nom' => Cfg::NOM, 'multi' => false, 'prestataire' => '', 'demo' => true];
                if (!$info['installe']) return $info;
                $info['multi'] = Tenants::multi(); $code = arg_($a, 0);
                if (!$info['multi'] || $code) { Tenants::use_($code); $info['prestataire'] = Params::get()['prestataire_nom']; }
                Store::setTenant(1, ''); return $info;
            },
            'login' => function ($a) { return Auth::login(arg_($a, 0), arg_($a, 1), arg_($a, 2)); },
            'install' => function ($a) {
                $cle = Kv::get('INSTALL_KEY') ?: (string) (isset(Db::$cfg['install_key']) ? Db::$cfg['install_key'] : '');
                if ($cle === '') throw httpErr_("Définissez d'abord la clé d'installation INSTALL_KEY (install_key dans config.php)");
                if (Setup::installed()) throw httpErr_("L'application est déjà installée");
                if ((string) arg_($a, 3, '') !== $cle) throw httpErr_("Clé d'installation incorrecte");
                if (!validEmail_(arg_($a, 0))) throw httpErr_('Email invalide'); if (mb_strlen((string) arg_($a, 1, ''), 'UTF-8') < 8) throw httpErr_('Mot de passe : 8 caractères minimum');
                Setup::install(email_(arg_($a, 0)), (string) arg_($a, 1), clip_(arg_($a, 2), 80)); Kv::set('OWNER_EMAILS', email_(arg_($a, 0)));
                return ['ok' => true];
            },
            'prospect' => function ($a) { return Prospects::soumettre(arg_($a, 0)); },
            'invitationInfo' => function ($a) { return JawlaAdmin::invitationInfo(arg_($a, 0, '')); },
            'invitationAccepter' => function ($a) { return JawlaAdmin::invitationAccepter(arg_($a, 0, ''), arg_($a, 1, '')); },
            'entreprises' => function ($a) { return ['entreprises' => Tenants::vitrine()]; },
            'changelog' => function ($a) { return ['version' => Cfg::VERSION, 'copyright' => Cfg::COPYRIGHT, 'versions' => Changelog::view('tous')]; },
            'charte' => function ($a) { return self::charte(); },
        ];
    }
    public static function charte()
    {
        $n = Cfg::NOM;
        return ['editeur' => Tenants::contact()['nom'], 'sections' => [
            ['titre' => 'Qui est responsable ?', 'texte' => "L'éditeur de $n héberge le service ; chaque commerçant reste responsable des données de sa propre boutique (produits, ventes, clients)."],
            ['titre' => 'Quelles données ?', 'texte' => 'Comptes des utilisateurs (nom, e-mail), catalogue, ventes, stocks, clients de la boutique (nom, téléphone, adresse de livraison), dépenses.'],
            ['titre' => 'Pourquoi ?', 'texte' => 'Uniquement pour faire fonctionner la gestion de la boutique : caisse, stock, livraison, comptabilité simple.'],
            ['titre' => 'Où sont-elles ?', 'texte' => "Dans une base de données privée, sur le serveur de l'éditeur. Aucune donnée n'est vendue ni partagée."],
            ['titre' => 'Qui y accède ?', 'texte' => "Les utilisateurs de la boutique selon leur profil. L'éditeur peut ouvrir un espace pour du support ; chaque accès est journalisé."],
            ['titre' => 'Mots de passe', 'texte' => 'Les mots de passe ne sont jamais stockés en clair : seule une empreinte salée est conservée.'],
            ['titre' => 'Durée de conservation', 'texte' => 'Tant que la licence est active. À la fin du contrat, les données peuvent être exportées puis supprimées sur demande.'],
            ['titre' => 'Vos droits', 'texte' => "Chaque client peut demander l'accès, la correction ou la suppression de ses données auprès du commerçant, ou de l'éditeur."],
            ['titre' => 'Cookies et stockage local', 'texte' => 'Le navigateur mémorise seulement la langue, le thème et la session en cours. Aucun suivi publicitaire.'],
        ]];
    }
    private static function me($u)
    {
        $p = Params::get();
        return ['user' => Agents::publicAgent($u), 'code' => Store::tenantCode(), 'owner' => Tenants::isOwner($u), 'canSetup' => $u['role'] === 'admin', 'version' => Cfg::VERSION, 'params' => array_merge(['prestataire' => $p['prestataire_nom']], $p), 'wilayas' => Livraison::WILAYAS];
    }
    private static function agentsView($list)
    {
        return array_map(function ($a) { return ['id' => $a['id'], 'nom' => $a['nom'], 'email' => $a['email'], 'role' => $a['role'], 'contrat' => $a['contrat'], 'tel' => $a['tel'], 'actif' => $a['actif'] === '1', 'cree_le' => $a['cree_le']]; }, $list);
    }
    /** Espace de la session : « ADMIN » dans l'espace de l'éditeur, sinon le code de la boutique. */
    private static function monEspace($u) { if (Store::isMaster()) { Tenants::requireOwner($u); return Cfg::CODE_EDITEUR; } return Store::tenantCode(); }
    private static function sauvRestaure($u, $id, $espace, $confirme) { $r = Sauvegardes::restaurer($id, $espace, $confirme, (string) $u['nom']); return $r; }
    /** État affiché par les écrans (éditeur : tous les espaces ; boutique : le sien). */
    private static function sauvEtat($code)
    {
        $esp = Sauvegardes::espaces(); $liste = [];
        foreach (Sauvegardes::lister($code) as $m) $liste[] = ['nom' => $m['id'], 'date' => $m['date'], 'taille' => $m['taille'], 'type' => $m['type'], 'garde' => $m['garde'], 'espace' => $m['espace'], 'espace_nom' => isset($esp[$m['espace']]) ? $esp[$m['espace']]['nom'] : $m['espace']];
        $auto = array_values(array_filter($liste, function ($b) { return $b['type'] === 'auto'; }));
        $r = ['liste' => $liste, 'age_heures' => $auto ? max(0, (int) floor((time() - strtotime($auto[0]['date'])) / 3600)) : null, 'prochaine' => Sauvegardes::prochaine()];
        if ($code === null) $r['espaces'] = array_values(array_map(function ($e) { return ['code' => $e['code'], 'nom' => $e['nom']]; }, $esp));
        else $r['espace_nom'] = isset($esp[strtoupper($code)]) ? $esp[strtoupper($code)]['nom'] : $code;
        return $r;
    }
    /** [profils, fonction, écrit ?] */
    private static function handlers()
    {
        $S = self::STAFF; $V = self::VENTE; $T = self::TOUS; $A = ['admin'];
        return [
            // Session et profil
            'me' => [$T, function ($u) { return self::me($u); }],
            'logout' => [$T, function ($u, $a) { return true; }],
            'badges' => [$T, function ($u) { return Rapports::badges($u); }],
            'monMotDePasse' => [$T, function ($u, $a) { $o = arg_($a, 0, []); if (!Agents::verify(Agents::get($u['id']), g_($o, 'actuel'))) throw httpErr_('Mot de passe actuel incorrect'); Agents::setPassword($u, $u['id'], g_($o, 'nouveau')); return true; }, true],
            // Tableau de bord et rapports
            'dashboard' => [$V, function ($u) { return Rapports::dashboard($u); }],
            'rapport' => [$S, function ($u, $a) { return Rapports::rapport($u, arg_($a, 0)); }],
            // Catalogue et stock
            'catalogue' => [$V, function ($u, $a) { return Catalogue::liste($u, arg_($a, 0)); }],
            'produitParCode' => [$V, function ($u, $a) { return Catalogue::parCode($u, arg_($a, 0)); }],
            'produitSave' => [$S, function ($u, $a) { return Catalogue::produitSave($u, arg_($a, 0)); }, true],
            'produitArchiver' => [$S, function ($u, $a) { return Catalogue::archiver($u, arg_($a, 0), arg_($a, 1)); }, true],
            'produitsImport' => [$S, function ($u, $a) { return Catalogue::importer($u, arg_($a, 0)); }, true],
            'categorieSave' => [$S, function ($u, $a) { return Catalogue::categorieSave($u, arg_($a, 0)); }, true],
            'categorieDelete' => [$S, function ($u, $a) { return Catalogue::categorieDelete($u, arg_($a, 0)); }, true],
            'stockAjuster' => [$S, function ($u, $a) { return Stock::ajuster($u, arg_($a, 0)); }, true],
            'mouvements' => [$S, function ($u, $a) { return Stock::mouvements($u, arg_($a, 0)); }],
            'alertes' => [$S, function ($u) { return Stock::alertes(); }],
            // Ventes
            'venteCreer' => [$V, function ($u, $a) { return Ventes::creer($u, arg_($a, 0)); }, true],
            'ventes' => [$V, function ($u, $a) { return Ventes::liste($u, arg_($a, 0)); }],
            'vente' => [$T, function ($u, $a) { return Ventes::get($u, arg_($a, 0)); }],
            'venteAnnuler' => [$S, function ($u, $a) { return Ventes::annuler($u, arg_($a, 0), arg_($a, 1)); }, true],
            // Livraison
            'livraisons' => [$T, function ($u, $a) { return Livraison::liste($u, arg_($a, 0)); }],
            'livraisonStatut' => [$T, function ($u, $a) { return Livraison::statut($u, arg_($a, 0), arg_($a, 1), arg_($a, 2)); }, true],
            'livraisonVerser' => [$S, function ($u, $a) { return Livraison::verser($u, arg_($a, 0, [])); }, true],
            'livraisonRapport' => [$S, function ($u, $a) { return Livraison::rapportLivreurs($u, arg_($a, 0)); }],
            'livreurs' => [$V, function ($u) { return Livraison::livreurs(); }],
            'zones' => [$T, function ($u) { return Livraison::zones(); }],
            'zoneSave' => [$S, function ($u, $a) { return Livraison::zoneSave($u, arg_($a, 0)); }, true],
            'zoneDelete' => [$S, function ($u, $a) { return Livraison::zoneDelete($u, arg_($a, 0)); }, true],
            // Clients de la boutique
            'clienteleListe' => [$V, function ($u, $a) { return Clientele::liste($u, arg_($a, 0)); }],
            'clienteleSave' => [$V, function ($u, $a) { return Clientele::save($u, arg_($a, 0)); }, true],
            'clienteleDelete' => [$S, function ($u, $a) { return Clientele::supprimer($u, arg_($a, 0)); }, true],
            'clienteleFiche' => [$V, function ($u, $a) { return Clientele::fiche($u, arg_($a, 0)); }],
            'clienteleVersement' => [$V, function ($u, $a) { return Clientele::versement($u, arg_($a, 0)); }, true],
            // Achats, fournisseurs, dépenses
            'fournisseurs' => [$S, function ($u) { return Achats::fournisseurs(); }],
            'fournisseurSave' => [$S, function ($u, $a) { return Achats::fournisseurSave($u, arg_($a, 0)); }, true],
            'fournisseurDelete' => [$S, function ($u, $a) { return Achats::fournisseurDelete($u, arg_($a, 0)); }, true],
            'achatCreer' => [$S, function ($u, $a) { return Achats::creer($u, arg_($a, 0)); }, true],
            'achats' => [$S, function ($u, $a) { return Achats::liste($u, arg_($a, 0)); }],
            'achatPayer' => [$S, function ($u, $a) { return Achats::payer($u, arg_($a, 0), arg_($a, 1)); }, true],
            'depenses' => [$S, function ($u, $a) { return Depenses::liste($u, arg_($a, 0)); }],
            'depenseSave' => [$S, function ($u, $a) { return Depenses::save($u, arg_($a, 0)); }, true],
            'depenseDelete' => [$S, function ($u, $a) { return Depenses::supprimer($u, arg_($a, 0)); }, true],
            // Équipe et réglages
            'agentsManage' => [$A, function ($u) { return self::agentsView(Agents::all()); }],
            'agentCreate' => [$A, function ($u, $a) { return Agents::create($u, arg_($a, 0)); }, true],
            'agentUpdate' => [$A, function ($u, $a) { $x = Agents::update($u, arg_($a, 0), arg_($a, 1, [])); return self::agentsView([$x])[0]; }, true],
            'agentPassword' => [$A, function ($u, $a) { $p = (string) arg_($a, 1, ''); if ($p === '') $p = Agents::genPassword(); Agents::setPassword($u, arg_($a, 0), $p); return ['password' => $p]; }, true],
            'paramsSave' => [$A, function ($u, $a) { return Params::save($u, arg_($a, 0)); }, true],
            'modeles' => [$A, function ($u) { return Setup::modeles(); }],
            'modeleAppliquer' => [$A, function ($u, $a) { return Setup::appliquerModele($u, arg_($a, 0), bool_(arg_($a, 1))); }, true],
            // Console de l'éditeur (comptespreme)
            'changelogMoi' => [$T, function ($u) { return ['version' => Cfg::VERSION, 'copyright' => Cfg::COPYRIGHT, 'versions' => Changelog::view(Tenants::isOwner($u) ? 'proprio' : (($u['role'] === 'admin' || $u['role'] === 'chef') ? 'staff' : 'tous'))]; }],
            'connexions' => [$A, function ($u) {
                $out = ['maintenant' => gmdate('Y-m-d\TH:i:s\Z', time() + Dates::$offset)];
                if (Tenants::isOwner($u)) { $out['entreprises'] = Tenants::activityAll($u); $out['journal'] = Auth::journal(); } else $out['gens'] = Auth::activity();
                return $out;
            }],
            'clients' => [$A, function ($u) { return Tenants::clients($u); }],
            'clientCreate' => [$A, function ($u, $a) { return Tenants::create($u, arg_($a, 0, [])); }, true],
            'prospects' => [$A, function ($u) { return Prospects::list_($u); }],
            'prospectUpdate' => [$A, function ($u, $a) { return Prospects::update($u, arg_($a, 0), arg_($a, 1, [])); }, true],
            'prospectConvertir' => [$A, function ($u, $a) { return Prospects::convertir($u, arg_($a, 0), arg_($a, 1, [])); }, true],
            'clientAcces' => [$A, function ($u, $a) { return Tenants::access($u, arg_($a, 0), arg_($a, 1)); }],
            'clientUtilisateurs' => [$A, function ($u, $a) { return Tenants::users($u, arg_($a, 0)); }],
            'clientAdmins' => [$A, function ($u, $a) { return Tenants::admins($u, arg_($a, 0)); }],
            'clientAdminUpdate' => [$A, function ($u, $a) { return Tenants::adminUpdate($u, arg_($a, 0), arg_($a, 1)); }, true],
            'clientDelete' => [$A, function ($u, $a) { return Tenants::remove($u, arg_($a, 0), arg_($a, 1)); }, true],
            'editeurContact' => [$A, function ($u) { Tenants::requireOwner($u); return Tenants::contact(); }],
            'editeurContactSave' => [$A, function ($u, $a) { return Tenants::setContact($u, arg_($a, 0, [])); }, true],
            'apropos' => [$A, function ($u) { return Tenants::apropos($u); }],
            'commentaire' => [$A, function ($u, $a) { return Tenants::commentaire($u, arg_($a, 0, [])); }, true],
            'clientEnvoyer' => [$A, function ($u, $a) { return Tenants::envoyerMessage($u, arg_($a, 0), arg_($a, 1), arg_($a, 2)); }],
            'clientTest' => [$A, function ($u, $a) { return Tenants::test($u, arg_($a, 0)); }],
            // Sauvegardes (brique commune) : l'éditeur voit tous les espaces ; l'administrateur d'une boutique, la sienne seulement (le cœur refuse tout fichier d'un autre espace).
            'backupState' => [$A, function ($u) { Tenants::requireOwner($u); return self::sauvEtat(null); }],
            'backupCreate' => [$A, function ($u, $a) { Tenants::requireOwner($u); $c = trim((string) arg_($a, 0, '')); foreach ($c === '' ? array_map('strval', array_keys(Sauvegardes::espaces())) : [Tenants::normCode($c)] as $x) Sauvegardes::creer($x, 'manuelle', (string) $u['nom']); return self::sauvEtat(null); }],
            'backupDownload' => [$A, function ($u, $a) { Tenants::requireOwner($u); $id = (string) arg_($a, 0, ''); return Sauvegardes::fichier($id, Sauvegardes::trouver($id)['espace']); }],
            'backupDelete' => [$A, function ($u, $a) { Tenants::requireOwner($u); $id = (string) arg_($a, 0, ''); Sauvegardes::supprimer($id, Sauvegardes::trouver($id)['espace']); return self::sauvEtat(null); }],
            'backupRestore' => [$A, function ($u, $a) { Tenants::requireOwner($u); $id = (string) arg_($a, 0, ''); return self::sauvRestaure($u, $id, Sauvegardes::trouver($id)['espace'], (string) arg_($a, 1, '')); }],
            'shopBackupState' => [$A, function ($u) { return self::sauvEtat(self::monEspace($u)); }],
            'shopBackupCreate' => [$A, function ($u) { Sauvegardes::creer(self::monEspace($u), 'manuelle', (string) $u['nom']); return self::sauvEtat(self::monEspace($u)); }],
            'shopBackupDownload' => [$A, function ($u, $a) { return Sauvegardes::fichier((string) arg_($a, 0, ''), self::monEspace($u)); }],
            'shopBackupDelete' => [$A, function ($u, $a) { Sauvegardes::supprimer((string) arg_($a, 0, ''), self::monEspace($u)); return self::sauvEtat(self::monEspace($u)); }],
            'shopBackupRestore' => [$A, function ($u, $a) { return self::sauvRestaure($u, (string) arg_($a, 0, ''), self::monEspace($u), (string) arg_($a, 1, '')); }],
            'clientUpdate' => [$A, function ($u, $a) { return Tenants::update($u, arg_($a, 0), arg_($a, 1, [])); }, true],
        ];
    }
    /** Sondes publiques (GET) : ping, resolve, entreprises, prospect (JSON en base64 « URL »). */
    public static function get($q)
    {
        try {
            Store::setTenant(1, '');
            if (array_key_exists('ping', $q)) return ['ok' => true, 'version' => Cfg::VERSION];
            if (array_key_exists('resolve', $q)) { $r = Tenants::resolve($q['resolve']); return ['ok' => true, 'nom' => $r['nom'], 'exec_url' => $r['exec_url']]; }
            if (array_key_exists('entreprises', $q)) return ['ok' => true, 'entreprises' => Tenants::vitrine()];
            if (!empty($q['prospect'])) return Db::write(function () use ($q) { return Prospects::soumettre(json_decode(base64_decode(strtr($q['prospect'], '-_', '+/')), true)); });
        } catch (HttpErr $e) { return ['ok' => false, 'error' => $e->getMessage()]; }
        catch (Throwable $e) { error_log('Boutika get : ' . $e); return ['ok' => false, 'error' => 'Erreur du serveur']; }
        return ['ok' => false, 'error' => 'Requête inconnue'];
    }
}
