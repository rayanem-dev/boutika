#!/bin/sh
# Construit dist/appsscript, l'envoie dans Apps Script et met à jour le déploiement EXISTANT (l'adresse /exec ne change jamais).
#   ./deploy.sh        -> build + clasp push + nouvelle version du déploiement mémorisé (.deployment-id)
#   ./deploy.sh new    -> crée un nouveau déploiement (nouvelle adresse) et le mémorise
# Prérequis : npm i -g @google/clasp ; clasp login ; dist/appsscript/.clasp.json (copier .clasp.json.example).
set -e
cd "$(dirname "$0")"
node dev/build.js
[ -f dist/appsscript/.clasp.json ] || cp .clasp.json dist/appsscript/.clasp.json
cd dist/appsscript
clasp push --force
if [ "$1" != "new" ] && [ -f ../../.deployment-id ]; then
  clasp deploy --deploymentId "$(cat ../../.deployment-id)" --description "${DESC:-mise a jour}"
else
  out=$(clasp deploy --description "${DESC:-mise a jour}"); echo "$out"
  id=$(echo "$out" | grep -o 'AKfy[A-Za-z0-9_-]*' | head -1); [ -n "$id" ] && echo "$id" > ../../.deployment-id && echo "Déploiement mémorisé : $id"
fi
