// Parcours réels dans Chromium (Playwright) contre un serveur local jetable. Ignoré si Playwright ou Chromium est absent.
const test = require('node:test');
const assert = require('node:assert');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (e2) { /* absent */ } }

const PORT = 8799; const BASE = 'http://localhost:' + PORT;
let serveur; let nav; let dossier;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
async function demarrer() {
  dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'boutika-e2e-'));
  if (process.env.BOUTIKA_BACKEND === 'php') {
    // Version PHP : site + API construits dans dist/php, base SQLite jetable, démonstration créée par bin/seed-demo.php
    const racine = path.join(__dirname, '..'); execFileSync(process.execPath, [path.join(racine, 'dev', 'build.js')], { stdio: 'ignore' });
    const cfg = path.join(dossier, 'config.php'); fs.writeFileSync(cfg, "<?php return ['dsn' => 'sqlite:" + path.join(dossier, 'e2e.sqlite') + "', 'mail_disabled' => true, 'timezone' => 'Africa/Algiers'];\n");
    const env = Object.assign({}, process.env, { BOUTIKA_CONFIG: cfg });
    execFileSync('php', [path.join(racine, 'dist', 'php', 'bin', 'seed-demo.php')], { env, stdio: 'ignore' });
    serveur = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', path.join(racine, 'dist', 'php')], { env, stdio: 'ignore' });
  } else serveur = spawn(process.execPath, [path.join(__dirname, '..', 'dev', 'server.js')], { env: Object.assign({}, process.env, { BOUTIKA_PORT: String(PORT), BOUTIKA_DATA: dossier }), stdio: 'ignore' });
  for (let i = 0; i < 80; i += 1) { try { const r = await fetch(BASE + '/api' + (process.env.BOUTIKA_BACKEND === 'php' ? '.php' : '') + '?ping=1'); if (r.ok) return; } catch (e) { /* pas prêt */ } await attendre(250); }
  throw new Error('serveur non démarré');
}
async function connexion(ctx, code, email, mdp, lang) {
  const page = await ctx.newPage(); const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message)); page.__erreurs = erreurs;
  await page.goto(BASE + '/'); await page.evaluate((l) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('boutika-lang', l || 'fr'); }, lang); await page.reload();
  await page.waitForSelector('form input[type=password]'); const c = await page.$$('form input');
  await c[0].fill(code); await c[1].fill(email); await c[2].fill(mdp); await page.click('form button[type=submit]'); await page.waitForSelector('.app');
  return page;
}
const skip = !chromium;
test.before(async () => { if (skip) return; await demarrer(); nav = await chromium.launch(); });
test.after(async () => { if (nav) await nav.close(); if (serveur) serveur.kill(); });

test('caisse : vente en espèces avec rendu, ticket, panier vidé', { skip }, async () => {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 860 } }); const page = await connexion(ctx, 'KIOSQUE', 'gerant@kiosque.dz', 'demo1234');
  await page.evaluate(() => { location.hash = '#/caisse'; }); await page.waitForSelector('.pcard');
  await page.locator('.pcard').nth(0).click(); await page.locator('.pcard').nth(1).click(); await page.locator('.pcard').nth(1).click();
  assert.strictEqual(await page.locator('.cline').count(), 2);
  await page.locator('.cart-foot input[type=number]').nth(1).fill('1000'); // montant reçu
  await page.getByRole('button', { name: /Encaisser/ }).click();
  await page.waitForSelector('.dialog >> text=Vente enregistrée'); assert.match(await page.locator('.dialog').innerText(), /Rendu/);
  await page.getByRole('button', { name: 'Nouvelle vente' }).click(); assert.strictEqual(await page.locator('.cline').count(), 0);
  assert.deepStrictEqual(page.__erreurs, []); await ctx.close();
});

test('recherche, vente au poids et stock insuffisant (alimentation)', { skip }, async () => {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 860 } }); const page = await connexion(ctx, 'MARCHE', 'gerant@marche.dz', 'demo1234');
  await page.evaluate(() => { location.hash = '#/caisse'; }); await page.waitForSelector('.pcard');
  await page.fill('input[type=search]', 'sucre'); assert.strictEqual(await page.locator('.pcard').count(), 1);
  await page.locator('.pcard').click(); await page.waitForSelector('.dialog input'); await page.fill('.dialog input', '2.5'); await page.getByRole('button', { name: 'Valider' }).click();
  assert.strictEqual(await page.locator('.cline input').first().inputValue(), '2.5'); assert.match(await page.locator('.cline').first().innerText(), /325/);
  await page.locator('.cline input').first().fill('9999'); await page.locator('.cline input').first().dispatchEvent('change');
  await page.waitForSelector('.toast >> text=Stock insuffisant'); await ctx.close();
});

test('livraison : commande, préparation, envoi, livraison par le livreur avec encaissement', { skip }, async () => {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 860 } }); const page = await connexion(ctx, 'BELLE', 'gerant@belle.dz', 'demo1234');
  await page.evaluate(() => { location.hash = '#/caisse'; }); await page.waitForSelector('.pcard');
  await page.locator('.pcard').nth(0).click(); await page.getByRole('button', { name: /Livraison/ }).first().click();
  const f = page.locator('.cart-foot'); await f.locator('input[type=text]').nth(0).fill('Lina Test'); await f.locator('input[type=tel]').fill('0555000111'); await f.locator('input[type=text]').nth(1).fill('5 rue des Tests');
  await f.locator('select').nth(1).selectOption('Oran'); await page.getByRole('button', { name: /Enregistrer la commande/ }).click();
  await page.waitForSelector('.dialog >> text=Commande enregistrée'); await page.locator('.dialog .x').click();
  await page.evaluate(() => { location.hash = '#/livraisons'; }); await page.waitForSelector('.order >> text=Lina Test');
  const carte = () => page.locator('.order', { hasText: 'Lina Test' });
  await carte().getByRole('button', { name: /Préparée/ }).click(); await page.waitForTimeout(700);
  await carte().getByRole('button', { name: /Envoyer en livraison/ }).click(); await page.waitForTimeout(900);
  assert.match(await carte().innerText(), /En livraison/);
  const ctx2 = await nav.newContext({ viewport: { width: 390, height: 780 } }); const liv = await connexion(ctx2, 'BELLE', 'livreur@belle.dz', 'demo1234');
  assert.strictEqual(await liv.locator('.side .navlink').count(), 1, 'le livreur ne voit que ses livraisons');
  const cl = liv.locator('.order', { hasText: 'Lina Test' }); await cl.waitFor(); await cl.getByRole('button', { name: /Livrée/ }).click(); await liv.getByRole('button', { name: 'Livrée' }).last().click();
  await liv.waitForTimeout(900); assert.match(await liv.locator('.kanban').innerText(), /Lina Test/);
  await page.getByRole('button', { name: /Actualiser|↻/ }).first().click().catch(() => {}); await page.reload(); await page.waitForSelector('.order');
  assert.match(await page.locator('.card', { hasText: 'Remise des fonds' }).innerText(), /Yacine/);
  await ctx.close(); await ctx2.close();
});

test('produit : création, recherche, archivage', { skip }, async () => {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 860 } }); const page = await connexion(ctx, 'BELLE', 'gerant@belle.dz', 'demo1234');
  await page.evaluate(() => { location.hash = '#/produits'; }); await page.waitForSelector('.item');
  await page.getByRole('button', { name: /Produit/ }).first().click(); const d = page.locator('.dialog');
  await d.locator('input').first().fill('Crème test e2e'); await d.locator('input[type=number]').nth(1).fill('1200'); await d.locator('input[type=number]').nth(2).fill('15');
  await d.getByRole('button', { name: 'Enregistrer' }).click(); await page.waitForTimeout(900);
  await page.fill('input[type=search]', 'e2e'); assert.strictEqual(await page.locator('.item').count(), 1); assert.match(await page.locator('.item').innerText(), /1\s?200/);
  await ctx.close();
});

test('langues : arabe de droite à gauche, anglais', { skip }, async () => {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 860 } }); const page = await connexion(ctx, 'KIOSQUE', 'gerant@kiosque.dz', 'demo1234', 'ar');
  assert.strictEqual(await page.evaluate(() => document.documentElement.dir), 'rtl'); assert.match(await page.locator('.side').innerText(), /الصندوق/);
  await page.selectOption('.bdp-prefs select', 'en'); await page.waitForTimeout(500); assert.strictEqual(await page.evaluate(() => document.documentElement.dir), 'ltr'); assert.match(await page.locator('.side').innerText(), /Checkout/);
  await ctx.close();
});

test('compte suprême : boutiques, création d\'un client, pas d\'accès pour un gérant', { skip }, async () => {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 860 } }); const page = await connexion(ctx, 'ADMIN', 'admin@boutika.local', 'boutika123');
  assert.match(await page.locator('.side').innerText(), /Boutiques[\s\S]*Prospects/);
  await page.evaluate(() => { location.hash = '#/clients'; }); await page.waitForSelector('text=Nouveau client');
  const f = page.locator('form.card.compact'); await f.locator('input').nth(0).fill('NEWSHOP'); await f.locator('input').nth(1).fill('Boutique Nouvelle'); await f.locator('input[type=email]').first().fill('gerant@newshop.dz');
  await f.getByRole('button', { name: 'Créer le client' }).click(); await page.waitForSelector('text=prêt'); assert.match(await page.locator('pre').first().innerText(), /Code entreprise : NEWSHOP/);
  const g = await nav.newContext({ viewport: { width: 1360, height: 860 } }); const p2 = await connexion(g, 'KIOSQUE', 'gerant@kiosque.dz', 'demo1234');
  assert.doesNotMatch(await p2.locator('.side').innerText(), /Prospects/); await p2.evaluate(() => { location.hash = '#/clients'; }); await p2.waitForTimeout(500); assert.doesNotMatch(await p2.locator('#page').innerText(), /Nouveau client/);
  await ctx.close(); await g.close();
});

test('support : l\'éditeur entre dans une boutique, bandeau visible, retour à l\'administration', { skip }, async () => {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 860 } }); const page = await connexion(ctx, 'ADMIN', 'admin@boutika.local', 'boutika123');
  await page.evaluate(() => { location.hash = '#/clients'; }); await page.waitForSelector('text=Entrer dans l’espace');
  await page.locator('tr', { hasText: 'KIOSQUE' }).first().getByRole('button', { name: /Entrer dans/ }).click();
  await page.waitForSelector('.banner'); assert.match(await page.locator('.banner').innerText(), /Kiosque El Amel/); assert.match(await page.locator('.top').innerText(), /Kiosque El Amel/);
  assert.doesNotMatch(await page.locator('.side').innerText(), /Prospects/, 'en support, jamais les droits d\'éditeur');
  await page.getByRole('button', { name: /Retour à l.administration/ }).click(); await page.waitForSelector('.side >> text=Prospects'); assert.strictEqual(await page.locator('.banner').count(), 0);
  assert.deepStrictEqual(page.__erreurs, []); await ctx.close();
});

test('aide : bouton ?, guides repliables avec captures dans la langue choisie', { skip }, async () => {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 860 } }); const page = await connexion(ctx, 'BELLE', 'gerant@belle.dz', 'demo1234', 'en');
  await page.locator('.helpbtn').click(); await page.waitForSelector('.aide'); assert.ok((await page.locator('.aide').count()) >= 10);
  await page.locator('.aide-head').nth(4).click(); const img = page.locator('.aide-body:visible img').first(); await img.waitFor();
  assert.match(await img.getAttribute('src'), /aide\/en\/20-caisse\.webp$/); await page.waitForTimeout(600); assert.ok(await img.evaluate((i) => i.naturalWidth > 100), 'la capture se charge');
  assert.match(await page.locator('.aide-body:visible').innerText(), /Open Checkout/);
  assert.deepStrictEqual(page.__erreurs, []); await ctx.close();
});
