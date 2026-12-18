# Boutika — version PHP / MySQL

Même application, même interface, même API que la version Apps Script : seul le serveur change (PHP 7.4+ et MySQL / MariaDB au lieu de Google Sheets). Utile si vous préférez un hébergement classique (o2switch, OVH, Hostinger, un VPS…) ou si une boutique dépasse ce que Google Sheets supporte confortablement.

## Installer (10 minutes)

1. **Construire le dossier à envoyer** : `node dev/build.js` produit `dist/php/` (le site + l'API). Sans Node : copiez le contenu de `web/` à la racine du site, puis `php/api.php`, `php/src/`, `php/bin/`, `php/sql/`, `php/.htaccess` et `php/config.sample.php`, et mettez dans `config.js` : `window.BOUTIKA = { api: 'api.php' };`.
2. **Base de données** : créez une base MySQL / MariaDB vide en `utf8mb4` et un utilisateur ayant tous les droits dessus (cPanel : *Bases de données MySQL*).
3. **Configuration** : copiez `config.sample.php` en `config.php` et renseignez la base, `install_key` (un secret de votre choix), éventuellement `mail_from` et `app_shell_url`.
4. **Premier lancement** : ouvrez le site, écran **Première installation** : nom, e-mail, mot de passe, clé d'installation. Les tables sont créées automatiquement. C'est le compte suprême (code entreprise `ADMIN`).
   En ligne de commande : `php bin/install.php editeur@exemple.dz "mot de passe" "Nom"`. Si vous préférez importer les tables vous-même : `sql/schema.mysql.sql` (préfixe `bk_`).
5. **Boutiques clientes** : *Boutiques → Nouveau client* (comme dans la version Apps Script) ; le message de bienvenue part par e-mail (fonction `mail()` de PHP : vérifiez `mail_from`).

Démonstration : `BOUTIKA_CONFIG=config.php php bin/seed-demo.php` crée l'éditeur et trois boutiques types (mêmes comptes que `npm start`).

## Publication sur jawladev.com (https://boutika.jawladev.com/)

- **Envoi automatique** : `.github/workflows/deploy-php.yml` construit `dist/php` et l'envoie par FTPS à chaque mise à jour de `main` (ou à la main : Actions → *Publier Boutika (PHP / FTPS)*). Réglages GitHub : secrets `FTP_USERNAME`, `FTP_PASSWORD` et variable `FTP_DIR` (dossier du sous-domaine, obligatoire). `config.php` et `data/` ne sont jamais touchés.
- **Envoi manuel** : `node dev/build.js` produit aussi `dist/Boutika-php.zip` (à décompresser dans le dossier du sous-domaine).
- **Première fois** : créer la base MySQL, copier `config.sample.php` en `config.php` (sur le serveur), ouvrir le site → *Première installation*.
- **Démonstration en un clic** : bouton « Essayer la démo » (identifiant `demo`, mot de passe `demo` ; `demo-vendeur` et `demo-livreur` pour les autres profils). La boutique `DEMO` est recréée avec des données du jour dès qu'elle date de la veille ; pour la remettre à zéro chaque nuit : tâche cron `0 3 * * * php /chemin/bin/demo-reset.php`. Aucune donnée réelle, aucun e-mail envoyé.
- Contrat avec la vitrine : `version.json` et `icon-512.png` à la racine (CORS `https://jawladev.com` posé par `.htaccess`).

## API d'administration (console jawladev.com/admin)

Lecture seule, serveur à serveur : `GET /jawla-admin/v1/ping` et `GET /jawla-admin/v1/clients` (clients et licences des boutiques ; jamais de mot de passe, d'utilisateur ni de donnée métier). Chaque appel est signé (HMAC-SHA256 avec en-têtes `X-JD-Time`, `X-JD-Nonce`, `X-JD-Sig`, nonce à usage unique). La clé vient de la variable d'environnement `JAWLA_ADMIN_KEY` de l'hébergement (≥ 32 caractères : `openssl rand -base64 48`), ou à défaut de `jawla_admin_key` dans `config.php` sur le serveur ; **jamais dans le dépôt**. Sans clé, l'API répond 503. 30 appels par minute, journal des 100 derniers appels, aucune écriture dans les données. Code : `src/JawlaAdmin.php`, `jawla-admin/v1/`.

### Sauvegardes (brique commune des applications multisites)
La **console JawlaDev programme tout** (chaque nuit à minuit, heure d'Alger) : l'application ne programme rien. Routes signées (même clé, même signature, `X-JD-Idem` sur les POST) : `GET /jawla-admin/v1/sauvegardes`, `POST /sauvegarde` (`{espace|"tous", type}`), `GET /sauvegardes/<id>/fichier` (lien à usage unique de 5 minutes, `GET /telechargement/<jeton>`), `POST /restauration` (`{id, espace, confirme}`).
- **Espace** = une boutique (portée `espace`) ou l'éditeur (`ADMIN`, portée `editeur`). La démonstration est exclue. Contenu = les lignes de l'espace (colonne `tenant_id`) ; jamais l'annuaire des clients, les demandes d'essai, les sessions ni la configuration.
- Fichiers `.sbk` chiffrés (AES-256-GCM), dans `data/sauvegardes/<ESPACE>/` (hors du web) ; rotation 7 quotidiennes + la dernière de chaque mois (366 jours), 10 manuelles, « avant restauration » 30 jours.
- **Restauration** : refusée si l'application, l'espace **ou la portée** du fichier ne sont pas ceux de la cible (jamais entreprise ↔ éditeur, jamais une autre entreprise), nom de l'espace à retaper, schéma plus récent refusé, sauvegarde « avant restauration » juste avant, un seul espace à la fois, en une transaction (tout ou rien), journal.
- Dans l'application : **Réglages → Sauvegardes** (gérant : son espace) et **Console éditeur → Sauvegardes** (tous les espaces).
- Installation : créer `php/data/` accessible en écriture par PHP (jamais écrasé par la publication) ; renseigner `base_url`, et de préférence la variable d'environnement `BOUTIKA_BACKUP_KEY` (≥ 32 caractères : `openssl rand -base64 48`) ; sans clé, une clé est générée dans `data/sauvegardes/.cle`. **Gardez la clé ailleurs aussi** : sans elle, les sauvegardes sont illisibles. Extension PHP `openssl` requise.
- Code : `src/Sauvegardes.php` (cœur, copie exacte de `rayanem-dev/lib` → `sauvegardes/`, ne pas le modifier), `src/SauvegardesBoutika.php` (adaptateur), `src/JawlaAdmin.php` (routes). Tests : `tests/sauvegardes.test.js`.

## Sécurité

- `config.php`, `src/`, `bin/`, `sql/` ne doivent jamais être servis : le `.htaccess` fourni les protège sous Apache ; sous nginx ajoutez `location ~ ^/(src|bin|sql)/ { deny all; } location = /config.php { deny all; }`. Mieux : placez `config.php` hors du dossier public et indiquez-le avec la variable d'environnement `BOUTIKA_CONFIG`.
- Mots de passe : empreinte bcrypt. Sessions en base (6 h). Blocage après 8 échecs de connexion (10 min). Chaque requête d'écriture s'exécute dans une transaction.
- Une boutique = un `tenant_id` : toutes les requêtes sont limitées à la boutique de la session ; la suppression d'un client efface ses lignes.
- Sauvegardes : exportez la base régulièrement (`mysqldump`, ou l'outil de sauvegarde de l'hébergeur).

## Différences avec la version Apps Script

| | Apps Script | PHP / MySQL |
|---|---|---|
| Données | un classeur Google Sheets par boutique | une base, colonne `tenant_id` |
| Limites | ~quelques centaines de ventes/jour, 6 min par exécution | celles de votre hébergement |
| Écritures | verrou de script | transaction + verrou MySQL |
| E-mails | `MailApp` | `mail()` (`mail_from`) |
| Clé d'installation | propriété de script `INSTALL_KEY` | `install_key` (`config.php`) |
| Accès support / licences / prospects | identique | identique |

Les deux serveurs sont vérifiés par **les mêmes tests** : `npm test` (Apps Script), `npm run test:php` (PHP + SQLite) et, avec une base MySQL, `BOUTIKA_DSN='mysql:host=…;dbname=…;charset=utf8mb4' BOUTIKA_DB_USER=… BOUTIKA_DB_PASS=… npm run test:php`.
