// Kit commercial : manuel d'utilisation PDF (fr / ar / en) avec captures d'écran, à partir de kit/aide.json et kit/captures/<langue>/.
// Usage : node kit/gen-manuel.js [fr ar en]   ->   kit/Boutika-manuel-<langue>.pdf   (Playwright / Chromium)
'use strict';
const fs = require('node:fs'); const path = require('node:path');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const { B, VERSION, esc, bidi, file, fontsCss, ROOT } = require('./lib');
const AIDE = JSON.parse(fs.readFileSync(path.join(__dirname, 'aide.json'), 'utf8')); const IDX = { fr: 0, ar: 1, en: 2 };
const TXT = {
  fr: { titre: 'Manuel d\'utilisation', sous: 'Caisse, stock, livraison et chiffres pour kiosques, cosmétique et alimentation', ver: 'Version', sommaire: 'Sommaire', intro: 'Avant de commencer',
    introP: ['Boutika réunit en un seul espace le gérant, les responsables, les vendeurs et les livreurs d\'une boutique : caisse tactile, stock, livraison avec paiement à la livraison, crédit clients, achats, dépenses et rapports. Chacun se connecte avec son compte et ne voit que ce qui le concerne.',
      'Boutika s\'adapte à votre commerce : <b>kiosque</b>, <b>cosmétique</b> (variantes, dates de péremption), <b>alimentation</b> (vente au poids, péremption) ou <b>commerce général</b>. Les montants sont en dinars algériens (DA) par défaut.',
      'Chaque écran existe en français, en arabe (lecture de droite à gauche) et en anglais, en mode clair ou sombre. Boutika s\'installe comme une application sur téléphone et ordinateur.'],
    roles: { admin: 'Gérant et responsable', agent: 'Vendeur', livreur: 'Livreur', owner: 'Éditeur (console Boutika)' }, partie: 'Partie', aide: 'Besoin d\'aide ?', aideP: 'Dans l\'application, le bouton « ? » en haut ouvre ces mêmes guides. Pour toute question, contactez votre boutique ou l\'éditeur du logiciel.' },
  ar: { titre: 'دليل الاستخدام', sous: 'صندوق ومخزون وتوصيل وأرقام للأكشاك ومستحضرات التجميل والمواد الغذائية', ver: 'الإصدار', sommaire: 'الفهرس', intro: 'قبل البدء',
    introP: ['يجمع بوتيكا في فضاء واحد مسيّر المتجر والمسؤولين والبائعين والموصّلين: صندوق باللمس ومخزون وتوصيل بالدفع عند الاستلام وديون الزبائن ومشتريات ومصاريف وتقارير. يدخل كل شخص بحسابه ولا يرى إلا ما يخصّه.',
      'يتكيّف بوتيكا مع تجارتك: <b>كشك</b> أو <b>مستحضرات تجميل</b> (أنواع وتواريخ صلاحية) أو <b>مواد غذائية</b> (بيع بالوزن وصلاحية) أو <b>تجارة عامة</b>. المبالغ بالدينار الجزائري (DA) افتراضياً.',
      'كل شاشة متوفرة بالفرنسية والعربية (من اليمين إلى اليسار) والإنجليزية، بمظهر فاتح أو داكن. يُثبَّت بوتيكا كتطبيق على الهاتف والحاسوب.'],
    roles: { admin: 'المسيّر والمسؤول', agent: 'البائع', livreur: 'الموصّل', owner: 'الناشر (لوحة بوتيكا)' }, partie: 'الجزء', aide: 'تحتاج مساعدة؟', aideP: 'داخل التطبيق، يفتح الزر «؟» في الأعلى هذه الأدلة نفسها. لأي سؤال تواصل مع متجرك أو مع ناشر البرنامج.' },
  en: { titre: 'User manual', sous: 'Checkout, stock, delivery and figures for kiosks, cosmetics and food shops', ver: 'Version', sommaire: 'Contents', intro: 'Before you start',
    introP: ['Boutika brings the manager, supervisors, sellers and drivers of a shop into one space: touch checkout, stock, delivery with cash on delivery, customer credit, purchases, expenses and reports. Everyone signs in with their own account and only sees what concerns them.',
      'Boutika adapts to your business: <b>kiosk</b>, <b>cosmetics</b> (variants, expiry dates), <b>food &amp; grocery</b> (sold by weight, expiry) or <b>general store</b>. Amounts are in Algerian dinars (DA) by default.',
      'Every screen exists in French, Arabic (right to left) and English, in light or dark mode. Boutika installs like an app on phone and computer.'],
    roles: { admin: 'Manager and supervisor', agent: 'Seller', livreur: 'Driver', owner: 'Publisher (Boutika console)' }, partie: 'Part', aide: 'Need help?', aideP: 'In the app, the “?” button at the top opens these same guides. For any question, contact your shop or the software publisher.' }
};
function html(lang) {
  const T = TXT[lang]; const i = IDX[lang]; const rtl = lang === 'ar'; const cap = (n) => file(__dirname, 'captures', lang, n + '.png'); const logo = file(ROOT, 'web', 'logo.svg');
  const has = (n) => fs.existsSync(path.join(__dirname, 'captures', lang, n + '.png')); const toc = []; let body = '';
  Object.keys(T.roles).forEach((role, ri) => {
    const topics = AIDE.roles[role]; if (!topics) return;
    body += `<section class="part"><div class="partno">${T.partie} ${ri + 1}</div><h1>${esc(T.roles[role])}</h1></section>`; toc.push([T.roles[role], 1]);
    topics.forEach((tp, k) => {
      toc.push([`${ri + 1}.${k + 1}  ${tp.t[i]}`, 2]); const imgs = tp.img.filter(has); const m = imgs.length && imgs.every((n) => /^m-/.test(n));
      body += `<section class="topic"><h2><span class="n">${ri + 1}.${k + 1}</span> ${bidi(tp.t[i], rtl)}</h2><ol>${tp.steps.map((s) => `<li>${bidi(s[i], rtl)}</li>`).join('')}</ol><div class="shots ${m ? 'm' : ''}">${imgs.map((n) => `<figure><img src="${cap(n)}"></figure>`).join('')}</div></section>`;
    });
  });
  return `<!DOCTYPE html><html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>Boutika — ${esc(T.titre)}</title><style>${fontsCss()}
@page{size:A4;margin:16mm 14mm 18mm}
*{box-sizing:border-box}body{margin:0;font-size:11pt;line-height:1.65;color:${B.ink}}
.cover{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:linear-gradient(160deg,${B.deep},${B.green});color:#fff;margin:-16mm -14mm -18mm;padding:20mm;page-break-after:always;height:297mm}
.cover img.m{width:46mm;margin-bottom:8mm;border-radius:10mm}.cover .w{font-size:44pt;font-weight:800;letter-spacing:-.01em;margin:0 0 12mm}.cover .w b{color:${B.orange}}.cover h1{font-size:28pt;color:#fff;margin:0 0 6mm}.cover p{font-size:13pt;max-width:130mm;opacity:.92}.cover small{margin-top:16mm;opacity:.75}
h1{font-size:22pt;color:${B.deep};margin:0 0 6mm}h2{font-size:15pt;color:${B.green};margin:0 0 3mm;break-after:avoid}.n{display:inline-block;background:${B.orange};color:#fff;border-radius:12px;padding:0 9px;font-size:11pt;margin-inline-end:6px}
.toc{page-break-after:always}.toc div{display:flex;gap:8px;padding:3px 0;border-bottom:1px dotted ${B.line}}.toc .l1{font-weight:700;margin-top:6mm;color:${B.deep};border-bottom:2px solid ${B.orange}}.toc .l2{padding-inline-start:6mm}
.part{page-break-before:always;page-break-after:always;height:250mm;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center}.part h1{font-size:30pt}.partno{color:${B.orange};font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin-bottom:4mm}
.topic{break-inside:avoid-page;margin:0 0 9mm;padding-bottom:4mm}ol{margin:0 0 4mm;padding-inline-start:6mm}li{margin:2mm 0}
.shots{display:flex;flex-direction:column;gap:4mm;align-items:center}.shots.m{flex-direction:row;flex-wrap:wrap;justify-content:center}figure{margin:0;border:1px solid ${B.line};border-radius:8px;overflow:hidden;box-shadow:0 1px 6px rgba(0,0,0,.15)}.shots img{display:block;width:100%}.shots figure{max-width:112mm}.shots.m figure{width:52mm}
.intro p{margin:0 0 4mm}.intro{page-break-after:always}.help{break-inside:avoid;margin-top:10mm;padding:6mm;background:${B.cream};border:1px solid ${B.line};border-radius:8px}
</style></head><body>
<div class="cover"><img class="m" src="${logo}"><div class="w" dir="ltr">Bou<b>tika</b></div><h1>${esc(T.titre)}</h1><p>${esc(T.sous)}</p><small>${T.ver} ${VERSION} · © 2026 JawlaDev — Tous droits réservés · jawladev.com · boutika.jawladev.com</small></div>
<div class="toc"><h1>${T.sommaire}</h1>${toc.map(([x, l]) => `<div class="l${l}">${esc(x)}</div>`).join('')}</div>
<div class="intro"><h1>${T.intro}</h1>${T.introP.map((p) => `<p>${p}</p>`).join('')}</div>
${body}
<div class="help"><h2>${T.aide}</h2><p>${esc(T.aideP)}</p></div>
</body></html>`;
}
(async () => {
  const langs = process.argv.slice(2).length ? process.argv.slice(2) : ['fr', 'ar', 'en']; const b = await chromium.launch();
  for (const l of langs) {
    const f = path.join(__dirname, '.manuel-' + l + '.html'); fs.writeFileSync(f, html(l)); const p = await b.newPage();
    await p.goto('file://' + f); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
    await p.pdf({ path: path.join(__dirname, 'Boutika-manuel-' + l + '.pdf'), format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#888">Boutika — <span class="pageNumber"></span> / <span class="totalPages"></span></div>', margin: { top: '16mm', bottom: '18mm', left: '14mm', right: '14mm' } });
    fs.unlinkSync(f); console.log('Boutika-manuel-' + l + '.pdf');
  }
  await b.close();
})();
