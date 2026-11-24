<?php
/** Remet la boutique de démonstration à zéro avec des données du jour. À lancer chaque nuit (cron) : `0 3 * * * php <dossier privé>/bin/demo-reset.php` */
require __DIR__ . '/../src/bootstrap.php';
boutika_boot();
if (!Setup::installed()) { fwrite(STDERR, "Application non installée.\n"); exit(1); }
Demo::preparer(true);
echo "Démonstration remise à zéro (" . Dates::today() . ").\n";
