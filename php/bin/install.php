<?php
/**
 * Installation en ligne de commande : crée les tables et le compte de l'éditeur (compte suprême).
 * Usage : php bin/install.php editeur@exemple.dz "mot de passe (8 caractères minimum)" "Nom de l'éditeur"
 * (Équivalent de l'écran « Première installation » de la page, sans clé d'installation.)
 */
require __DIR__ . '/../src/bootstrap.php';
if ($argc < 3) { fwrite(STDERR, "Usage : php bin/install.php EMAIL MOT_DE_PASSE [NOM]\n"); exit(2); }
boutika_boot();
if (!validEmail_($argv[1]) || strlen($argv[2]) < 8) { fwrite(STDERR, "E-mail invalide ou mot de passe trop court (8 caractères minimum).\n"); exit(2); }
try { Setup::install(email_($argv[1]), $argv[2], isset($argv[3]) ? $argv[3] : 'Éditeur'); Kv::set('OWNER_EMAILS', email_($argv[1])); echo "Installation terminée : connectez-vous avec le code ADMIN.\n"; }
catch (HttpErr $e) { fwrite(STDERR, $e->getMessage() . "\n"); exit(1); }
