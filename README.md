# Boutika

**Gestion universelle de commerce** — kiosque, cosmétique, alimentation ou commerce général — en application web installable (PWA). Caisse, stock, livraison avec paiement à la livraison, crédit clients, achats, dépenses, rapports, et un **compte suprême** pour vendre l'application à plusieurs boutiques.

- 🧾 **Caisse tactile** : recherche, scan de code-barres (lecteur USB ou caméra du téléphone), vente au poids (kg, g, L), remises, espèces / carte / CCP / crédit, rendu de monnaie, ticket 80 mm.
- 🏪 **Modèles de commerce** : Kiosque, Cosmétique (variantes, péremption), Alimentation (poids, péremption), Général — catégories et options prêtes en un clic, avec produits d'exemple.
- 🚚 **Livraison** : tarifs par wilaya (58), livreurs, suivi *nouvelle → préparée → en livraison → livrée / échec*, **paiement à la livraison**, remise des fonds par livreur, itinéraire et appel en un toucher.
- 📦 **Stock** : alertes de rupture, stock bas et péremption, journal des mouvements, inventaire, achats avec coût moyen pondéré, fournisseurs et dettes.
- 💳 **Crédit clients** : acompte, versements (les ventes les plus anciennes sont soldées d'abord), rappel WhatsApp.
- 📈 **Chiffres** : chiffre d'affaires, bénéfice, dépenses, résultat, meilleurs produits, par vendeur, par mode de paiement, export CSV.
- 👥 **Profils** : gérant, responsable, vendeur, livreur — chacun ne voit que ce qui le concerne (le vendeur ne voit ni les prix d'achat ni les marges).
- 🌍 **Français · العربية (de droite à gauche) · English**, thème clair / sombre, monnaie : dinar algérien (DA), modifiable.
- 🏬 **Multi-boutiques (SaaS)** : une boutique = un classeur Google Sheets privé. Le **compte suprême** (code `ADMIN`) crée les boutiques, fixe licence et statut (essai / actif / suspendu), reçoit les demandes d'essai, voit les connexions et peut entrer dans une boutique pour le support (journalisé).

## Essayer en local (2 minutes)

```sh
npm start            # http://localhost:8787 — aucune dépendance à installer (Node 20+)
```

La première fois, une démonstration est créée (`dev/data/`, ignoré par git ; `BOUTIKA_RESET=1 npm start` pour repartir de zéro) :

| Rôle | Code entreprise | E-mail | Mot de passe |
|---|---|---|---|
| Éditeur (compte suprême) | `ADMIN` | `admin@boutika.local` | `boutika123` |
| Gérant — kiosque | `KIOSQUE` | `gerant@kiosque.dz` | `demo1234` |
| Gérant — cosmétique | `BELLE` | `gerant@belle.dz` | `demo1234` |
| Gérant — alimentation | `MARCHE` | `gerant@marche.dz` | `demo1234` |
| Vendeur / livreur | idem | `vendeur@…` / `livreur@…` | `demo1234` |

Le serveur local exécute **le même code** que Apps Script (`serveur/*.gs`) sur une simulation de Google Sheets, du cache, des e-mails…

## Mettre en production

Deux morceaux : le **serveur** (Google Apps Script + Sheets, gratuit, sans hébergeur) et le **site** (fichiers statiques : GitHub Pages ou autre). Le site installable (PWA) doit être publié à part ; la page servie directement par Apps Script fonctionne aussi mais ne peut pas être installée.

1. **Serveur.** Créez un projet Apps Script **lié à un classeur Google Sheets vide** (ce classeur est l'annuaire de l'éditeur). `node dev/build.js` prépare `dist/appsscript/` : copiez-y les fichiers (ou `clasp push` depuis ce dossier).
2. **Propriétés de script** (Paramètres du projet) : `INSTALL_KEY` = un secret de votre choix ; `APP_SHELL_URL` = adresse du site (étape 4, avec le `/` final).
3. **Déployer** → Application web → exécuter en tant que *moi*, accès *tout le monde*. Notez l'adresse `…/exec`.
4. **Site.** Dans GitHub : *Settings → Pages → Source : GitHub Actions* et *Variables → `BOUTIKA_API` = l'adresse `…/exec`*. Chaque envoi sur `main` teste, construit (`dist/site/`) et publie.
5. Ouvrez le site : écran **Première installation** → e-mail, mot de passe et `INSTALL_KEY`. C'est le compte suprême. Ensuite, *Boutiques → Nouveau client* crée la boutique d'un client (classeur privé, compte gérant, message de bienvenue prêt à envoyer par e-mail).

Après chaque modification du serveur : *Déployer → Gérer les déploiements → Nouvelle version*. La carte **Version** (Réglages) et la ligne de version du pied de page (✓ / ⚠) signalent un décalage entre site et serveur.

### Déploiement automatique (comme les autres applications)

`./deploy.sh` (ou `deploy.ps1`) construit, envoie dans Apps Script avec `clasp` et met à jour le déploiement existant : l'adresse `/exec` ne change pas (copier `.clasp.json.example` en `.clasp.json` avec l'ID du projet). Le workflow `.github/workflows/deploy.yml` fait la même chose à chaque envoi sur `main`, après les tests, avec les secrets `CLASPRC_JSON`, `BOUTIKA_SCRIPT_ID`, `BOUTIKA_DEPLOYMENT_ID` (sans eux, seuls les tests tournent).

### Version locale (localhost)

`node dev/build.js` produit `dist/local/` et `dist/Boutika-local.zip` : un dossier autonome (Node 18+), avec démonstration, à lancer par double-clic sur `start.bat` (Windows) ou `start.command` / `start.sh` (Mac, Linux) ; il s'ouvre sur http://localhost:8787, sans Google ni hébergeur. Détails dans `LISEZ-MOI.txt`.

### Version PHP / MySQL (publiée sur boutika.jawladev.com)

Même site, même interface, même logique, pour un hébergement classique : `node dev/build.js` produit `dist/php/` à envoyer tel quel (voir `php/README.md` : `config.php`, `php bin/install.php`). Tests : `npm run test:php` (SQLite, ou MySQL avec `BOUTIKA_DSN`) et `npm run test:php:e2e`.

### Aide, traductions et kit commercial

L'aide intégrée (bouton « ? ») vient de `kit/aide.json` ; le kit commercial (manuel PDF, présentation, e-mails, flyer, dépliant) est décrit dans `kit/README.md`.

## Vendre l'application

- **Essai gratuit** : le formulaire de la page d'accueil alimente *Prospects* ; *Créer l'essai* prépare la boutique (durée au choix) et envoie les accès.
- **Licence** : date de fin et statut par boutique ; une licence expirée ou suspendue bloque aussitôt les connexions et les sessions ouvertes de cette boutique, sans toucher aux autres.
- **Vitrine** : cochez *Vitrine* pour afficher une boutique dans « Ils nous font confiance » (avec son accord).
- Le client reçoit : adresse du site, code entreprise, e-mail, mot de passe provisoire. Il choisit son type de commerce au premier écran.

## Architecture

```
web/                     site (PWA) : index.html, core.js (outils), app.js (coque, accueil), pages-*.js, i18n.js, sw.js, manifest.json
  lib/                   briques de la bibliothèque « lib » : basdepage, boutoninstaller, blocversion, comptespreme (console éditeur)
serveur/*.gs             Apps Script : Store (Sheets) · Params · Agents · Auth · Tenants/Prospects (comptespreme) · Catalogue · Stock · Ventes · Livraison · Clientele · Achats · Depenses · Rapports · Main (doGet / doPost / rpc / HANDLERS)
dev/                     mock.js (simulation de Google), load.js, server.js (local), seed.js (démo), build.js, icons.js, capture.js, sync-lib.sh
tests/                   node:test — serveur, multi-boutiques, cohérence (traductions, versions, briques) et parcours Chromium (Playwright)
```

- **Données** : un onglet par table, valeurs écrites en texte (aucune conversion automatique de codes-barres ni de dates). Les journaux (ventes, mouvements…) sont lus **par la fin** : les rapports restent rapides après des années.
- **API** : `rpc(jeton, fonction, [arguments])` (`google.script.run` ou `POST /exec`) ; chaque fonction déclare ses profils (`roles`) et si elle écrit (`write` : exécution sous verrou).
- **Briques de `lib`** : copiées telles quelles par `sh dev/sync-lib.sh /chemin/vers/lib` (seule la marque *Sijil → Boutika* est remplacée) ; un test vérifie qu'elles n'ont pas dérivé.

## Sécurité

- Mots de passe : empreinte salée, jamais en clair ; blocage après 8 échecs (10 min) ; essais de codes entreprise limités.
- Chaque boutique a son classeur privé ; le gérant d'un client n'a **aucun accès** au classeur Google (pas de partage par défaut). Les actions de l'éditeur exigent `requireOwner`.
- L'installation initiale exige la clé secrète `INSTALL_KEY`. L'accès support est journalisé et n'a jamais les droits d'éditeur.
- Aucune donnée n'est injectée comme HTML (tout est du texte) ; le ticket échappe son contenu.
- Prévoyez des sauvegardes : *Fichier → Historique des versions* des classeurs, ou une copie périodique du dossier « Clients » de Drive.

## Limites connues

- Google Sheets convient à une boutique de quartier (quelques centaines de ventes par jour) ; au-delà, prévoir une vraie base de données. Quotas Apps Script : ~20 000 e-mails/jour (comptes Workspace), 6 min par exécution.
- Un seul poste de caisse à la fois écrit en même temps (verrou) : les ventes sont enregistrées l'une après l'autre (quelques secondes au plus).
- Pas de mode hors-ligne pour la caisse (le service worker ne met volontairement rien en cache).
- Pas de TVA multi-taux ni de facture légale : le ticket est un justificatif simple.

## Tests

```sh
npm test            # 30 tests : serveur, multi-boutiques, cohérence, et parcours Chromium si Playwright est installé
node dev/capture.js dossier fr|en|ar   # captures de toutes les pages (serveur local lancé)
```

© 2026 JawlaDev — Tous droits réservés.
