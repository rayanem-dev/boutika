#!/bin/sh
# Recopie les briques de la bibliothèque privée « lib » (rayanem-dev/lib) sans les retoucher à la main :
# seul le nom du produit est remplacé (Sijil -> Boutika). Usage : sh dev/sync-lib.sh /chemin/vers/lib
set -e
LIB="${1:-/home/user/lib}"; ICI="$(cd "$(dirname "$0")/.." && pwd)"
marque() { sed -e 's/Sijil/Boutika/g' -e 's/classeur vierge/espace vierge/g' "$1" > "$2"; }
marque "$LIB/comptespreme/serveur/Tenants.gs"   "$ICI/serveur/Tenants.gs"
marque "$LIB/comptespreme/serveur/Prospects.gs" "$ICI/serveur/Prospects.gs"
marque "$LIB/comptespreme/interface/comptespreme.js" "$ICI/web/lib/comptespreme.js"
mkdir -p "$ICI/web/lib"
cp "$LIB/basdepage/basdepage.js" "$ICI/web/lib/basdepage.js"
cp "$LIB/boutoninstaller/boutoninstaller.js" "$ICI/web/lib/boutoninstaller.js"
cp "$LIB/boutoninstaller/sw.js" "$ICI/web/sw.js"
cp "$LIB/blocversion/blocversion.js" "$LIB/blocversion/blocversion.css" "$ICI/web/lib/"
echo "Briques de lib recopiées (marque : Boutika)."
