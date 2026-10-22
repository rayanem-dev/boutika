# Boutika — notes pour Claude

Gestion universelle de commerce (kiosque, cosmétique, alimentation) : PWA + Google Apps Script. Voir `README.md`.

- **Langue** : répondre et écrire les commits en français.
- **Briques de la bibliothèque `lib`** (dépôt privé `rayanem-dev/lib`) : ne pas les recoder, les copier avec `sh dev/sync-lib.sh /chemin/vers/lib` (basdepage, boutoninstaller, blocversion, comptespreme). Ne pas retoucher `serveur/Tenants.gs`, `serveur/Prospects.gs`, `web/lib/*` à la main ; ne jamais retirer `requireOwner`. Le design de `basdepage` est validé : ne pas le modifier.
- **Serveur** (`serveur/*.gs`) : s'exécute à l'identique dans Apps Script et dans Node (`dev/mock.js`). Toute valeur écrite dans Sheets est un texte ; nombres via `num_()`. Toute fonction exposée est déclarée dans `HANDLERS` (`roles`, `write`). Un nouveau message d'erreur doit être traduit dans `web/i18n.js` (un test le vérifie).
- **Site** (`web/`) : sans dépendance ni build. Tout texte affiché passe par `tr()` / `field()` / `modal()`… ; ajouter la traduction anglaise **et** arabe. Le DOM se construit avec `h()` (jamais `innerHTML`).
- **Version** : `CFG.VERSION` (Config.gs) = `web/version.json` = `package.json` = première entrée de `CHANGELOG` (un test le vérifie) ; l'incrémenter à chaque livraison.
- **Vérifier avant livraison** : `npm test` (serveur, cohérence et parcours Chromium), `node dev/capture.js` pour contrôler clair / sombre / arabe.
- Noms de domaine : tables `Clients` / `Prospects` = annuaire de l'éditeur (comptespreme) ; les clients de la boutique sont dans `Clientele` (routes `/clientele`).
