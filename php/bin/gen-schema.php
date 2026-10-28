<?php
/** Génère sql/schema.mysql.sql (à importer avec phpMyAdmin si vous préférez créer les tables à la main). Usage : php bin/gen-schema.php [préfixe] */
require __DIR__ . '/../src/Schema.php';
$prefix = isset($argv[1]) ? $argv[1] : 'bk_';
$sql = "-- Boutika — structure MySQL / MariaDB (générée par bin/gen-schema.php, préfixe « $prefix »). Les tables sont aussi créées automatiquement à la première installation.\n"
     . "-- Après import : ouvrez le site, écran « Première installation » (ou : php bin/install.php).\n\nSET NAMES utf8mb4;\n\n" . implode(";\n\n", Schema::ddl($prefix, 'mysql')) . ";\n";
file_put_contents(__DIR__ . '/../sql/schema.mysql.sql', $sql); echo "sql/schema.mysql.sql écrit\n";
