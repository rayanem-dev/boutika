# Boutika — notes pour Claude

Gestion universelle de commerce (kiosque, cosmétique, alimentation) : PWA + Google Apps Script. Voir `README.md`.

- **Apps Script gelé (décision du propriétaire, 25/11/2026)** : on ne code plus rien pour Apps Script (`serveur/*.gs`, `deploy.*`, `deploy.yml`). Seuls comptent la version **PHP / MySQL du dépôt** (`php/`) et le site en ligne `https://boutika.jawladev.com/`. Toute évolution se fait dans `php/` et `web/` ; ne pas dupliquer côté `.gs` (les tests du mock restent verts tels quels). Le kit commercial ne parle plus d'Apps Script.
- **Langue** : répondre et écrire les commits en français.
- **Briques de la bibliothèque `lib`** (dépôt privé `rayanem-dev/lib`) : ne pas les recoder, les copier avec `sh dev/sync-lib.sh /chemin/vers/lib` (basdepage, boutoninstaller, blocversion, comptespreme). Ne pas retoucher `serveur/Tenants.gs`, `serveur/Prospects.gs`, `web/lib/*` à la main ; ne jamais retirer `requireOwner`. Le design de `basdepage` est validé : ne pas le modifier.
- **Serveur** (`serveur/*.gs`) : s'exécute à l'identique dans Apps Script et dans Node (`dev/mock.js`). Toute valeur écrite dans Sheets est un texte ; nombres via `num_()`. Toute fonction exposée est déclarée dans `HANDLERS` (`roles`, `write`). Un nouveau message d'erreur doit être traduit dans `web/i18n.js` (un test le vérifie).
- **Site** (`web/`) : sans dépendance ni build. Tout texte affiché passe par `tr()` / `field()` / `modal()`… ; ajouter la traduction anglaise **et** arabe. Le DOM se construit avec `h()` (jamais `innerHTML`).
- **Version** : `CFG.VERSION` (Config.gs) = `web/version.json` = `package.json` = première entrée de `CHANGELOG` (un test le vérifie) ; l'incrémenter à chaque livraison.
- **Vérifier avant livraison** : `npm test` (serveur, cohérence et parcours Chromium), `node dev/capture.js` pour contrôler clair / sombre / arabe.
- Noms de domaine : tables `Clients` / `Prospects` = annuaire de l'éditeur (comptespreme) ; les clients de la boutique sont dans `Clientele` (routes `/clientele`).
- **Deux serveurs, un seul site** : `php/` (PDO MySQL/MariaDB, SQLite en test) reflète `serveur/*.gs` (`Main::handlers()` = `HANDLERS`). Depuis le gel d'Apps Script (voir plus haut), toute évolution serveur se fait **côté PHP seulement** ; `node dev/sync-php.js` régénère `php/src/modeles.json` et `changelog.json`. Un message d'erreur serveur doit aussi exister dans le PHP et dans `web/i18n.js`. Tests : `npm test` (Apps Script/mock) puis `npm run test:php` et `npm run test:php:e2e` (`BOUTIKA_DSN` pour MySQL).
- **Aide intégrée** : source unique `kit/aide.json` (triplets `[fr, ar, en]`, généré par `kit/aide-source.py`) → `node dev/gen-aide.js` (`web/aide-data.js`) + `python3 -I kit/gen-aide-images.py` (captures de `node dev/kit-shots.js fr|ar|en`). Un test vérifie qu'ils sont à jour.
- **Kit commercial** (« kitcom ») : voir `kit/README.md` (manuel, présentation, e-mails, flyer, dépliant).
- **Déploiement** : `./deploy.sh` / `deploy.ps1` ou workflow `.github/workflows/deploy.yml` (secrets `CLASPRC_JSON`, `BOUTIKA_SCRIPT_ID`, `BOUTIKA_DEPLOYMENT_ID`) ; version PHP : `dist/php` (voir `php/README.md`). **Publication** : `https://boutika.jawladev.com/` par FTPS (`.github/workflows/deploy-php.yml`, secrets `FTP_USERNAME` / `FTP_PASSWORD`, variable `FTP_DIR`) ; plus de GitHub Pages. Démo en un clic `demo` / `demo` = `php/src/Demo.php` (PHP seulement ; remise à zéro `php bin/demo-reset.php`).

- **API d'administration** (lecture seule, console `jawladev.com/admin`) : `php/src/JawlaAdmin.php`, `php/jawla-admin/v1/`, clé `JAWLA_ADMIN_KEY` (hébergement, jamais dans le dépôt). Sauvegardes multisites : cœur `php/src/Sauvegardes.php` = copie exacte de `lib/sauvegardes` (ne pas le modifier), adaptateur `SauvegardesBoutika.php`, programmation par la console seulement. Ne rien y ajouter hors contrat (pas de mot de passe, hash, jeton, utilisateur ni donnée métier) ; test `tests/jawla-admin.test.js`.

## Migration vers jawladev.com : phase commerciale (à faire dans cette session)

**Décisions du propriétaire (novembre 2026).** Tout le code reste sur GitHub, en dépôt **privé** (à la fin de la migration, le propriétaire passe lui-même chaque dépôt de public à privé : ne le fais pas). Plus aucun site n'est servi par GitHub Pages : tout est publié sur l'hébergement **jawladev.com** par FTPS depuis un workflow GitHub Actions, avec des secrets GitHub (Settings → Secrets and variables → Actions). La vitrine commerciale est `https://jawladev.com/` (dépôt `rayanem-dev/JawlaDev`, traité dans une autre session : ne pas y toucher d'ici). Adresse de chaque application : `https://<nom>.jawladev.com/` (un sous-domaine par application).

**Contrat avec la vitrine** (à respecter pour que la vitrine puisse afficher et ouvrir cette appli) :
1. Le site répond en HTTPS sur son adresse `https://<nom>.jawladev.com/`.
2. À la racine du site publié : `version.json` (`{"version":"…"}`, toujours égal à la version courante) et `icon-512.png`.
3. `.htaccess` à la racine : HTTPS obligatoire, `Cache-Control: no-cache` sur `index.html`, `sw.js`, `version.json` et `manifest.json`, et `Access-Control-Allow-Origin: https://jawladev.com` sur `version.json` (sinon la vitrine ne peut pas lire la version). Modèle : `rayanem-dev/lib` → `hebergement/`.
4. **Aucune adresse `github.io` ni `raw.githubusercontent.com`** dans l'application, les e-mails, le kit commercial (manuel, présentation, flyers, QR codes) ni les liens du pied de page (le mot « JawlaDev » du copyright mène à `https://jawladev.com/` : recopier la brique `basdepage` à jour depuis `rayanem-dev/lib`, elle est déjà corrigée).
5. Une **démonstration en un clic** comme Sijil (identifiant `demo`, mot de passe `demo`, données fictives relatives à la date du jour, remise à zéro chaque nuit) et une page publique « essai gratuit » ; aucune donnée réelle dans la démo.
6. Un **parcours de test complet** (tous les écrans de tous les profils, FR / AR / EN, clair / sombre, mobile, zéro erreur JavaScript, zéro appel refusé), à rejouer après chaque correction.
7. Quand tout est vérifié : annoncer au propriétaire « prête pour la vitrine » avec l'adresse, la version et les captures. La vitrine ne bascule une appli en ligne qu'après cette annonce et une vérification de l'adresse.

**Ensuite (affinage)** : traductions (FR / AR / EN complètes, relues), kit commercial à jour (manuel, présentation, e-mails, flyer, dépliant, avec les adresses définitives et le QR code vers l'adresse `.jawladev.com`), kit réseaux sociaux si le propriétaire le demande.

### Spécifique à Boutika
- Pas encore en ligne sur la vitrine (tuile grisée « Bientôt en ligne »). Adresse cible : `https://boutika.jawladev.com/`.
- `.github/workflows/site.yml` publie sur GitHub Pages : **le remplacer** par un workflow FTPS (modèle `rayanem-dev/lib` → `hebergement/`) qui envoie `web/` à la racine du sous-domaine ; supprimer `site.yml` quand le nouveau fonctionne. Prévoir aussi le déploiement PHP / MySQL (`php/`, comme Pompa et Siraj : workflow manuel `deploy-php.yml`) si la version hébergée sur jawladev.com utilise MySQL au lieu d'Apps Script : trancher avec le propriétaire avant de coder.
- Remplacer `rayanem-dev.github.io/boutika/` : `kit/lib.js` (`SITE`), `kit/gen-presentation.py`, `kit/emails/*`, images des e-mails (`mail/`, `icons/`) ; régénérer tout le kit.
- `web/version.json` doit se retrouver à la racine du site publié ; ajouter `icon-512.png` à la racine (copie de `web/icons/`).
- Démo en un clic (`demo` / `demo`) à créer comme Sijil (`Demo.gs` + remise à zéro nocturne), puis parcours de test complet (`npm test`, `node dev/capture.js`).
