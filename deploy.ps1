# Windows : construit dist\appsscript, l'envoie dans Apps Script et met à jour le déploiement existant (même adresse /exec).
#   .\deploy.ps1        -> build + clasp push + nouvelle version du déploiement mémorisé (.deployment-id)
#   .\deploy.ps1 new    -> nouveau déploiement (nouvelle adresse)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
node dev/build.js
if (-not (Test-Path dist/appsscript/.clasp.json)) { Copy-Item .clasp.json dist/appsscript/.clasp.json }
Set-Location dist/appsscript
clasp push --force
$desc = if ($env:DESC) { $env:DESC } else { 'mise a jour' }
if ($args[0] -ne 'new' -and (Test-Path ../../.deployment-id)) {
  clasp deploy --deploymentId (Get-Content ../../.deployment-id) --description $desc
} else {
  $out = clasp deploy --description $desc; $out
  if ("$out" -match 'AKfy[A-Za-z0-9_-]+') { $Matches[0] | Set-Content ../../.deployment-id; "Déploiement mémorisé : $($Matches[0])" }
}
