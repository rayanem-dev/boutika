<?php
// Copiez ce fichier en config.php et adaptez-le. Ne publiez jamais config.php (mots de passe).
return [
    // Base de données MySQL / MariaDB (utf8mb4). Pour un essai sans serveur : 'dsn' => 'sqlite:/chemin/boutika.sqlite'
    'db_host'   => 'localhost',
    'db_name'   => 'boutika',
    'db_user'   => 'boutika',
    'db_pass'   => 'changez-moi',
    'db_prefix' => 'bk_',
    // 'dsn'    => 'sqlite:' . __DIR__ . '/data/boutika.sqlite',

    // Clé secrète demandée à la première installation (créée par vous, à effacer ensuite si vous voulez).
    'install_key' => 'changez-moi-aussi',

    // Adresse publique du site (avec le / final) : sert aux liens d'invitation ; vide = même adresse que la page.
    'app_shell_url' => '',

    // E-mails (fonction mail() de PHP) : adresse d'expédition.
    'mail_from' => 'Boutika <ne-pas-repondre@votre-domaine.dz>',

    // Clé de l'API d'administration de la console jawladev.com (≥ 32 caractères aléatoires). Préférez la variable d'environnement JAWLA_ADMIN_KEY ; sans clé, l'API répond 503.
    // 'jawla_admin_key' => '',

    // Sauvegardes (déclenchées chaque nuit par la console JawlaDev) : adresse publique SANS dépendre de la requête, dossier de données (hors web, accessible en écriture)
    // et clé de chiffrement des fichiers (≥ 32 caractères aléatoires, à garder ailleurs aussi : sans elle les sauvegardes sont illisibles). Préférez la variable BOUTIKA_BACKUP_KEY.
    // 'base_url' => 'https://boutika.jawladev.com',
    // 'data_dir' => __DIR__ . '/data',
    // 'backup_key' => '',

    // Fuseau horaire des dates.
    'timezone' => 'Africa/Algiers',

    // Origine autorisée si le site est hébergé ailleurs que l'API ('' = même site ; '*' déconseillé).
    'cors_origin' => '',
];
