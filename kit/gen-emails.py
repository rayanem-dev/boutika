"""Kit commercial : e-mails vendeur en HTML (prêts à envoyer) -> kit/emails/*.html + index.html, et messages courts WhatsApp / SMS -> kit/mail-prospect.md.
Mode d'emploi : ouvrir le fichier dans Chrome, Ctrl+A, Ctrl+C, puis coller dans un nouveau message Gmail / Outlook ; l'objet se copie depuis index.html.
Images hébergées sur le site public (web/mail/ + web/icons/, publiés avec le site).
Usage : python3 -I kit/gen-emails.py"""
import html, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); OUT = os.path.join(HERE, 'emails'); os.makedirs(OUT, exist_ok=True)
SITE = 'https://boutika.jawladev.com/'; TEL = '0670779792'; MAIL = 'rayanem@gmail.com'
GREEN, DEEP, ORANGE, CREAM = '#3F7D1E', '#24470F', '#F28C28', '#F5F7F0'
e = html.escape
# images des e-mails (publiées avec le site : web/mail/)
os.makedirs(os.path.join(ROOT, 'web', 'mail'), exist_ok=True)
for l in ('fr', 'ar', 'en'):
    src = os.path.join(HERE, 'captures', l, '10-accueil.png')
    if os.path.exists(src): im = Image.open(src).convert('RGB'); im.resize((1072, int(im.height * 1072 / im.width)), Image.LANCZOS).save(os.path.join(ROOT, 'web', 'mail', 'accueil-%s.jpg' % l), quality=84)

# ---------------------------------------------------------------- contenu
MAILS = {}
MAILS['premier-contact-fr'] = dict(lang='fr', subject='Votre commerce géré depuis un seul outil — essai gratuit de Boutika', hello='Bonjour [Prénom],',
  title='Votre commerce, géré depuis un seul outil',
  intro=['Tenir une boutique, c\'est souvent un cahier de ventes, un stock « dans la tête », des crédits à retrouver, des livreurs dont on suit l\'argent au téléphone — et personne pour dire combien on a vraiment gagné aujourd\'hui.',
         'Boutika réunit tout, de la caisse au bénéfice du mois :'],
  bullets=[('Une caisse tactile', ': scan du code-barres (lecteur ou caméra du téléphone), vente au poids, espèces, carte, CCP ou crédit, ticket imprimable.'),
           ('Un stock qui prévient', ': ruptures, stock bas et dates de péremption proches, inventaire en quelques minutes.'),
           ('La livraison maîtrisée', ': tarifs par wilaya, livreurs, paiement à la livraison et remise des fonds suivie.'),
           ('Le crédit sous contrôle', ': fiche client, versements, rappel WhatsApp en un geste.'),
           ('Des chiffres clairs', ': ventes, bénéfice, dépenses, meilleurs produits, jour après jour.'),
           ('Un modèle pour votre commerce', ': kiosque, cosmétique, alimentation ou commerce général, prêt à l\'emploi.'),
           ('Des droits par profil', ': gérant, responsable, vendeur, livreur — chacun voit ce qui le concerne.'),
           ('Français, arabe et anglais', ', mode clair ou sombre, installable sur le téléphone comme une application.')],
  outro=['Rien à acheter : Boutika s\'ouvre dans le navigateur et se met en route en une journée.'],
  offer_title='Essayez gratuitement, sans engagement', offer='Je vous propose une démonstration de 15 minutes sur vos produits et vos tarifs, puis un essai gratuit avec vos vraies données.',
  cta='Demander mon essai gratuit', ask='Quand êtes-vous disponible cette semaine ?', bye='Cordialement,', name='Rayane Redha Madani', alias='Rayane M. — éditeur de Boutika', img='accueil-fr.jpg')
MAILS['direction-fr'] = dict(lang='fr', subject='Plus de cahiers ni de ventes perdues : l\'essai gratuit de Boutika pour [Nom du commerce]', hello='Bonjour [Prénom],',
  title='La vue d\'ensemble de votre commerce, chaque jour',
  intro=['Quand on a plusieurs vendeurs, un livreur et des clients à crédit, le gérant n\'a la vue d\'ensemble qu\'à la fin du mois — quand il est trop tard pour corriger.', 'Boutika vous la donne chaque jour :'],
  bullets=[('Le bénéfice réel', ': ventes, coût des produits, dépenses et résultat, sans calcul à la main.'), ('Les ruptures et les périmés', 'signalés sur l\'accueil, avant la perte.'),
           ('L\'argent des livreurs', ': qui a livré, qui doit combien, remise des fonds confirmée.'), ('Les crédits clients', ': qui doit quoi, depuis quand, avec rappel WhatsApp.'),
           ('Des vendeurs encadrés', ': ils encaissent sans voir vos prix d\'achat ni vos marges ; seules les annulations passent par un responsable.'), ('Vos données chez vous', ': export CSV et sauvegarde à tout moment.')],
  outro=['Elle fonctionne sur ordinateur et téléphone, sans matériel à acheter.'],
  offer_title='Puis-je vous la montrer sur votre commerce ?', offer='La démonstration dure 15 minutes. L\'essai est gratuit et sans engagement.',
  cta='Demander mon essai gratuit', ask='Quel jour vous conviendrait ?', bye='Bien cordialement,', name='Rayane Redha Madani', alias='Rayane M. — éditeur de Boutika', img='accueil-fr.jpg')
MAILS['relance-fr'] = dict(lang='fr', subject='Re : Boutika — démonstration pour [Nom du commerce]', hello='Bonjour [Prénom],', title='Une démonstration à l\'heure qui vous convient',
  intro=['Je me permets de revenir vers vous. Vous trouverez en pièces jointes la présentation et le flyer ; le manuel montre le parcours complet, de la première vente à la remise des fonds du livreur.',
         'Je peux préparer une boutique d\'essai avec vos produits en 15 minutes, pour que vous voyiez la caisse, le stock et la livraison avec vos propres données.'],
  bullets=[], outro=[], offer_title='Essai gratuit, sans engagement', offer='Dites-moi quand vous voulez la voir : je me rends disponible.',
  cta='Demander mon essai gratuit', ask='', bye='Bien cordialement,', name='Rayane Redha Madani', alias='Rayane M. — éditeur de Boutika', img=None)
MAILS['premier-contact-ar'] = dict(lang='ar', subject='متجرك في أداة واحدة — تجربة مجانية لبوتيكا', hello='السلام عليكم [الاسم]،',
  title='متجرك، مُدار من أداة واحدة',
  intro=['تسيير متجر يعني غالباً دفتر مبيعات، ومخزوناً «في الرأس»، وديوناً يصعب تتبعها، وموصّلين تُتابَع أموالهم بالهاتف — ولا أحد يقول كم ربحتَ فعلاً اليوم.', 'يجمع «بوتيكا» كل شيء، من الصندوق إلى ربح الشهر:'],
  bullets=[('صندوق باللمس', ': مسح الباركود (بقارئ أو بكاميرا الهاتف)، بيع بالوزن، نقداً أو بطاقة أو CCP أو بالدَّين، ووصل قابل للطباعة.'),
           ('مخزون ينبّهك', ': نفاد، مخزون منخفض، تواريخ صلاحية قريبة، وجرد في دقائق.'), ('توصيل مضبوط', ': تعريفات لكل ولاية، موصّلون، دفع عند الاستلام ومتابعة تسليم الأموال.'),
           ('الديون تحت السيطرة', ': ملف الزبون والدفعات وتذكير واتساب بلمسة.'), ('أرقام واضحة', ': المبيعات والربح والمصاريف وأفضل المنتجات يوماً بعد يوم.'),
           ('نموذج لتجارتك', ': كشك أو مستحضرات تجميل أو مواد غذائية أو تجارة عامة، جاهز للاستعمال.'), ('صلاحيات حسب الصفة', ': مسيّر ومسؤول وبائع وموصّل — يرى كل واحد ما يخصّه.'),
           ('العربية والفرنسية والإنجليزية', '، بمظهر فاتح أو داكن، وقابل للتثبيت على الهاتف كتطبيق.')],
  outro=['لا شيء للشراء: يُفتح «بوتيكا» في المتصفح ويبدأ العمل به في يوم واحد.'],
  offer_title='جرّبوه مجاناً ودون أي التزام', offer='أقترح عليكم عرضاً مدته 15 دقيقة على منتجاتكم وتعريفاتكم، ثم تجربة مجانية ببياناتكم الحقيقية.',
  cta='اطلب تجربتي المجانية', ask='متى تكونون متفرغين هذا الأسبوع؟', bye='مع خالص التحية،', name='رايان رضا مداني', alias='ناشر بوتيكا — Rayane M.', img='accueil-ar.jpg')
MAILS['direction-ar'] = dict(lang='ar', subject='لا دفاتر ولا مبيعات ضائعة بعد اليوم: تجربة بوتيكا المجانية لـ[اسم المتجر]', hello='السلام عليكم [الاسم]،',
  title='نظرة شاملة على متجرك كل يوم',
  intro=['عندما يكون لديك عدة بائعين وموصّل وزبائن بالدَّين، لا يملك المسيّر النظرة الشاملة إلا في نهاية الشهر — حين يفوت وقت التصحيح.', 'يمنحك «بوتيكا» هذه النظرة كل يوم:'],
  bullets=[('الربح الحقيقي', ': المبيعات وتكلفة المنتجات والمصاريف والنتيجة، دون حساب يدوي.'), ('النفاد والمنتهي الصلاحية', 'يظهران في الصفحة الرئيسية قبل وقوع الخسارة.'),
           ('أموال الموصّلين', ': من وصّل، وكم على كل واحد، وتأكيد تسليم الأموال.'), ('ديون الزبائن', ': من عليه كم ومنذ متى، مع تذكير واتساب.'),
           ('بائعون مؤطَّرون', ': يحصّلون دون رؤية أسعار الشراء ولا الهوامش؛ وتمر الإلغاءات عبر المسؤول فقط.'), ('بياناتك عندك', ': تصدير CSV ونسخة احتياطية في أي وقت.')],
  outro=['يعمل على الحاسوب والهاتف دون شراء أي عتاد.'], offer_title='هل أعرضه عليك على متجرك؟', offer='مدة العرض 15 دقيقة، والتجربة مجانية ودون التزام.',
  cta='اطلب تجربتي المجانية', ask='ما اليوم المناسب لك؟', bye='مع خالص التحية،', name='رايان رضا مداني', alias='ناشر بوتيكا — Rayane M.', img='accueil-ar.jpg')
MAILS['relance-ar'] = dict(lang='ar', subject='Re : بوتيكا — عرض تجريبي لـ[اسم المتجر]', hello='السلام عليكم [الاسم]،', title='عرض في الوقت الذي يناسبك',
  intro=['أعود إليك بخصوص «بوتيكا». أرفقت العرض التقديمي والنشرة الإعلانية، ويوضح الدليل المسار الكامل من أول عملية بيع إلى تسليم أموال الموصّل.', 'يمكنني تجهيز متجر تجريبي بمنتجاتك في 15 دقيقة لتشاهد الصندوق والمخزون والتوصيل ببياناتك أنت.'],
  bullets=[], outro=[], offer_title='تجربة مجانية دون التزام', offer='أخبرني متى تودّ الاطلاع عليه، وأنا رهن إشارتك.', cta='اطلب تجربتي المجانية', ask='', bye='مع خالص التحية،', name='رايان رضا مداني', alias='ناشر بوتيكا — Rayane M.', img=None)
MAILS['premier-contact-en'] = dict(lang='en', subject='Your shop run from a single tool — try Boutika for free', hello='Hello [First name],', title='Your shop, run from a single tool',
  intro=['Running a shop often means a sales notebook, stock “in your head”, credit you struggle to track, drivers whose cash you follow by phone — and nobody to tell you how much you really made today.', 'Boutika brings it all together, from the checkout to the month\'s profit:'],
  bullets=[('A touch checkout', ': barcode scanning (reader or phone camera), sale by weight, cash, card, CCP or credit, printable receipt.'), ('Stock that warns you', ': out-of-stock items, low stock and expiry dates coming up, inventory in minutes.'),
           ('Delivery under control', ': fees per wilaya, drivers, cash on delivery and tracked cash handover.'), ('Credit under control', ': customer file, payments, WhatsApp reminder in one tap.'),
           ('Clear figures', ': sales, profit, expenses, best-selling products, day after day.'), ('A template for your business', ': kiosk, cosmetics, food & grocery or general store, ready to use.'),
           ('Rights per role', ': manager, supervisor, seller, driver — everyone sees what concerns them.'), ('French, Arabic and English', ', light or dark mode, installable on the phone like an app.')],
  outro=['Nothing to buy: Boutika opens in the browser and is up and running in one day.'], offer_title='Try it free, no commitment', offer='I\'d like to offer a 15-minute demo on your own products and prices, then a free trial with your real data.',
  cta='Request my free trial', ask='When are you available this week?', bye='Best regards,', name='Rayane Redha Madani', alias='Rayane M. — publisher of Boutika', img='accueil-en.jpg')
MAILS['direction-en'] = dict(lang='en', subject='No more notebooks or lost sales: try Boutika for free for [Shop name]', hello='Hello [First name],', title='The big picture of your shop, every day',
  intro=['With several sellers, a driver and customers on credit, the manager only gets the big picture at the end of the month — when it is too late to fix things.', 'Boutika gives it to you every day:'],
  bullets=[('Real profit', ': sales, cost of goods, expenses and result, with no hand calculation.'), ('Stock-outs and expired goods', 'flagged on the home page, before the loss.'), ('Drivers\' cash', ': who delivered, who owes how much, cash handover confirmed.'),
           ('Customer credit', ': who owes what, since when, with a WhatsApp reminder.'), ('Supervised sellers', ': they ring up sales without seeing your purchase prices or margins; only cancellations go through a supervisor.'), ('Your data stays yours', ': CSV export and backup at any time.')],
  outro=['It works on computer and phone, with no hardware to buy.'], offer_title='May I show it on your own shop?', offer='The demo takes 15 minutes. The trial is free, with no commitment.', cta='Request my free trial', ask='Which day suits you?', bye='Kind regards,', name='Rayane Redha Madani', alias='Rayane M. — publisher of Boutika', img='accueil-en.jpg')
MAILS['relance-en'] = dict(lang='en', subject='Re: Boutika — demo for [Shop name]', hello='Hello [First name],', title='A demo at a time that suits you',
  intro=['I\'m following up. The presentation and the flyer are attached; the manual shows the full journey, from the first sale to the driver\'s cash handover.', 'I can set up a trial shop with your products in 15 minutes, so you see the checkout, stock and delivery with your own data.'],
  bullets=[], outro=[], offer_title='Free trial, no commitment', offer='Tell me when you would like to see it: I\'ll make myself available.', cta='Request my free trial', ask='', bye='Kind regards,', name='Rayane Redha Madani', alias='Rayane M. — publisher of Boutika', img=None)

DEMO_TXT = {'fr': ('Ou essayez tout de suite :', 'démo en un clic, identifiant demo · mot de passe demo.'), 'ar': ('أو جرّبوا فوراً:', 'عرض تجريبي بنقرة واحدة، المعرّف demo · كلمة المرور demo.'), 'en': ('Or try it right now:', 'one-click demo, username demo · password demo.')}

# messages courts (WhatsApp / SMS)
SHORT = {
  'fr': 'Bonjour [Prénom], je suis Rayane. Boutika gère votre commerce depuis le téléphone : caisse avec scan, stock et péremption, livraison avec paiement à la livraison, crédits clients et bénéfice du jour. Essai gratuit, sans engagement : ' + SITE + ' — ou essayez la démo tout de suite (identifiant demo, mot de passe demo). Je peux aussi vous la montrer en 15 minutes ?',
  'ar': 'السلام عليكم [الاسم]، أنا رايان. «بوتيكا» يسيّر متجرك من الهاتف: صندوق بمسح الباركود، مخزون وصلاحية، توصيل بالدفع عند الاستلام، ديون الزبائن وربح اليوم. تجربة مجانية دون التزام: ' + SITE + ' — أو جرّبه فوراً (المعرّف demo وكلمة المرور demo). هل أعرضه عليك في 15 دقيقة؟',
  'en': 'Hello [First name], I\'m Rayane. Boutika runs your shop from your phone: checkout with scanning, stock and expiry, delivery with cash on delivery, customer credit and today\'s profit. Free trial, no commitment: ' + SITE + ' — or try the demo right now (username demo, password demo). Can I show it to you in 15 minutes?',
  'sms': 'Boutika : caisse, stock, livraison et bénéfice du jour depuis votre téléphone. Démo : ' + SITE + ' (demo / demo) — Rayane 0670779792'}


def render(m):
    rtl = m['lang'] == 'ar'; d = 'rtl' if rtl else 'ltr'; al = 'right' if rtl else 'left'; font = "'Segoe UI',Tahoma,Arial,sans-serif" if rtl else "'Segoe UI',Calibri,Arial,sans-serif"
    p = lambda s: f'<p style="margin:0 0 14px;font-size:16px;line-height:1.65;color:#1B2A1E;text-align:{al}">{e(s)}</p>'
    rows = ''
    for head, desc in m['bullets']:
        sep = ' ' if (desc.startswith(':') and m['lang'] == 'fr') else ('' if desc[0] in ':,،' else ' ')
        rows += (f'<tr><td width="34" valign="top" style="padding:7px 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="24" height="24" align="center" valign="middle" style="background:{ORANGE};border-radius:12px;color:#fff;font-size:14px;font-weight:bold;line-height:24px">&#10003;</td></tr></table></td>'
                 f'<td valign="top" style="padding:7px 0;font-size:15.5px;line-height:1.6;color:#1B2A1E;text-align:{al}"><b style="color:{DEEP}">{e(head)}</b>{sep}{e(desc)}</td></tr>')
    bl = f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 16px">{rows}</table>' if rows else ''
    img = f'<tr><td style="padding:0 32px 8px"><img src="{SITE}mail/{m["img"]}" width="536" alt="Boutika" style="display:block;width:100%;max-width:536px;height:auto;border:1px solid #DDE5D2;border-radius:10px"></td></tr>' if m['img'] else ''
    ask = p(m['ask']) if m['ask'] else ''
    tag = {'fr': 'La gestion de votre commerce, simple et belle', 'ar': 'تسيير متجرك ببساطة وجمال', 'en': 'Run your shop simply and beautifully'}[m['lang']]
    return f'''<!DOCTYPE html>
<html lang="{m['lang']}" dir="{d}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{e(m['subject'])}</title></head>
<body style="margin:0;padding:0;background:{CREAM}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{CREAM};padding:24px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" dir="{d}" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:14px;font-family:{font}">
<tr><td align="center" style="background:{GREEN};border-radius:14px 14px 0 0;padding:26px 24px 22px">
 <img src="{SITE}icons/icon-192.png" width="64" height="64" alt="Boutika" style="display:block;margin:0 auto 10px;border-radius:14px">
 <div style="font-size:30px;font-weight:bold;letter-spacing:.5px;color:#FFFFFF;line-height:1.2">Bou<span style="color:{ORANGE}">tika</span></div>
 <div style="font-size:14px;color:#DCEBCB;margin-top:6px;line-height:1.5">{tag}</div></td></tr>
<tr><td style="padding:28px 32px 6px;text-align:{al}"><h1 style="margin:0 0 16px;font-size:23px;line-height:1.35;color:{DEEP}">{e(m['title'])}</h1>
 <p style="margin:0 0 14px;font-size:16px;line-height:1.65;color:#1B2A1E;text-align:{al}">{e(m['hello'])}</p>{''.join(p(x) for x in m['intro'])}{bl}{''.join(p(x) for x in m['outro'])}</td></tr>
{img}
<tr><td style="padding:14px 32px 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{CREAM};border-radius:12px"><tr><td align="center" style="padding:22px 20px">
 <div style="font-size:19px;font-weight:bold;color:{DEEP};margin-bottom:8px">{e(m['offer_title'])}</div>
 <div style="font-size:15px;line-height:1.6;color:#4a5a4d;margin-bottom:16px">{e(m['offer'])}</div>
 <a href="{SITE}" style="display:inline-block;background:{ORANGE};color:#2A1600;text-decoration:none;font-weight:bold;font-size:16px;padding:13px 28px;border-radius:26px">{e(m['cta'])}</a>
 <div style="font-size:14px;color:#1B2A1E;margin-top:14px"><b>{e(DEMO_TXT[m['lang']][0])}</b> {e(DEMO_TXT[m['lang']][1])}</div>
 <div style="font-size:13px;color:#67776A;margin-top:8px">{SITE.replace('https://', '')}</div></td></tr></table></td></tr>
<tr><td style="padding:18px 32px 8px;text-align:{al}">{ask}<p style="margin:0 0 4px;font-size:16px;color:#1B2A1E;text-align:{al}">{e(m['bye'])}</p></td></tr>
<tr><td style="padding:4px 32px 28px;text-align:{al}"><div style="font-size:17px;font-weight:bold;color:{DEEP}">{e(m['name'])}</div><div style="font-size:14.5px;color:#4a5a4d;margin:2px 0 6px">{e(m['alias'])}</div>
 <div style="font-size:15px;color:#1B2A1E" dir="ltr">&#128222; <a href="tel:{TEL}" style="color:{GREEN};text-decoration:none">{TEL}</a> &nbsp;·&nbsp; &#9993; <a href="mailto:{MAIL}" style="color:{GREEN};text-decoration:none">{MAIL}</a></div></td></tr>
<tr><td align="center" style="background:{DEEP};border-radius:0 0 14px 14px;padding:14px 20px;font-size:12px;color:#A6C98A" dir="ltr">© 2026 JawlaDev — Boutika</td></tr>
</table></td></tr></table></body></html>'''


NAMES = {'premier-contact-fr': 'Premier contact — français', 'direction-fr': 'Version gérant / plusieurs vendeurs — français', 'relance-fr': 'Relance (7 jours plus tard) — français',
         'premier-contact-ar': 'الرسالة الأولى — العربية', 'direction-ar': 'نسخة المسيّر / عدة بائعين — العربية', 'relance-ar': 'تذكير بعد 7 أيام — العربية',
         'premier-contact-en': 'First contact — English', 'direction-en': 'Manager / several sellers version — English', 'relance-en': 'Follow-up (7 days later) — English'}
cards = ''
for k, m in MAILS.items():
    open(os.path.join(OUT, k + '.html'), 'w', encoding='utf-8').write(render(m))
    cards += (f'<div class="c" dir="{"rtl" if m["lang"] == "ar" else "ltr"}"><h2>{e(NAMES[k])}</h2><div class="s"><b>{"الموضوع" if m["lang"] == "ar" else "Objet" if m["lang"] == "fr" else "Subject"} :</b> <span id="s-{k}">{e(m["subject"])}</span></div>'
              f'<div class="b"><button onclick="cp(\'s-{k}\',this)">Copier l\'objet</button> <a href="{k}.html" target="_blank">Ouvrir l\'e-mail</a></div></div>')
short = ''.join(f'<div class="c" dir="{"rtl" if l == "ar" else "ltr"}"><h2>{t}</h2><div class="s" id="t-{l}">{e(SHORT[l])}</div><div class="b"><button onclick="cp(\'t-{l}\',this)">Copier</button></div></div>' for l, t in (('fr', 'Message court WhatsApp — français'), ('ar', 'رسالة قصيرة واتساب — العربية'), ('en', 'Short WhatsApp message — English'), ('sms', 'SMS (160 caractères environ)')))
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(f'''<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Boutika — e-mails vendeur</title>
<style>body{{font:16px/1.6 'Segoe UI',Arial,sans-serif;background:{CREAM};color:#1B2A1E;max-width:760px;margin:0 auto;padding:24px 16px}}h1{{color:{DEEP}}}.c{{background:#fff;border-radius:12px;padding:14px 18px;margin:0 0 12px;border:1px solid #DDE5D2}}.c h2{{font-size:1.05rem;margin:0 0 6px;color:{GREEN}}}.s{{margin:0 0 8px;white-space:pre-wrap}}.b a,.b button{{font:inherit;font-weight:600;border:1px solid {GREEN};background:{GREEN};color:#fff;border-radius:10px;padding:6px 14px;text-decoration:none;cursor:pointer}}.b a{{background:#fff;color:{GREEN}}}</style></head><body>
<h1>Boutika — e-mails vendeur prêts à envoyer</h1>
<ol><li>Cliquez <b>Ouvrir l'e-mail</b>, puis <b>Ctrl+A</b> et <b>Ctrl+C</b> dans l'onglet qui s'ouvre.</li><li>Dans Gmail / Outlook : nouveau message, <b>Ctrl+V</b> dans le corps du message.</li><li>Remplacez les mots entre crochets ([Prénom], [Nom du commerce]), collez l'objet avec « Copier l'objet », joignez le manuel PDF, la présentation et le flyer.</li></ol>
{cards}<h1>Messages courts</h1>{short}
<script>function cp(id,b){{var t=document.getElementById(id).textContent;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){{b.textContent='Copié ✓'}}).catch(function(){{window.prompt('Copiez :',t)}})}}</script></body></html>''')
md = ['# E-mails et messages de présentation — Boutika, gestion universelle de commerce', '', 'Signature : **Rayane Redha Madani — Rayane M. — %s — %s**' % (TEL, MAIL),
      'Pièces jointes conseillées : la présentation (`Boutika-presentation-fr.pptx`, `-ar.pptx` ou `-en.pptx`), le manuel PDF (fr / ar / en) et le flyer (`Boutika-flyer.pdf`).', 'Lien d\'essai gratuit : ' + SITE, '',
      'Les e-mails prêts à envoyer (mise en page, images, boutons) sont dans `kit/emails/index.html`. Voici le texte brut et les messages courts.', '']
for k, m in MAILS.items():
    md += ['---', '', '## ' + NAMES[k], '', '**Objet :** ' + m['subject'], '', m['hello'], ''] + [x + '\n' for x in m['intro']] + [('- **%s**%s%s' % (h, ' ' if (d.startswith(':') and m['lang'] == 'fr') else ('' if d[0] in ':,،' else ' '), d)) for h, d in m['bullets']] + [''] + [x + '\n' for x in m['outro']] + ['**%s**' % m['offer_title'], '', m['offer'], '', '→ ' + SITE, '', m['ask'], '', m['bye'], '', '%s — %s' % (m['name'], m['alias']), '%s · %s' % (TEL, MAIL), '']
md += ['---', '', '## Messages courts', '', '**WhatsApp (français)**', '', SHORT['fr'], '', '**WhatsApp (عربي)**', '', SHORT['ar'], '', '**WhatsApp (English)**', '', SHORT['en'], '', '**SMS**', '', SHORT['sms'], '']
open(os.path.join(HERE, 'mail-prospect.md'), 'w', encoding='utf-8').write('\n'.join(md))
print(len(MAILS), 'e-mails ->', OUT, '(+ messages courts, mail-prospect.md)')
