// Prépare les livrables dans dist/ :
//   dist/appsscript/  les fichiers à pousser dans Apps Script (clasp push) : serveur/*.gs + appsscript.json + Index.html (page en un seul fichier)
//   dist/site/        le site statique à publier (GitHub Pages) ; l'adresse de l'API vient de BOUTIKA_API (adresse « /exec » du déploiement)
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
fs.writeFileSync(path.join(site, '.nojekyll'), '');
// 3. Version PHP / MySQL : le site (config.js -> api.php) + l'API
const ph = path.join(dist, 'php');
(function copier(a, b, filtre) { fs.mkdirSync(b, { recursive: true }); fs.readdirSync(a).forEach((f) => { const s = path.join(a, f); const d = path.join(b, f); if (filtre && !filtre(s)) return; if (fs.statSync(s).isDirectory()) copier(s, d, filtre); else fs.copyFileSync(s, d); }); })(web, ph);
fs.writeFileSync(path.join(ph, 'config.js'), "// Généré par dev/build.js : l'API PHP est dans le même dossier.\nwindow.BOUTIKA = { api: 'api.php' };\n");
const phpSrc = path.join(racine, 'php');
fs.copyFileSync(path.join(phpSrc, 'api.php'), path.join(ph, 'api.php')); fs.copyFileSync(path.join(phpSrc, '.htaccess'), path.join(ph, '.htaccess'));
fs.copyFileSync(path.join(phpSrc, 'config.sample.php'), path.join(ph, 'config.sample.php')); fs.copyFileSync(path.join(phpSrc, 'README.md'), path.join(ph, 'LISEZ-MOI.md'));
['src', 'bin', 'sql'].forEach((d) => (function copier(a, b) { fs.mkdirSync(b, { recursive: true }); fs.readdirSync(a).forEach((f) => { const s = path.join(a, f); if (fs.statSync(s).isDirectory()) copier(s, path.join(b, f)); else fs.copyFileSync(s, path.join(b, f)); }); })(path.join(phpSrc, d), path.join(ph, d)));
console.log('dist/appsscript : ' + fs.readdirSync(as).length + ' fichiers · dist/php prêt · dist/site : API ' + (api || '(non définie : /api)'));
