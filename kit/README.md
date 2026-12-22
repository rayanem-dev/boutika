# Kit commercial Boutika (« kitcom »)

Signature : JawlaDev — boutika@jawladev.com — https://jawladev.com/#contact/boutika (aucun téléphone, aucune adresse personnelle, aucune adresse github.io ; pied de page « © 2026 JawlaDev — Tous droits réservés », lien https://jawladev.com/)

| # | Livrable | Fichiers | Commande |
|---|----------|----------|----------|
| 0 | Démonstration simulée (données fictives, zéro erreur) et captures fr / ar / en | `kit/captures/` (ignoré par git) | `node dev/kit-shots.js fr` (puis `ar`, `en`) |
| 1 | Aide complète dans l'application (bouton « ? », guides par rôle, captures) | `kit/aide.json` → `web/aide-data.js`, `web/aide/<langue>/*.webp` | `python3 -I kit/aide-source.py` · `node dev/gen-aide.js` · `python3 -I kit/gen-aide-images.py` |
| 2 | Manuel PDF avec captures (fr / ar / en) | `kit/Boutika-manuel-*.pdf` | `node kit/gen-manuel.js` |
| 3 | Présentation PowerPoint (fr / ar de droite à gauche / en) | `kit/Boutika-presentation-*.pptx` | `python3 -I kit/gen-presentation.py` |
| 4 | E-mails vendeur HTML prêts à envoyer (premier contact, direction, relance, message court) | `kit/emails/`, `kit/mail-prospect.md`, images `web/mail/` | `python3 -I kit/gen-emails.py` |
| 5 | Flyer A5 recto-verso avec QR code · dépliant A4 à deux plis | `kit/Boutika-flyer*.pdf`, `kit/Boutika-depliant-*.pdf` | `node kit/gen-flyer.js` · `node kit/gen-depliant.js` |

- **Source unique de l'aide** : `kit/aide.json` (triplets `[français, arabe, anglais]`) ; un test vérifie que `web/aide-data.js` et les images sont à jour.
- Les images des e-mails (`web/mail/`, `web/icons/`) sont servies par le site publié : publier le site avant l'envoi.
- Polices Cairo / Inter embarquées dans `kit/fonts/` (licences OFL fournies).
- Ordre conseillé après une évolution de l'interface : captures → images d'aide → manuel → présentation → e-mails → flyer / dépliant.

- **Parcours de vente unique** (22/12/2026) : un seul bouton « Essayer gratuitement » sur la vitrine, `https://jawladev.com/#boutika` (inscription, puis accès d'essai) ; plus aucune démo sans inscription. E-mails, messages courts, flyer, dépliant, QR codes et présentation pointent là. La démo `demo` / `demo` reste ouverte sur l'application mais n'est plus mentionnée. Application en ligne seulement (Apps Script n'est plus développé).
