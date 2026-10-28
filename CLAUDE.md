# Boutika — notes pour Claude

Gestion universelle de commerce (kiosque, cosmétique, alimentation) : PWA + Google Apps Script. Voir `README.md`.

- **Langue** : répondre et écrire les commits en français.
- **Briques de la bibliothèque `lib`** (dépôt privé `rayanem-dev/lib`) : ne pas les recoder, les copier avec `sh dev/sync-lib.sh /chemin/vers/lib` (basdepage, boutoninstaller, blocversion, comptespreme). Ne pas retoucher `serveur/Tenants.gs`, `serveur/Prospects.gs`, `web/lib/*` à la main ; ne jamais retirer `requireOwner`. Le design de `basdepage` est validé : ne pas le modifier.
- **Serveur** (`serveur/*.gs`) : s'exécute à l'identique dans Apps Script et dans Node (`dev/mock.js`). Toute valeur écrite dans Sheets est un texte ; nombres via `num_()`. Toute fonction exposée est déclarée dans `HANDLERS` (`roles`, `write`). Un nouveau message d'erreur doit être traduit dans `web/i18n.js` (un test le vérifie).
- **Site** (`web/`) : sans dépendance ni build. Tout texte affiché passe par `tr()` / `field()` / `modal()`… ; ajouter la traduction anglaise **et** arabe. Le DOM se construit avec `h()` (jamais `innerHTML`).
- **Version** : `CFG.VERSION` (Config.gs) = `web/version.json` = `package.json` = première entrée de `CHANGELOG` (un test le vérifie) ; l'incrémenter à chaque livraison.
- **Vérifier avant livraison** : `npm test` (serveur, cohérence et parcours Chromium), `node dev/capture.js` pour contrôler clair / sombre / arabe.
- Noms de domaine : tables `Clients` / `Prospects` = annuaire de l'éditeur (comptespreme) ; les clients de la boutique sont dans `Clientele` (routes `/clientele`).
- **Deux serveurs, un seul site** : `php/` (PDO MySQL/MariaDB, SQLite en test) reflète `serveur/*.gs` (`Main::handlers()` = `HANDLERS`). Toute évolution serveur se fait des deux côtés ; `node dev/sync-php.js` régénère `php/src/modeles.json` et `changelog.json`. Un message d'erreur serveur doit aussi exister dans le PHP et dans `web/i18n.js`. Tests : `npm test` (Apps Script/mock) puis `npm run test:php` et `npm run test:php:e2e` (`BOUTIKA_DSN` pour MySQL).
- **Aide intégrée** : source unique `kit/aide.json` (triplets `[fr, ar, en]`, généré par `kit/aide-source.py`) → `node dev/gen-aide.js` (`web/aide-data.js`) + `python3 -I kit/gen-aide-images.py` (captures de `node dev/kit-shots.js fr|ar|en`). Un test vérifie qu'ils sont à jour.
- **Kit commercial** (« kitcom ») : voir `kit/README.md` (manuel, présentation, e-mails, flyer, dépliant).
- **Déploiement** : `./deploy.sh` / `deploy.ps1` ou workflow `.github/workflows/deploy.yml` (secrets `CLASPRC_JSON`, `BOUTIKA_SCRIPT_ID`, `BOUTIKA_DEPLOYMENT_ID`) ; version PHP : `dist/php` (voir `php/README.md`).
