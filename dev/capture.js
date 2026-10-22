// Parcourt l'application dans Chromium : vérifie qu'aucune page ne produit d'erreur et prend des captures d'écran.
// Usage : node dev/capture.js [dossier-de-sortie] [fr|en|ar]   (le serveur local doit tourner : npm start)
'use strict';
const path = require('node:path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const base = process.env.BOUTIKA_URL || 'http://localhost:8787';
const sortie = process.argv[2] || path.join(__dirname, 'data', 'captures'); const langue = process.argv[3] || 'fr';
require('node:fs').mkdirSync(sortie, { recursive: true });

async function connexion(page, code, email, mdp) {
  await page.goto(base + '/'); await page.evaluate((l) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('boutika-lang', l); }, langue); await page.reload();
  await page.waitForSelector('form input[type=password]');
  const champs = await page.$$('form input'); // code, e-mail, mot de passe
  await champs[0].fill(code); await champs[1].fill(email); await champs[2].fill(mdp); await page.click('form button[type=submit]');
  await page.waitForSelector('.app');
}
async function main() {
  const b = await chromium.launch(); const erreurs = []; const manquants = new Set();
  for (const [nom, vp] of [['pc', { width: 1360, height: 860 }], ['mobile', { width: 390, height: 800 }]]) {
    const ctx = await b.newContext({ viewport: vp, locale: langue === 'ar' ? 'ar-DZ' : langue === 'en' ? 'en-GB' : 'fr-FR' }); const page = await ctx.newPage();
    page.on('pageerror', (e) => erreurs.push(nom + ' ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') erreurs.push(nom + ' console: ' + m.text()); if (m.text().indexOf('I18N-MANQUE:') === 0) manquants.add(m.text().slice(12)); });
    await page.addInitScript(() => { window.__manque = true; });
    await page.goto(base + '/'); await page.evaluate((l) => localStorage.setItem('boutika-lang', l), langue); await page.reload(); await page.waitForSelector('.hero'); await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(sortie, `${nom}-01-accueil.png`), fullPage: true });
    await connexion(page, 'KIOSQUE', 'gerant@kiosque.dz', 'demo1234');
    const pages = [['/', '02-tableau'], ['/caisse', '03-caisse'], ['/livraisons', '04-livraisons'], ['/produits', '05-produits'], ['/stock', '06-stock'], ['/ventes', '07-ventes'], ['/clientele', '08-clients'], ['/achats', '09-achats'], ['/depenses', '10-depenses'], ['/rapports', '11-rapports'], ['/equipe', '12-equipe'], ['/reglages', '13-reglages'], ['/connexions', '14-connexions'], ['/apropos', '15-apropos'], ['/nouveautes', '16-nouveautes']];
    for (const [p, n] of pages) { await page.evaluate((x) => { location.hash = '#' + x; }, p); await page.waitForTimeout(900); await page.screenshot({ path: path.join(sortie, `${nom}-${n}.png`), fullPage: p !== '/caisse' }); }
    await ctx.close();
  }
  console.log(erreurs.length ? 'ERREURS :\n' + erreurs.join('\n') : 'Aucune erreur JavaScript.');
  if (manquants.size) console.log('Traductions manquantes (' + langue + ') :\n' + [...manquants].join('\n'));
  await b.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
