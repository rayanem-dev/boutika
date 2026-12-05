// Prépare les livrables dans dist/ :
//   dist/appsscript/  les fichiers à pousser dans Apps Script (clasp push) : serveur/*.gs + appsscript.json + Index.html (page en un seul fichier)
//   dist/site/        le site statique à publier (GitHub Pages) ; l'adresse de l'API vient de BOUTIKA_API (adresse « /exec » du déploiement)
//   dist/local/       Boutika prêt à lancer en local, sans Google ni hébergeur : double-clic sur start.bat (Windows) ou start.command / start.sh (Mac, Linux) ; + Boutika-local.zip
//   dist/php/         le site + l'API PHP / MySQL, à envoyer tel quel sur un hébergement PHP (voir php/README.md)
// Usage : node dev/build.js           (BOUTIKA_API=https://script.google.com/macros/s/…/exec node dev/build.js pour le site)
'use strict';
const fs = require('node:fs'); const path = require('node:path');
const racine = path.join(__dirname, '..'); const web = path.join(racine, 'web'); const dist = path.join(racine, 'dist');
const lire = (f) => fs.readFileSync(f, 'utf8');
fs.rmSync(dist, { recursive: true, force: true });

// 1. Apps Script
const as = path.join(dist, 'appsscript'); fs.mkdirSync(as, { recursive: true });
fs.readdirSync(path.join(racine, 'serveur')).filter((f) => f.endsWith('.gs')).forEach((f) => fs.copyFileSync(path.join(racine, 'serveur', f), path.join(as, f)));
fs.copyFileSync(path.join(racine, 'appsscript.json'), path.join(as, 'appsscript.json'));
const logo = 'data:image/svg+xml;base64,' + Buffer.from(lire(path.join(web, 'logo.svg'))).toString('base64');
let html = lire(path.join(web, 'index.html'));
html = html.replace(/<link rel="(?:manifest|apple-touch-icon|icon)"[^>]*>\n?/g, '');
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, f) => '<style>\n' + lire(path.join(web, f)) + '\n</style>');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, f) => {
  if (f === 'config.js') return '<script>window.BOUTIKA = { api: "" };</script>';
  const code = lire(path.join(web, f)).replace(/'logo\.svg'/g, "'" + logo + "'");
  if (/<\/script/i.test(code)) throw new Error(f + ' contient </script>');
  return '<script>\n' + code + '\n</script>';
});
fs.writeFileSync(path.join(as, 'Index.html'), html);

// 2. Site statique
const site = path.join(dist, 'site');
(function copier(a, b) { fs.mkdirSync(b, { recursive: true }); fs.readdirSync(a).forEach((f) => { const s = path.join(a, f); const d = path.join(b, f); if (fs.statSync(s).isDirectory()) copier(s, d); else fs.copyFileSync(s, d); }); })(web, site);
const api = process.env.BOUTIKA_API || '';
fs.writeFileSync(path.join(site, 'config.js'), `// Généré par dev/build.js : adresse de l'API (déploiement Apps Script « /exec »).\nwindow.BOUTIKA = { api: ${JSON.stringify(api)} };\n`);
fs.copyFileSync(path.join(web, 'icons', 'icon-512.png'), path.join(site, 'icon-512.png'));
// 3. Version PHP / MySQL : le site (config.js -> api.php) + l'API
const ph = path.join(dist, 'php');
(function copier(a, b, filtre) { fs.mkdirSync(b, { recursive: true }); fs.readdirSync(a).forEach((f) => { const s = path.join(a, f); const d = path.join(b, f); if (filtre && !filtre(s)) return; if (fs.statSync(s).isDirectory()) copier(s, d, filtre); else fs.copyFileSync(s, d); }); })(web, ph);
fs.copyFileSync(path.join(web, 'icons', 'icon-512.png'), path.join(ph, 'icon-512.png'));
fs.writeFileSync(path.join(ph, 'config.js'), "// Généré par dev/build.js : l'API PHP est dans le même dossier.\nwindow.BOUTIKA = { api: 'api.php' };\n");
const phpSrc = path.join(racine, 'php');
fs.copyFileSync(path.join(phpSrc, 'api.php'), path.join(ph, 'api.php')); fs.copyFileSync(path.join(phpSrc, '.htaccess'), path.join(ph, '.htaccess'));
fs.copyFileSync(path.join(phpSrc, 'config.sample.php'), path.join(ph, 'config.sample.php')); fs.copyFileSync(path.join(phpSrc, 'README.md'), path.join(ph, 'LISEZ-MOI.md'));
['src', 'bin', 'sql', 'jawla-admin'].forEach((d) => (function copier(a, b) { fs.mkdirSync(b, { recursive: true }); fs.readdirSync(a).forEach((f) => { const s = path.join(a, f); if (fs.statSync(s).isDirectory()) copier(s, path.join(b, f)); else fs.copyFileSync(s, path.join(b, f)); }); })(path.join(phpSrc, d), path.join(ph, d)));

// 4. Version locale (localhost) : serveur Node qui exécute le même code que Apps Script, démonstration incluse
const lo = path.join(dist, 'local');
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
['server.js', 'load.js', 'mock.js', 'seed.js'].forEach((f) => cp(path.join(racine, 'dev', f), path.join(lo, 'dev', f)));
fs.readdirSync(path.join(racine, 'serveur')).filter((f) => f.endsWith('.gs')).forEach((f) => cp(path.join(racine, 'serveur', f), path.join(lo, 'serveur', f)));
(function copier(a, b) { fs.mkdirSync(b, { recursive: true }); fs.readdirSync(a).forEach((f) => { const s = path.join(a, f); const d = path.join(b, f); if (fs.statSync(s).isDirectory()) copier(s, d); else fs.copyFileSync(s, d); }); })(web, path.join(lo, 'web'));
fs.writeFileSync(path.join(lo, 'web', 'config.js'), "// Version locale : l'API est servie par le même serveur (/api).\nwindow.BOUTIKA = { api: '' };\n");
const version = JSON.parse(lire(path.join(racine, 'package.json'))).version;
fs.writeFileSync(path.join(lo, 'package.json'), JSON.stringify({ name: 'boutika-local', version, private: true, scripts: { start: 'node dev/server.js' } }, null, 2) + '\n');
fs.writeFileSync(path.join(lo, 'start.bat'), ['@echo off', 'chcp 65001 >nul', 'cd /d "%~dp0"', 'where node >nul 2>nul || (echo Node.js est requis : https://nodejs.org ^(version 18 ou plus^) & pause & exit /b 1)', 'start "" http://localhost:8787', 'node dev\\server.js', 'pause', ''].join('\r\n'));
const sh = ['#!/bin/sh', 'cd "$(dirname "$0")"', 'command -v node >/dev/null 2>&1 || { echo "Node.js est requis : https://nodejs.org (version 18 ou plus)"; exit 1; }',
  '(sleep 2; (xdg-open http://localhost:8787 || open http://localhost:8787) >/dev/null 2>&1) &', 'exec node dev/server.js', ''].join('\n');
fs.writeFileSync(path.join(lo, 'start.sh'), sh, { mode: 0o755 }); fs.writeFileSync(path.join(lo, 'start.command'), sh, { mode: 0o755 });
fs.writeFileSync(path.join(lo, 'LISEZ-MOI.txt'), `Boutika ${version} — version locale (localhost)
=====================================================

Boutika tourne sur votre ordinateur, sans Google, sans hébergeur, sans internet.

1. Installez Node.js (version 18 ou plus) : https://nodejs.org
2. Lancez Boutika :
   - Windows : double-clic sur  start.bat
   - Mac     : double-clic sur  start.command  (ou : sh start.sh)
   - Linux   : sh start.sh
3. Le navigateur s'ouvre sur  http://localhost:8787  (sinon, ouvrez cette adresse).

Comptes de démonstration (créés au premier lancement)
  Éditeur (compte suprême)  code ADMIN  · admin@boutika.local · boutika123
  Boutiques de démo          codes KIOSQUE, BELLE, MARCHE · gerant@<code en minuscules>.dz · mot de passe demo1234
  (exemple : code BELLE, gerant@belle.dz)

Vos données sont gardées dans le dossier  dev/data/state.json  (sauvegardez-le pour ne rien perdre).
Pour repartir de la démonstration : supprimez le dossier  dev/data  puis relancez.
Autre port : BOUTIKA_PORT=9000 node dev/server.js
Pour y accéder depuis un téléphone du même réseau Wi-Fi : http://<adresse-IP-de-l'ordinateur>:8787

Remarque : l'installation comme application (PWA) et l'envoi réel d'e-mails demandent un site publié ;
en local, les messages ne sont pas envoyés. Pour une vraie mise en service : version Apps Script ou PHP / MySQL (voir README.md).
`);
try { require('node:child_process').execFileSync('zip', ['-qr', path.join(dist, 'Boutika-local.zip'), 'local'], { cwd: dist }); } catch (e) { console.log('(zip absent : dist/local reste utilisable tel quel)'); }
try { require('node:child_process').execFileSync('zip', ['-qr', path.join(dist, 'Boutika-php.zip'), '.'], { cwd: ph }); } catch (e) { console.log('(zip absent : dist/php reste utilisable tel quel)'); }
console.log('dist/local prêt · dist/appsscript : ' + fs.readdirSync(as).length + ' fichiers · dist/php prêt · dist/site : API ' + (api || '(non définie : /api)'));
