# Boutika pour Android (enveloppe TWA)

Première version : la PWA `https://boutika.jawladev.com/` ouverte en plein écran par Chrome (Trusted Web Activity, Bubblewrap). Aucune réécriture : le site se met à jour seul. Identifiant : `com.jawladev.boutika`.

## Ce que fait / ne fait pas cette version
- Scan codes-barres (caméra) et impression du ticket : ceux de Chrome Android (permission caméra demandée au premier usage).
- Pas d'impression Bluetooth directe, pas de mode hors ligne (le `sw.js` n'a volontairement aucun cache).
- Le bouton « Installer » du site disparaît tout seul (mode standalone).

## Contenu du dossier
- `twa-manifest.json` : réglages Bubblewrap (la clé du nom de version est `appVersion`, `appVersionCode` doit croître à chaque envoi).
- `../.github/workflows/android.yml` : workflow **manuel** qui construit un paquet de test (`.apk` + `.aab`) téléchargeable dans les « Artifacts ». Il ne publie rien.
- `../web/.well-known/assetlinks.json` : liaison site ↔ application, **vide pour l'instant** (`[]`).
- Aucune clé, aucun mot de passe, aucun `.apk` / `.aab` dans le dépôt (`.gitignore`).

## Ce que le propriétaire doit faire (rien n'est publié sans lui)
1. Compte développeur Google Play (vérification d'identité), puis créer l'application « Boutika » (`com.jawladev.boutika`) dans la Play Console et activer **Play App Signing**.
2. Clé d'envoi : la créer **chez lui** (`keytool -genkeypair …`), la garder hors du dépôt ; la déposer dans les secrets GitHub : `ANDROID_KEYSTORE_B64` (`base64 -w0 fichier.keystore`), `ANDROID_KEYSTORE_PASSWORD`, éventuellement `ANDROID_KEY_PASSWORD` (alias attendu : `boutika`). Sans ces secrets, le workflow signe avec une clé jetable (test seulement).
3. Lancer le workflow « Android (paquet de test) » ; il affiche l'empreinte SHA-256 (publique).
4. Récupérer l'empreinte de la clé de **signature Play App Signing** (Play Console → Intégrité de l'application) et la placer dans `web/.well-known/assetlinks.json` (modèle ci-dessous), puis publier le site : sans cela la barre d'adresse de Chrome reste visible.
5. Fiche Play : textes FR / AR / EN, captures (dossier `kit/`), URL de la politique de confidentialité `https://boutika.jawladev.com/#/charte`, déclaration de sécurité des données, test fermé exigé par Google pour un compte personnel récent, puis accord final.

Modèle `assetlinks.json` :
```json
[{ "relation": ["delegate_permission/common.handle_all_urls"],
   "target": { "namespace": "android_app", "package_name": "com.jawladev.boutika",
               "sha256_cert_fingerprints": ["AA:BB:…:ZZ"] } }]
```

## Construire en local (facultatif)
JDK 17 ou 21, Android build-tools 36.1.0, `npm i -g @bubblewrap/cli@1.28.1`, puis `cd android && bubblewrap build --manifest=twa-manifest.json` avec une clé **hors dépôt**. Maven Central répond parfois 429 : relancer. `dl.google.com` doit être joignable.

## Point d'attention
Le workflow exige `enableSiteSettingsShortcut: true` (sinon ManageDataLauncherActivity manque et l’appli plante au lancement) et désactive `minifyEnabled` (R8 renommait une classe d'androidbrowserhelper : plantage au lancement, constaté sur un vrai téléphone chez Sijil) et échoue si le paquet est minifié. Ne jamais livrer un APK construit avec minify. Il remplace aussi `jcenter()` par `mavenCentral()`.

## État
Paquet de test compilé en session (clé jetable) : `com.jawladev.boutika`, `versionName` = version du site, `versionCode` 1, APK signé v2/v3 vérifié, minSdk 24. Le workflow reprend les mêmes commandes (non encore lancé sur GitHub).
