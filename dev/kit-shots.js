// Kit commercial, étape 0 : démonstration simulée de bout en bout + captures d'écran propres (sans message qui s'efface, sans erreur).
// Usage : node dev/kit-shots.js [fr|ar|en]   ->   kit/captures/<langue>/*.png   (affiche chaque erreur rencontrée : zéro erreur attendu)
// Les captures « m-… » sont celles du téléphone (vendeur, livreur) ; les autres sont celles de l'ordinateur (gérant, éditeur).
'use strict';
const path = require('node:path'); const fs = require('node:fs'); const os = require('node:os');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const { demarrer } = require('./server');
const LANG = process.argv[2] || 'fr'; const PORT = Number(process.env.KIT_PORT || 5058);
const OUT = path.join(__dirname, '..', 'kit', 'captures', LANG) + '/';
const D = { width: 1280, height: 800 }; const M = { width: 390, height: 844 };
const erreurs = [];

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const srv = await demarrer({ port: PORT, data: fs.mkdtempSync(path.join(os.tmpdir(), 'boutika-kit-')), reinit: true, silencieux: true });
  const app = srv.app; const ok = (r) => { if (!r.ok) throw new Error(JSON.stringify(r)); return r.data; };
  // Une boutique toute neuve (sans modèle de commerce choisi) pour montrer l'accueil de bienvenue.
  const ed = ok(app.call(null, 'login', 'admin@boutika.local', 'boutika123', 'ADMIN')).token;
  ok(app.call(ed, 'clientCreate', { code: 'NOUVELLE', nom: 'Boutique Inès', admin_email: 'gerant@nouvelle.dz', admin_password: 'demo1234', statut: 'essai', fin_licence: '2030-01-31' }));
  const b = await chromium.launch(); const base = 'http://localhost:' + PORT;
  const locale = LANG === 'ar' ? 'ar-DZ' : LANG === 'en' ? 'en-GB' : 'fr-FR';
  const T = { fr: {}, ar: {}, en: {} };
  const ouvrir = async (vp, nom) => {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: vp === M ? 2 : 1, locale, isMobile: vp === M, hasTouch: vp === M }); const p = await ctx.newPage();
    p.on('pageerror', (e) => erreurs.push(nom + ' PAGEERROR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) erreurs.push(nom + ' console ' + m.text()); });
    await p.addInitScript((l) => { try { localStorage.setItem('boutika-lang', l); localStorage.setItem('boutika-theme', 'light'); } catch (e) { /* ignore */ } }, LANG);
    await p.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.toast{display:none!important} *{caret-color:transparent!important}'; document.head.appendChild(st); }); });
    await p.goto(base + '/'); await p.waitForSelector('form input[type=password]'); await p.waitForTimeout(500); return p;
  };
  const cap = async (p, n, opts) => { await p.waitForTimeout(450); await p.screenshot(Object.assign({ path: OUT + n + '.png' }, opts || {})); };
  const capEl = async (p, selector, n) => { await p.waitForTimeout(350); await p.locator(selector).first().screenshot({ path: OUT + n + '.png' }); };
  const step = async (nom, fn) => { try { await fn(); } catch (e) { erreurs.push('ÉTAPE ' + nom + ' : ' + String(e.message).split('\n')[0]); try { await p.screenshot({ path: OUT + '_erreur-' + nom + '.png' }); } catch (e2) { /* page fermée */ } } };
  const connexion = async (p, code, email, mdp) => { const c = await p.$$('form input'); await c[0].fill(code); await c[1].fill(email); await c[2].fill(mdp); await p.click('form button[type=submit]'); await p.waitForSelector('.app'); await p.waitForTimeout(600); };
  const va = async (p, route, attente) => { await p.evaluate(() => document.querySelectorAll('.overlay').forEach((o) => o.remove())); await p.evaluate((r) => { location.hash = '#' + r; }, route); if (attente) await p.waitForSelector(attente, { timeout: 8000 }); await p.waitForTimeout(700); };
  const ferme = (p) => p.evaluate(() => document.querySelectorAll('.overlay').forEach((o) => o.remove()));
  const txt = (re) => new RegExp(re.source, 'i');

  // ---------- Ordinateur : accueil public ----------
  let p = await ouvrir(D, 'accueil');
  await step('connexion', async () => { await cap(p, '00-connexion'); });
  // ---------- Boutique neuve : bienvenue ----------
  await step('bienvenue', async () => { await connexion(p, 'NOUVELLE', 'gerant@nouvelle.dz', 'demo1234'); await p.waitForSelector('.types'); await p.locator('.types .type').nth(2).click(); await cap(p, '11-bienvenue'); });
  await p.context().close();
  // ---------- Gérant : boutique de cosmétique ----------
  p = await ouvrir(D, 'gerant'); await connexion(p, 'BELLE', 'gerant@belle.dz', 'demo1234');
  await step('accueil', async () => { await va(p, '/', '.chart'); await cap(p, '10-accueil'); });
  await step('caisse', async () => { await va(p, '/caisse', '.pcard'); await cap(p, '20-caisse'); });
  await step('panier', async () => {
    await p.locator('.pcard').nth(0).click(); await p.locator('.pcard').nth(2).click(); await p.locator('.pcard').nth(2).click(); await p.locator('.pcard').nth(5).click(); await p.evaluate(() => { var l = S.pos.cart; if (l.length > 3) l.length = 3; });
    await p.locator('.cart-foot input[type=number]').nth(1).fill('8000'); await cap(p, '21-panier');
  });
  await step('credit', async () => {
    await p.getByRole('button', { name: /Crédit|Credit|دَين/ }).first().click(); await p.locator('.cart-foot select').first().selectOption(await p.locator('.cart-foot select').first().locator('option', { hasText: 'Mourad' }).getAttribute('value')); await p.waitForTimeout(300);
    await p.locator('.cart-foot input[type=number]').last().fill('2000'); await cap(p, '24-credit'); await p.getByRole('button', { name: /^(💵 )?(Espèces|Cash|نقداً)/ }).click();
  });
  await step('recu', async () => { await p.locator('.cart-foot input[type=number]').nth(1).fill('8000'); await p.locator('.cart-foot > button.big').click(); await p.waitForSelector('.dialog'); await cap(p, '22-recu'); await p.locator('.dialog .x').click(); });
  await step('livraison-form', async () => {
    await p.locator('.pcard').nth(1).click(); await p.locator('.pcard').nth(3).click(); await p.getByRole('button', { name: /🚚/ }).first().click(); await p.waitForTimeout(400);
    const f = p.locator('.cart-foot'); await f.locator('input[type=text]').nth(0).fill('Lina Bensalem'); await f.locator('input[type=tel]').fill('0555 12 98 76'); await f.locator('input[type=text]').nth(1).fill('15 rue Didouche Mourad'); await f.locator('select').nth(1).selectOption('Oran'); await p.waitForTimeout(300); await cap(p, '25-livraison-form');
    await p.getByRole('button', { name: /Vider|Clear|إفراغ/ }).click().catch(() => {}); await p.evaluate(() => { S.pos = null; });
  });
  await step('produits', async () => { await va(p, '/produits', '.item'); await cap(p, '30-produits'); await p.locator('.item').nth(2).click(); await p.waitForSelector('.dialog'); await p.waitForTimeout(500); await cap(p, '31-produit-form'); await ferme(p); });
  await step('import', async () => { await p.getByRole('button', { name: /Importer|Import|استيراد/ }).first().click(); await p.waitForSelector('.dialog'); await p.waitForTimeout(500); await cap(p, '32-import'); await ferme(p); });
  await step('categories', async () => { await p.getByRole('button', { name: /Catégories|Categories|الفئات/ }).first().click(); await p.waitForSelector('.dialog input'); await p.waitForTimeout(700); await cap(p, '33-categories'); await ferme(p); });
  await step('ventes', async () => { await va(p, '/ventes', '.item'); await cap(p, '35-ventes'); await p.locator('.item').first().click(); await p.waitForSelector('.dialog table'); await p.waitForTimeout(500); await cap(p, '36-vente-detail'); await ferme(p); });
  await step('livraisons', async () => { await va(p, '/livraisons', '.order'); await cap(p, '40-livraisons'); });
  await step('fonds', async () => { await capEl(p, '.card:has(h2)', '41-fonds'); });
  await step('stock', async () => { await va(p, '/stock', '.card'); await cap(p, '50-stock-alertes'); await p.getByRole('button', { name: /Inventaire|Inventory|الجرد/ }).first().click(); await p.waitForSelector('.item input'); await cap(p, '51-inventaire'); await p.getByRole('button', { name: /Mouvements|Movements|الحركات/ }).first().click(); await p.waitForSelector('.item'); await p.waitForTimeout(500); await cap(p, '52-mouvements'); });
  await step('achats', async () => {
    await va(p, '/achats', '.pill'); await p.getByRole('button', { name: /Fournisseurs|Suppliers|الموردون/ }).first().click(); await p.waitForTimeout(700); await cap(p, '57-fournisseurs');
    await p.getByRole('button', { name: /Achats|Purchases|المشتريات/ }).first().click(); await p.waitForTimeout(600); await cap(p, '55-achats');
    await p.getByRole('button', { name: /Nouvel achat|New purchase|شراء جديد/ }).first().click(); await p.waitForSelector('.dialog input[type=search]'); await p.fill('.dialog input[type=search]', 'cr'); await p.waitForTimeout(500); await p.locator('.dialog .item.click').first().click(); await p.waitForTimeout(400); await cap(p, '56-achat-form'); await ferme(p);
  });
  await step('clients', async () => { await va(p, '/clientele', '.item'); await cap(p, '60-clients'); await p.locator('.item', { hasText: 'Samira' }).first().click(); await p.waitForSelector('.dialog .kpi'); await p.waitForTimeout(700); await cap(p, '61-client-fiche'); await ferme(p); });
  await step('depenses', async () => { await va(p, '/depenses', '.item'); await cap(p, '70-depenses'); });
  await step('rapports', async () => { await va(p, '/rapports', '.table'); await cap(p, '71-rapports'); });
  await step('equipe', async () => { await va(p, '/equipe', '.item'); await cap(p, '80-equipe'); await p.locator('.item').nth(1).click(); await p.waitForSelector('.dialog'); await p.waitForTimeout(400); await cap(p, '81-agent-form'); await ferme(p); });
  await step('reglages', async () => { await va(p, '/reglages', '.types'); await cap(p, '85-reglages-boutique'); await capEl(p, 'section.card:has(h2:has-text("🚚"))', '86-reglages-livraison'); });
  await step('sombre', async () => { await va(p, '/', '.chart'); await p.evaluate(() => BasDePage.theme('dark')); await p.waitForTimeout(500); await cap(p, '75-sombre'); await p.evaluate(() => BasDePage.theme('light')); });
  await step('aide', async () => { await va(p, '/aide', '.aide'); await p.locator('.aide-head').nth(4).click(); await p.waitForTimeout(900); await cap(p, '76-aide'); });
  await p.context().close();
  // ---------- Gérant : épicerie (vente au poids) ----------
  p = await ouvrir(D, 'gerant-marche'); await connexion(p, 'MARCHE', 'gerant@marche.dz', 'demo1234');
  await step('poids', async () => { await va(p, '/caisse', '.pcard'); await p.fill('input[type=search]', 'sucre'); await p.waitForTimeout(400); await p.locator('.pcard').first().click(); await p.waitForSelector('.dialog input'); await p.fill('.dialog input', LANG === 'fr' ? '2.5' : '2.5'); await cap(p, '23-poids'); await ferme(p); });
  await p.context().close();
  // ---------- Éditeur : console ----------
  p = await ouvrir(D, 'editeur'); await connexion(p, 'ADMIN', 'admin@boutika.local', 'boutika123');
  await step('boutiques', async () => { await va(p, '/clients', 'text=Nouveau client'); await cap(p, '90-boutiques'); await capEl(p, 'form.card.compact', '91-nouvelle-boutique'); });
  await step('prospects', async () => { await va(p, '/prospects', '.table'); await cap(p, '94-prospects'); });
  await step('connexions', async () => { await va(p, '/connexions', '.table'); await cap(p, '95-connexions'); });
  await step('version', async () => { await va(p, '/version', '.card'); await p.waitForTimeout(900); await cap(p, '96-version'); });
  await step('support', async () => { await va(p, '/clients', 'text=Entrer dans l’espace'); await p.locator('tr', { hasText: 'KIOSQUE' }).first().getByRole('button', { name: /Entrer dans/ }).click(); await p.waitForSelector('.banner'); await p.waitForTimeout(900); await cap(p, '93-support'); });
  await p.context().close();
  // ---------- Téléphone : accueil public, vendeur ----------
  p = await ouvrir(M, 'm-accueil'); await step('m-connexion', async () => { await cap(p, 'm-00-connexion'); });
  await connexion(p, 'KIOSQUE', 'vendeur@kiosque.dz', 'demo1234');
  await step('m-accueil', async () => { await va(p, '/', '.chart, .empty, .kpi'); await cap(p, 'm-10-accueil'); });
  await step('m-caisse', async () => { await va(p, '/caisse', '.pcard'); await cap(p, 'm-20-caisse'); });
  await step('m-panier', async () => {
    await p.locator('.pcard').nth(0).click(); await p.locator('.pcard').nth(1).click(); await p.locator('.pcard').nth(1).click(); await p.locator('#cartbtn').click(); await p.waitForTimeout(500);
    await p.locator('.cart-foot input[type=number]').nth(1).fill('1000'); await cap(p, 'm-21-panier');
    await p.locator('.cart-foot > button.big').click(); await p.waitForSelector('.dialog'); await p.waitForTimeout(400); await cap(p, 'm-22-recu'); await p.locator('.dialog .x').click();
  });
  await step('m-livraison', async () => {
    await p.locator('.pcard').nth(2).click(); await p.locator('#cartbtn').click(); await p.waitForTimeout(500); await p.getByRole('button', { name: /🚚/ }).first().click(); await p.waitForTimeout(400);
    const f = p.locator('.cart-foot'); await f.locator('input[type=text]').nth(0).fill('Yanis Bouzid'); await f.locator('input[type=tel]').fill('0661 44 55 66'); await f.locator('input[type=text]').nth(1).fill('Cité 500 logements, bât. 4'); await f.locator('select').nth(1).selectOption('Alger'); await p.waitForTimeout(300);
    await p.locator('.cart').evaluate((el) => { el.scrollTop = el.scrollHeight; }); await cap(p, 'm-25-livraison-form'); await p.evaluate(() => { S.pos = null; });
  });
  await step('m-clients', async () => { await va(p, '/clientele', '.item'); await cap(p, 'm-60-clients'); });
  await step('m-ventes', async () => { await va(p, '/ventes', '.item'); await cap(p, 'm-35-ventes'); });
  await p.context().close();
  // ---------- Téléphone : livreur ----------
  p = await ouvrir(M, 'm-livreur'); await connexion(p, 'KIOSQUE', 'livreur@kiosque.dz', 'demo1234');
  await step('m-courses', async () => { await va(p, '/livraisons', '.order'); await cap(p, 'm-40-courses'); });
  await step('m-livrer', async () => { await p.locator('.order').first().getByRole('button', { name: /Livrée|Delivered|تم التوصيل/ }).click(); await p.waitForSelector('.dialog'); await p.waitForTimeout(400); await cap(p, 'm-41-livrer'); await ferme(p); });
  await step('m-echec', async () => { await p.locator('.order').first().getByRole('button', { name: /Échec|Failed|فشل/ }).click(); await p.waitForSelector('.dialog'); await p.fill('.dialog input', LANG === 'ar' ? 'الزبون غائب' : LANG === 'en' ? 'Customer absent' : 'Client absent'); await cap(p, 'm-42-echec'); await ferme(p); });
  await p.context().close();
  await b.close(); await srv.arreter();
  const n = fs.readdirSync(OUT).length;
  console.log(erreurs.length ? 'ERREURS :\n' + erreurs.join('\n') : 'Aucune erreur.'); console.log(n + ' captures (' + LANG + ') dans kit/captures/' + LANG);
  process.exit(erreurs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
