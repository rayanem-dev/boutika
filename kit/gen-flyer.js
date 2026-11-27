// Kit commercial : flyer A5 recto / verso, prêt à imprimer -> kit/Boutika-flyer.pdf (recto français, verso arabe) et kit/Boutika-flyer-en.pdf (recto anglais, verso français) + aperçus PNG.
// QR code vers la page de demande d'essai. Usage : node kit/gen-flyer.js   (captures : node dev/kit-shots.js fr|ar|en ; Python segno pour le QR)
'use strict';
const fs = require('node:fs'); const path = require('node:path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const { B, SITE, SIGN, esc, bidi, file, fontsCss, qrSvg, ROOT } = require('./lib');
const qr = qrSvg(SITE, B.deep);
const T = {
  fr: { dir: 'ltr', tag: 'La gestion de votre commerce, simple et belle', h: 'Fini le cahier, les ruptures surprises et l\'argent des livreurs qu\'on oublie.',
    pts: [['Caisse tactile avec scan', 'espèces, carte, CCP ou crédit, ticket imprimable'], ['Stock et péremption surveillés', 'alertes avant la rupture ou la perte'], ['Livraison avec paiement à la livraison', 'tarifs par wilaya, remise des fonds suivie'], ['Crédits clients', 'fiche, versements, rappel au client'], ['Bénéfice du jour en un coup d\'œil', 'ventes, dépenses, meilleurs produits'], ['Kiosque · cosmétique · alimentation', 'français, العربية, English — installable sur téléphone']],
    cta: 'Essai gratuit', cta2: 'sans engagement — démonstration de 15 minutes', scan: 'Scannez pour essayer la démo', who: SIGN.nom, alias: 'L\'équipe Boutika', img: 'm-20-caisse' },
  ar: { dir: 'rtl', tag: 'تسيير متجرك ببساطة وجمال', h: 'وداعاً للدفتر، ومفاجآت النفاد، وأموال الموصّلين المنسية.',
    pts: [['صندوق باللمس مع المسح', 'نقداً أو بطاقة أو CCP أو دَين، ووصل قابل للطباعة'], ['مخزون وصلاحية تحت المراقبة', 'تنبيهات قبل النفاد أو الخسارة'], ['توصيل مع الدفع عند الاستلام', 'تعريفات لكل ولاية ومتابعة تسليم الأموال'], ['ديون الزبائن', 'ملف ودفعات وتذكير الزبون'], ['ربح اليوم بنظرة واحدة', 'المبيعات والمصاريف وأفضل المنتجات'], ['كشك · تجميل · مواد غذائية', 'العربية، Français، English — قابل للتثبيت على الهاتف']],
    cta: 'تجربة مجانية', cta2: 'دون التزام — عرض مدته 15 دقيقة', scan: 'امسحوا الرمز لتجربة العرض', who: SIGN.nom, alias: 'فريق بوتيكا', img: 'm-20-caisse' },
  en: { dir: 'ltr', tag: 'Run your shop simply and beautifully', h: 'No more notebooks, surprise stock-outs or forgotten driver cash.',
    pts: [['Touch checkout with scanning', 'cash, card, CCP or credit, printable receipt'], ['Stock and expiry watched', 'alerts before the stock-out or the loss'], ['Delivery with cash on delivery', 'fees per wilaya, tracked cash handover'], ['Customer credit', 'file, payments, customer reminder'], ['Today\'s profit at a glance', 'sales, expenses, best-selling products'], ['Kiosk · cosmetics · food', 'English, Français, العربية — installable on phones']],
    cta: 'Free trial', cta2: 'no commitment — 15-minute demo', scan: 'Scan to try the demo', who: SIGN.nom, alias: 'The Boutika team', img: 'm-20-caisse' }
};
const img = (l, n) => file(__dirname, 'captures', l, n + '.png'); const logo = file(ROOT, 'web', 'icons', 'icon-512.png');
function page(l) {
  const t = T[l]; const rtl = t.dir === 'rtl';
  return `<section class="pg" dir="${t.dir}" lang="${l}">
<header><img class="lg" src="${logo}"><div><div class="nm" dir="ltr">Bou<span>tika</span></div><div class="tg">${bidi(t.tag, rtl)}</div></div></header>
<div class="mid"><div class="txt"><h1>${bidi(t.h, rtl)}</h1><ul>${t.pts.map((p) => `<li><i>✓</i><span><b>${bidi(p[0], rtl)}</b><br>${bidi(p[1], rtl)}</span></li>`).join('')}</ul></div>
<div class="ph"><img src="${img(l, t.img)}"></div></div>
<footer><div class="cta"><div class="c1">${esc(t.cta)}</div><div class="c2">${esc(t.cta2)}</div><div class="who"><b>${esc(t.who)}</b><br>${bidi(t.alias, rtl)}</div><div class="ct" dir="ltr">✉ ${SIGN.mail}<br>${SIGN.form.replace('https://', '')}<br><small>© 2026 JawlaDev — jawladev.com</small></div></div>
<div class="qr">${qr}<div>${esc(t.scan)}</div><small dir="ltr"><b>demo / demo</b> · ${SITE.replace('https://', '')}</small></div></footer></section>`;
}
const css = `${fontsCss()}@page{size:148mm 210mm;margin:0}*{box-sizing:border-box}body{margin:0;color:${B.ink}}
.pg{width:148mm;height:210mm;position:relative;overflow:hidden;background:${B.cream};page-break-after:always;display:flex;flex-direction:column}
header{background:linear-gradient(160deg,${B.deep},${B.green});color:#fff;padding:9mm 9mm 8mm;display:flex;gap:5mm;align-items:center}.lg{width:21mm;height:21mm;border-radius:5mm}
.nm{font-size:27pt;font-weight:800;color:#fff;letter-spacing:-.01em;line-height:1.1}.nm span{color:${B.orange}}.tg{font-size:8.8pt;line-height:1.45;color:${B.pale};margin-top:1.5mm}
.mid{flex:1;display:flex;gap:4mm;padding:7mm 8mm 3mm;align-items:flex-start}.txt{flex:1}h1{font-size:14pt;line-height:1.28;color:${B.deep};margin:0 0 4mm}
ul{list-style:none;margin:0;padding:0}li{display:flex;gap:3mm;margin:0 0 3.1mm;font-size:8.6pt;line-height:1.38;color:#4a5a4d}li b{color:${B.deep};font-size:9.4pt}
li i{flex:none;width:5.6mm;height:5.6mm;border-radius:50%;background:${B.orange};color:#fff;font-style:normal;font-weight:800;font-size:8pt;display:grid;place-items:center;margin-top:.6mm}
.ph{width:44mm;flex:none;margin-top:2mm}.ph img{width:100%;border-radius:5mm;border:1.6mm solid ${B.deep};box-shadow:0 2mm 5mm rgba(0,0,0,.28)}
footer{background:${B.deep};color:#fff;padding:6mm 8mm;display:flex;gap:6mm;align-items:center;justify-content:space-between}.cta{flex:1}
.c1{font-size:19pt;font-weight:800;color:${B.orange};line-height:1.1}.c2{font-size:9pt;margin:1.5mm 0 3mm;color:${B.pale}}.who{font-size:9pt;line-height:1.4}.ct{font-size:8.6pt;margin-top:1.5mm;color:#fff}
.qr{background:#fff;color:${B.deep};border-radius:3mm;padding:2.5mm;width:34mm;text-align:center;font-size:7pt;font-weight:700;line-height:1.25}.qr svg{width:28mm;height:28mm;display:block;margin:0 auto 1.5mm}.qr small{font-size:5.6pt;font-weight:600;color:#4a5a4d}`;
(async () => {
  const b = await chromium.launch();
  for (const [nom, pages] of [['Boutika-flyer', ['fr', 'ar']], ['Boutika-flyer-en', ['en', 'fr']]]) {
    const f = path.join(__dirname, '.flyer.html'); fs.writeFileSync(f, `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${pages.map(page).join('')}</body></html>`);
    const p = await b.newPage({ viewport: { width: 560, height: 794 }, deviceScaleFactor: 2 }); await p.goto('file://' + f); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
    await p.pdf({ path: path.join(__dirname, nom + '.pdf'), width: '148mm', height: '210mm', printBackground: true });
    const secs = await p.$$('.pg'); for (let i = 0; i < secs.length; i++) await secs[i].screenshot({ path: path.join(__dirname, nom + '-' + ['recto', 'verso'][i] + '-' + pages[i] + '.png') });
    await p.close(); console.log(nom + '.pdf + aperçus');
  }
  fs.unlinkSync(path.join(__dirname, '.flyer.html')); await b.close();
})();
