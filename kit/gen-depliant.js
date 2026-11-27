// Kit commercial : dépliant A4 paysage à deux plis (pli roulé, 6 volets de 99 mm), en français, arabe et anglais -> kit/Boutika-depliant-fr.pdf, -ar.pdf, -en.pdf (+ aperçus PNG).
// Chaque PDF = 2 pages : 1 = extérieur (volet rabattu | quatrième de couverture | couverture), 2 = intérieur (3 volets de lecture). Imprimer en recto-verso, retournement sur le bord COURT.
// Volets : extérieur [rabat 97 | dos 100 | couverture 100], intérieur [100 | 100 | 97]. L'arabe se lit de droite à gauche : la mise en page est inversée.
// Usage : node kit/gen-depliant.js   (captures : kit/captures/fr|ar|en ; Python segno pour le QR)
'use strict';
const fs = require('node:fs'); const path = require('node:path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const { B, SITE, SIGN, esc, bidi, file, fontsCss, qrSvg, ROOT } = require('./lib');
const qr = qrSvg(SITE, B.deep); const TAG_AR = 'تسيير متجرك ببساطة وجمال: صندوق، مخزون، توصيل، ديون الزبائن وأرقام';
const T = {
  fr: { dir: 'ltr',
    front: { h: 'La gestion de votre commerce, simple et belle', sub: 'Caisse · stock · livraison · crédit · chiffres', badge: 'Essai gratuit' },
    back: { h: 'Essayez Boutika gratuitement', p: 'Sans engagement. Une démonstration de 15 minutes sur vos produits et vos tarifs, puis un essai avec vos vraies données.', scan: 'Scannez pour essayer la démo', who: SIGN.nom, alias: 'L\'équipe Boutika' },
    flap: { h: 'Démarrer en 3 étapes', steps: [['Demandez votre essai', 'Un formulaire sur la page d\'accueil de Boutika, ou un simple appel.'], ['Nous préparons votre boutique', 'Catégories, produits, comptes : nous vous guidons au démarrage.'], ['Vous vendez, nous suivons', 'Aide intégrée en trois langues, et un support quand il le faut.']], note: 'Rien à acheter.', note2: 'Boutika s\'ouvre dans le navigateur et s\'installe sur le téléphone comme une application.' },
    p1: { h: 'Vous reconnaissez-vous ?', items: ['Un cahier pour les ventes, des calculs à la main', 'Un stock « dans la tête » : ruptures découvertes trop tard, produits périmés jetés', 'Des livreurs dont on suit l\'argent au téléphone', 'Des crédits clients oubliés, sans rappel', 'Aucune idée du bénéfice réel avant la fin du mois'], lead: 'Boutika remplace tout cela par un seul outil, simple et beau.', cap: 'La caisse : touchez, scannez, encaissez.' },
    p2: { h: 'Tout, de la caisse au bénéfice', feats: [['Caisse tactile', 'scan, poids, remises, ticket imprimable'], ['Stock et péremption', 'alertes avant la rupture ou la perte'], ['Livraison', 'tarifs par wilaya, paiement à la livraison'], ['Crédits clients', 'versements et rappel au client'], ['Achats et fournisseurs', 'prix d\'achat moyen, dettes suivies'], ['Chiffres clairs', 'bénéfice, dépenses, meilleurs produits']] },
    p3: { h: 'Pensé pour chacun', roles: [['Gérant', 'voit tout : chiffres, stock, équipe'], ['Responsable', 'stock, achats, dépenses, rapports'], ['Vendeur', 'caisse et clients, sans voir les marges'], ['Livreur', 'ses courses : appel, itinéraire, encaissement']], lng: 'Français · العربية · English — kiosque, cosmétique, alimentation', cta1: 'Essai gratuit', cta2: SIGN.tel + ' · ' + SIGN.mail } },
  ar: { dir: 'rtl',
    front: { h: 'تسيير متجرك ببساطة وجمال', sub: 'صندوق · مخزون · توصيل · ديون · أرقام', badge: 'تجربة مجانية' },
    back: { h: 'جرّبوا بوتيكا مجاناً', p: 'دون أي التزام. عرض مدته 15 دقيقة على منتجاتكم وتعريفاتكم، ثم تجربة ببياناتكم الحقيقية.', scan: 'امسحوا الرمز لتجربة العرض', who: SIGN.nom, alias: 'فريق بوتيكا' },
    flap: { h: 'ابدؤوا في 3 خطوات', steps: [['اطلبوا تجربتكم', 'استمارة في الصفحة الرئيسية لبوتيكا، أو مكالمة بسيطة.'], ['نجهّز متجركم', 'الفئات والمنتجات والحسابات: نرافقكم عند الانطلاق.'], ['أنتم تبيعون ونحن نتابع', 'مساعدة مدمجة بثلاث لغات، ودعم عند الحاجة.']], note: 'لا شيء للشراء.', note2: 'يُفتح بوتيكا في المتصفح ويُثبَّت على الهاتف كتطبيق.' },
    p1: { h: 'هل تعرفون هذا الحال؟', items: ['دفتر للمبيعات وحسابات يدوية', 'مخزون «في الرأس»: نفاد يُكتشف متأخراً ومنتجات منتهية تُرمى', 'موصّلون تُتابَع أموالهم بالهاتف', 'ديون زبائن منسية بلا تذكير', 'لا فكرة عن الربح الحقيقي قبل نهاية الشهر'], lead: 'يعوّض بوتيكا كل هذا بأداة واحدة بسيطة وجميلة.', cap: 'الصندوق: المس، امسح، حصّل.' },
    p2: { h: 'كل شيء، من الصندوق إلى الربح', feats: [['صندوق باللمس', 'مسح ووزن وتخفيضات ووصل للطباعة'], ['المخزون والصلاحية', 'تنبيهات قبل النفاد أو الخسارة'], ['التوصيل', 'تعريفات لكل ولاية ودفع عند الاستلام'], ['ديون الزبائن', 'دفعات وتذكير الزبون'], ['المشتريات والموردون', 'متوسط سعر الشراء وتتبع الديون'], ['أرقام واضحة', 'الربح والمصاريف وأفضل المنتجات']] },
    p3: { h: 'مصمَّم لكل واحد', roles: [['المسيّر', 'يرى كل شيء: الأرقام والمخزون والفريق'], ['المسؤول', 'المخزون والمشتريات والمصاريف والتقارير'], ['البائع', 'الصندوق والزبائن دون رؤية الهوامش'], ['الموصّل', 'توصيلاته: اتصال ومسار وتحصيل']], lng: 'العربية · Français · English — كشك، تجميل، مواد غذائية', cta1: 'تجربة مجانية', cta2: SIGN.tel + ' · ' + SIGN.mail } },
  en: { dir: 'ltr',
    front: { h: 'Run your shop simply and beautifully', sub: 'Checkout · stock · delivery · credit · figures', badge: 'Free trial' },
    back: { h: 'Try Boutika for free', p: 'No commitment. A 15-minute demo on your own products and prices, then a trial with your real data.', scan: 'Scan to try the demo', who: SIGN.nom, alias: 'The Boutika team' },
    flap: { h: 'Start in 3 steps', steps: [['Request your trial', 'A form on the Boutika home page, or a simple call.'], ['We prepare your shop', 'Categories, products, accounts: we guide you at the start.'], ['You sell, we follow up', 'In-app help in three languages, and support when needed.']], note: 'Nothing to buy.', note2: 'Boutika opens in the browser and installs on the phone like an app.' },
    p1: { h: 'Does this sound familiar?', items: ['A notebook for sales, hand calculations', 'Stock “in your head”: stock-outs found too late, expired goods thrown away', 'Drivers whose cash is tracked by phone', 'Forgotten customer credit, no reminders', 'No idea of the real profit before month-end'], lead: 'Boutika replaces all of this with a single tool, simple and beautiful.', cap: 'Checkout: tap, scan, charge.' },
    p2: { h: 'Everything, from checkout to profit', feats: [['Touch checkout', 'scan, weight, discounts, printable receipt'], ['Stock and expiry', 'alerts before the stock-out or the loss'], ['Delivery', 'fees per wilaya, cash on delivery'], ['Customer credit', 'payments and customer reminder'], ['Purchases and suppliers', 'average cost, debts tracked'], ['Clear figures', 'profit, expenses, best-selling products']] },
    p3: { h: 'Designed for everyone', roles: [['Manager', 'sees it all: figures, stock, team'], ['Supervisor', 'stock, purchases, expenses, reports'], ['Seller', 'checkout and customers, without margins'], ['Driver', 'own runs: call, directions, collect']], lng: 'English · Français · العربية — kiosk, cosmetics, food', cta1: 'Free trial', cta2: SIGN.tel + ' · ' + SIGN.mail } }
};
const cap = (l, n) => file(__dirname, 'captures', l, n + '.png'); const logo = file(ROOT, 'web', 'icons', 'icon-512.png');
function doc(l) {
  const t = T[l]; const rtl = t.dir === 'rtl'; const b = (s) => bidi(s, rtl);
  const rows = (arr) => arr.map((x) => `<li><i>✓</i><span><b>${b(x[0])}</b><br>${b(x[1])}</span></li>`).join('');
  const outside = `<section class="pg" dir="${t.dir}">
 <div class="pn flap" style="width:97mm"><h2>${b(t.flap.h)}</h2><ol>${t.flap.steps.map((s, i) => `<li><em>${i + 1}</em><span><b>${b(s[0])}</b><br>${b(s[1])}</span></li>`).join('')}</ol><div class="note"><b>${b(t.flap.note)}</b><br>${b(t.flap.note2)}</div></div>
 <div class="pn back" style="width:100mm"><div class="bk"><h2>${b(t.back.h)}</h2><p>${b(t.back.p)}</p><div class="qr">${qr}<div>${b(t.back.scan)}</div><small dir="ltr"><b>demo / demo</b> · ${SITE.replace('https://', '')}</small></div>
  <div class="who"><b>${b(t.back.who)}</b><br>${b(t.back.alias)}<div dir="ltr" class="ct">✉ ${SIGN.mail}<br>${SIGN.form.replace('https://', '')}<br><small>© 2026 JawlaDev — jawladev.com</small></div></div></div></div>
 <div class="pn front" style="width:100mm"><img class="lg" src="${logo}"><div class="nm" dir="ltr">Bou<span>tika</span></div><h1>${b(t.front.h)}</h1><div class="sub">${b(t.front.sub)}</div>${l === 'fr' ? `<div class="tgar" dir="rtl">${bidi(TAG_AR, true)}</div>` : ''}<div class="badge">${b(t.front.badge)}</div></div></section>`;
  const inside = `<section class="pg in" dir="${t.dir}">
 <div class="pn" style="width:100mm"><h2>${b(t.p1.h)}</h2><ul class="pb">${t.p1.items.map((x) => `<li>${b(x)}</li>`).join('')}</ul><p class="lead">${b(t.p1.lead)}</p><img class="shot" src="${cap(l, '20-caisse')}"><div class="cp">${b(t.p1.cap)}</div></div>
 <div class="pn" style="width:100mm"><h2>${b(t.p2.h)}</h2><ul class="ft">${rows(t.p2.feats)}</ul><img class="shot" src="${cap(l, '10-accueil')}"></div>
 <div class="pn last" style="width:97mm"><h2>${b(t.p3.h)}</h2><ul class="ro">${t.p3.roles.map((x) => `<li><b>${b(x[0])}</b> — ${b(x[1])}</li>`).join('')}</ul><div class="phs"><img src="${cap(l, 'm-20-caisse')}"><img src="${cap(l, 'm-40-courses')}"></div><div class="lng">${b(t.p3.lng)}</div><div class="cta"><b>${b(t.p3.cta1)}</b><br><span dir="ltr">${esc(t.p3.cta2)}</span></div></div></section>`;
  return outside + inside;
}
const css = `${fontsCss()}@page{size:297mm 210mm;margin:0}*{box-sizing:border-box}body{margin:0;color:${B.ink}}
.pg{width:297mm;height:210mm;display:flex;page-break-after:always;overflow:hidden}.pn{height:210mm;padding:10mm 8mm;position:relative;overflow:hidden;background:${B.cream}}
h1,h2{color:${B.deep};margin:0}h2{font-size:17pt;line-height:1.25;margin-bottom:7mm}ul,ol{list-style:none;margin:0;padding:0}
li{display:flex;gap:3.5mm;font-size:10.4pt;line-height:1.45;color:#4a5a4d;margin:0 0 5mm}li b{color:${B.deep};font-size:11.4pt}
li i,li em{flex:none;width:7.4mm;height:7.4mm;border-radius:50%;background:${B.orange};color:#fff;font-style:normal;font-weight:800;font-size:8.5pt;display:grid;place-items:center;margin-top:.5mm}
.front{background:linear-gradient(165deg,${B.deep},${B.green});color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12mm 9mm}
.front .lg{width:36mm;height:36mm;border-radius:8mm;margin-bottom:6mm}.nm{font-size:32pt;font-weight:800;color:#fff;letter-spacing:-.01em;line-height:1.1;margin-bottom:6mm}.nm span{color:${B.orange}}.front h1{color:#fff;font-size:18pt;line-height:1.3;margin-bottom:4mm}
.sub{font-size:10pt;color:${B.pale};margin-bottom:6mm}.tgar{font-size:10pt;line-height:1.55;color:${B.orange}}.badge{margin-top:10mm;background:${B.orange};color:#fff;font-weight:800;font-size:14pt;padding:3mm 9mm;border-radius:20mm}
.back{background:${B.deep};color:#fff;display:flex;align-items:center}.bk{width:100%;text-align:center}.back h2{color:${B.orange};font-size:17pt}.back p{font-size:10.4pt;line-height:1.5;color:${B.pale};margin:0 0 6mm}
.qr{background:#fff;color:${B.deep};border-radius:4mm;padding:3.5mm;width:46mm;margin:0 auto 7mm;font-size:8pt;font-weight:700;line-height:1.3}.qr svg{width:38mm;height:38mm;display:block;margin:0 auto 2mm}.qr small{font-size:6.4pt;font-weight:600;color:#4a5a4d}
.who{font-size:11pt;line-height:1.5}.ct{margin-top:3mm;font-size:10pt}.flap{background:#fff}.flap li{align-items:flex-start}.note{margin-top:10mm;background:${B.cream};border:1px solid ${B.line};border-radius:3mm;padding:5mm;font-size:10.4pt;color:#4a5a4d;line-height:1.5}.note b{color:${B.deep}}
.in .pn{background:${B.cream}}.in .pn:nth-child(2){background:#fff}.pb li{display:block;position:relative;padding-inline-start:5.5mm;margin-bottom:3.6mm}.pb li:before{content:'';position:absolute;inset-inline-start:0;top:2.2mm;width:2mm;height:2mm;border-radius:50%;background:${B.orange}}
.lead{font-size:12pt;font-weight:700;color:${B.deep};margin:6mm 0}.shot{width:100%;border:.4mm solid ${B.line};border-radius:2mm;box-shadow:0 1mm 3mm rgba(0,0,0,.2)}.cp{font-size:8.6pt;color:${B.muted};text-align:center;margin-top:1.5mm}
.in .pn:nth-child(2) .shot{margin-top:3mm}.ro li{display:block;font-size:10.4pt;margin-bottom:4mm}.phs{display:flex;gap:3mm;justify-content:center;margin:5mm 0}.phs img{width:40mm;border:1.2mm solid ${B.deep};border-radius:4mm;box-shadow:0 1mm 3mm rgba(0,0,0,.3)}
.lng{font-size:9.4pt;text-align:center;color:#4a5a4d;margin-bottom:4mm}.cta{background:${B.deep};color:#fff;border-radius:3mm;text-align:center;padding:4mm;font-size:10pt}.cta b{color:${B.orange};font-size:13pt}`;
(async () => {
  const b = await chromium.launch();
  for (const l of ['fr', 'ar', 'en']) {
    const f = path.join(__dirname, '.depliant-' + l + '.html'); fs.writeFileSync(f, `<!DOCTYPE html><html lang="${l}"><head><meta charset="utf-8"><style>${css}</style></head><body>${doc(l)}</body></html>`);
    const p = await b.newPage({ viewport: { width: 1123, height: 794 }, deviceScaleFactor: 1.5 }); await p.goto('file://' + f); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
    await p.pdf({ path: path.join(__dirname, 'Boutika-depliant-' + l + '.pdf'), width: '297mm', height: '210mm', printBackground: true });
    const secs = await p.$$('.pg'); for (let i = 0; i < secs.length; i++) await secs[i].screenshot({ path: path.join(__dirname, 'Boutika-depliant-' + l + '-' + ['exterieur', 'interieur'][i] + '.png') });
    await p.close(); fs.unlinkSync(f); console.log('Boutika-depliant-' + l + '.pdf + aperçus');
  }
  await b.close();
})();
