"""Kit commercial : présentation PowerPoint de Boutika en français, arabe (de droite à gauche) et anglais.
Captures : kit/captures/<langue>/ (produites par dev/kit-shots.js).
Usage : python3 -I kit/gen-presentation.py [fr|ar|en ...]   ->   kit/Boutika-presentation-fr.pptx, -ar.pptx, -en.pptx"""
import os, sys
from PIL import Image
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
GREEN, DEEP, ORANGE, CREAM, INK, MUTED, WHITE = (RGBColor.from_string(x) for x in ('3F7D1E', '24470F', 'F28C28', 'F5F7F0', '1B2A1E', '67776A', 'FFFFFF'))
PALE = RGBColor.from_string('DCEBCB'); SOFT = RGBColor.from_string('A6C98A'); LINE = RGBColor.from_string('DDE5D2')
W, H = 13.333, 7.5
SITE = 'boutika.jawladev.com'


def build(lang):
    ar = lang == 'ar'; HEAD = 'Cambria' if not ar else 'Arial'; BODY = 'Calibri' if not ar else 'Arial'
    prs = Presentation(); prs.slide_width = Inches(W); prs.slide_height = Inches(H); BLANK = prs.slide_layouts[6]
    L = lambda fr, a, en: {'fr': fr, 'ar': a, 'en': en}[lang]
    mx = lambda x, w: (W - x - w) if ar else x           # miroir horizontal pour l'arabe

    def bg(slide, color):
        f = slide.background.fill; f.solid(); f.fore_color.rgb = color

    def text(slide, x, y, w, h, s, size=16, bold=False, color=INK, font=None, align=None, anchor=MSO_ANCHOR.TOP, italic=False, fixed=False):
        tb = slide.shapes.add_textbox(Inches(x if fixed else mx(x, w)), Inches(y), Inches(w), Inches(h)); tf = tb.text_frame; tf.word_wrap = True; tf.vertical_anchor = anchor
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        for i, line in enumerate(s if isinstance(s, list) else [s]):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            if ar: p._p.get_or_add_pPr().set('rtl', '1')
            p.alignment = align if align is not None else (PP_ALIGN.RIGHT if ar else PP_ALIGN.LEFT)
            r = p.add_run(); r.text = line; r.font.size = Pt(size + (1 if ar else 0)); r.font.bold = bold; r.font.italic = italic and not ar; r.font.color.rgb = color; r.font.name = font or BODY
            if i: p.space_before = Pt(size * 0.45)
        return tb

    def card(slide, x, y, w, h, fill=WHITE):
        s = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(mx(x, w)), Inches(y), Inches(w), Inches(h)); s.adjustments[0] = 0.08
        s.fill.solid(); s.fill.fore_color.rgb = fill; s.line.color.rgb = LINE; s.line.width = Pt(0.75); s.shadow.inherit = False; return s

    def badge(slide, x, y, label, d=0.62, fill=ORANGE, color=WHITE, size=20):
        o = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(mx(x, d)), Inches(y), Inches(d), Inches(d)); o.fill.solid(); o.fill.fore_color.rgb = fill; o.line.fill.background(); o.shadow.inherit = False
        tf = o.text_frame; tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0; tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER; r = p.add_run(); r.text = label; r.font.size = Pt(size); r.font.bold = True; r.font.color.rgb = color; r.font.name = BODY

    def pic(slide, name, x, y, w=None, h=None, frame=True, lng=None):
        path = os.path.join(HERE, 'captures', lng or lang, name + '.png'); iw, ih = Image.open(path).size
        if w: h = w * ih / iw
        else: w = h * iw / ih
        p = slide.shapes.add_picture(path, Inches(mx(x, w)), Inches(y), width=Inches(w), height=Inches(h))
        if frame: p.line.color.rgb = RGBColor.from_string('C9D4BD'); p.line.width = Pt(0.75)

    def title(slide, s, dark=False):
        text(slide, 0.7, 0.45, 11.9, 0.9, s, size=34, bold=True, color=WHITE if dark else DEEP, font=HEAD, anchor=MSO_ANCHOR.MIDDLE)

    def footer(slide, n, dark=False):
        c = SOFT if dark else MUTED
        text(slide, 0.7, 7.05, 9, 0.3, 'Boutika · © 2026 JawlaDev — ' + L('Tous droits réservés', 'جميع الحقوق محفوظة', 'All rights reserved') + ' · jawladev.com', size=11, color=c, fixed=True, align=PP_ALIGN.LEFT); text(slide, W - 1.7, 7.05, 1.0, 0.3, str(n), size=11, color=c, align=PP_ALIGN.RIGHT, fixed=True)

    def notes(slide, s): slide.notes_slide.notes_text_frame.text = s

    def bullets(slide, x, y, w, items, size=17, gap=0.62):
        yy = y - gap * (1.0 if items[0][1] else 0.7)
        for head, desc in items:
            yy += gap * (1.0 if desc else 0.7)
            badge(slide, x, yy, '✓', d=0.42, size=14)
            text(slide, x + 0.62, yy - 0.02, w - 0.62, 0.6, head, size=size, bold=True, color=DEEP)
            if desc: text(slide, x + 0.62, yy + 0.3, w - 0.62, 0.5, desc, size=size - 3, color=MUTED)

    n = 0
    # 1 — couverture
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, DEEP)
    iw = 2.4; s.shapes.add_picture(os.path.join(ROOT, 'web', 'icons', 'icon-512.png'), Inches(mx(0.9, iw)), Inches(1.5), height=Inches(iw))
    text(s, 4.0, 1.5, 8.6, 1.3, 'Boutika', size=66, bold=True, color=ORANGE, font=HEAD, anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.RIGHT if ar else PP_ALIGN.LEFT)
    text(s, 4.0, 2.9, 8.4, 1.2, L('La gestion de votre commerce, simple et belle', 'تسيير متجرك ببساطة وجمال', 'Run your shop simply and beautifully'), size=30, color=WHITE, font=HEAD)
    text(s, 4.0, 4.4, 8.4, 1.0, L('Caisse · stock · livraison · crédit clients · chiffres', 'صندوق · مخزون · توصيل · ديون الزبائن · أرقام', 'Checkout · stock · delivery · customer credit · figures'), size=20, color=PALE)
    text(s, 0.9, 6.5, 11, 0.4, L('Kiosque · Cosmétique · Alimentation — en français, arabe et anglais', 'كشك · مستحضرات تجميل · مواد غذائية — بالعربية والفرنسية والإنجليزية', 'Kiosk · Cosmetics · Food & grocery — in French, Arabic and English'), size=14, color=SOFT)
    notes(s, L('Présentation de Boutika aux commerçants (environ 12 minutes), démonstration en direct à la fin.', 'عرض بوتيكا على التجار (حوالي 12 دقيقة) مع عرض مباشر في النهاية.', 'Boutika presentation to shop owners (about 12 minutes), live demo at the end.'))

    # 2 — constat
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, CREAM); title(s, L('Aujourd\'hui, la boutique se gère « à la main »', 'اليوم، يُسيَّر المتجر «يدوياً»', 'Today, shops are run “by hand”'))
    items = [(L('Un cahier pour les ventes', 'دفتر للمبيعات', 'A notebook for sales'), L('Calculs à la main, erreurs de caisse, aucune vue du bénéfice', 'حسابات يدوية وأخطاء في الصندوق ولا رؤية للربح', 'Hand calculations, till errors, no view of profit')),
             (L('Un stock « dans la tête »', 'مخزون «في الرأس»', 'Stock “in your head”'), L('Ruptures découvertes trop tard, produits périmés jetés', 'نفاد يُكتشف متأخراً ومنتجات منتهية تُرمى', 'Stock-outs found too late, expired products thrown away')),
             (L('Des livraisons par téléphone', 'توصيلات بالهاتف', 'Deliveries by phone'), L('Argent des livreurs difficile à suivre, adresses perdues', 'يصعب تتبع أموال الموصّلين وتضيع العناوين', 'Drivers\' cash hard to track, addresses lost')),
             (L('Des crédits oubliés', 'ديون منسية', 'Forgotten credit'), L('Qui doit quoi, depuis quand ? Aucun rappel', 'من عليه كم ومنذ متى؟ بلا تذكير', 'Who owes what, since when? No reminders'))]
    for i, (h1, d) in enumerate(items):
        x = 0.7 + (i % 2) * 6.1; y = 1.75 + (i // 2) * 2.35
        card(s, x, y, 5.8, 2.0); badge(s, x + 0.35, y + 0.4, str(i + 1)); text(s, x + 1.2, y + 0.35, 4.3, 0.5, h1, size=20, bold=True, color=DEEP); text(s, x + 1.2, y + 0.95, 4.3, 0.9, d, size=16, color=MUTED)
    text(s, 0.7, 6.55, 11.9, 0.4, L('Résultat : du temps perdu, des pertes d\'argent et de marchandises.', 'النتيجة: وقت ضائع وخسائر في المال والبضاعة.', 'Result: lost time, lost money and lost goods.'), size=17, italic=True, color=GREEN)
    footer(s, n)

    # 3 — solution
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, WHITE); title(s, L('Boutika : un seul espace pour toute la boutique', 'بوتيكا: فضاء واحد لكل المتجر', 'Boutika: one space for the whole shop'))
    roles = [(L('Gérant', 'المسيّر', 'Manager'), L('Voit tout : chiffres, stock, équipe, réglages', 'يرى كل شيء: الأرقام والمخزون والفريق والإعدادات', 'Sees everything: figures, stock, team, settings'), 'G'),
             (L('Responsable', 'المسؤول', 'Supervisor'), L('Stock, achats, dépenses et rapports', 'المخزون والمشتريات والمصاريف والتقارير', 'Stock, purchases, expenses and reports'), 'R'),
             (L('Vendeur', 'البائع', 'Seller'), L('Caisse, clients, ses ventes — sans voir les marges', 'الصندوق والزبائن ومبيعاته — دون رؤية الهوامش', 'Checkout, customers, own sales — without seeing margins'), 'V'),
             (L('Livreur', 'الموصّل', 'Driver'), L('Ses courses : appeler, itinéraire, encaisser, signaler un échec', 'توصيلاته: اتصال ومسار وتحصيل والتبليغ عن فشل', 'His runs: call, directions, collect, report a failure'), 'L')]
    for i, (h1, d, b) in enumerate(roles):
        x = 0.7 + i * 3.05
        card(s, x, 1.8, 2.85, 3.5); badge(s, x + 1.12, 2.1, b if not ar else ['م', 'ر', 'ب', 'و'][i], d=0.62, fill=DEEP, color=ORANGE)
        text(s, x + 0.2, 3.0, 2.45, 0.5, h1, size=20, bold=True, color=DEEP, align=PP_ALIGN.CENTER); text(s, x + 0.25, 3.6, 2.35, 1.6, d, size=15, color=MUTED, align=PP_ALIGN.CENTER)
    text(s, 0.7, 5.75, 11.9, 0.9, L('Chacun se connecte avec son compte et ne voit que ce qui le concerne. Installable sur téléphone, tablette et ordinateur — aucun matériel à acheter.', 'يدخل كل شخص بحسابه ولا يرى إلا ما يخصّه. قابل للتثبيت على الهاتف واللوحة والحاسوب — دون شراء أي عتاد.', 'Everyone signs in with their own account and only sees what concerns them. Installable on phone, tablet and computer — no hardware to buy.'), size=17, color=INK)
    footer(s, n)

    # 4 — caisse
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, CREAM); title(s, L('Une caisse rapide, tactile, qui scanne', 'صندوق سريع باللمس يمسح الباركود', 'A fast touch checkout that scans'))
    pic(s, '20-caisse', 0.7, 1.7, w=7.4)
    bullets(s, 8.5, 1.85, 4.4, [(L('Touchez ou scannez', 'المس أو امسح', 'Tap or scan'), L('lecteur USB ou caméra du téléphone', 'قارئ USB أو كاميرا الهاتف', 'USB reader or phone camera')), (L('Espèces, carte, CCP ou crédit', 'نقداً أو بطاقة أو CCP أو دَين', 'Cash, card, CCP or credit'), L('rendu de monnaie automatique', 'حساب الباقي تلقائياً', 'automatic change')), (L('Vente au poids', 'البيع بالوزن', 'Sold by weight'), L('kg, g, litres : 2,5 kg en un geste', 'كغ، غ، لتر: 2٫5 كغ بلمسة', 'kg, g, litres: 2.5 kg in one tap')), (L('Ticket imprimable', 'وصل قابل للطباعة', 'Printable receipt'), L('80 mm, avec TVA si besoin', '80 مم، مع الرسم عند الحاجة', '80 mm, with VAT if needed'))], gap=0.95)
    footer(s, n)

    # 5 — livraison
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, WHITE); title(s, L('La livraison, du panier à l\'argent reçu', 'التوصيل، من السلة إلى استلام المال', 'Delivery, from basket to cash received'))
    pic(s, '40-livraisons', 0.7, 1.6, w=6.0); pic(s, 'm-40-courses', 8.9, 1.5, h=5.1)
    text(s, 0.7, 5.5, 7.2, 1.6, [L('Tarifs par wilaya, livraison gratuite dès un montant', 'تعريفات لكل ولاية وتوصيل مجاني ابتداءً من مبلغ', 'Fees per wilaya, free delivery above an amount'), L('Paiement à la livraison ou déjà payé (CCP, carte)', 'الدفع عند الاستلام أو مدفوع مسبقاً (CCP، بطاقة)', 'Cash on delivery or already paid (CCP, card)'), L('Remise des fonds : savoir quel livreur doit combien', 'تسليم الأموال: معرفة ما على كل موصّل', 'Cash handover: know how much each driver owes')], size=16, color=INK)
    footer(s, n)

    # 6 — stock
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, CREAM); title(s, L('Un stock sous contrôle, sans perte', 'مخزون تحت السيطرة دون خسارة', 'Stock under control, no waste'))
    pic(s, '50-stock-alertes', 0.7, 1.7, w=7.4)
    bullets(s, 8.5, 1.85, 4.4, [(L('Alertes automatiques', 'تنبيهات تلقائية', 'Automatic alerts'), L('ruptures, stock bas, péremption proche', 'نفاد ومخزون منخفض وصلاحية قريبة', 'out of stock, low stock, expiring soon')), (L('Inventaire en quelques minutes', 'جرد في دقائق', 'Inventory in minutes'), L('seuls les écarts sont enregistrés', 'تُسجَّل الفروقات فقط', 'only differences are recorded')), (L('Achats et fournisseurs', 'مشتريات وموردون', 'Purchases and suppliers'), L('prix d\'achat moyen, dettes suivies', 'متوسط سعر الشراء وتتبع الديون', 'average cost, debts tracked')), (L('Journal des mouvements', 'سجل الحركات', 'Movement log'), L('qui a fait quoi, quand', 'من فعل ماذا ومتى', 'who did what, when'))], gap=0.95)
    footer(s, n)

    # 7 — crédit & achats
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, WHITE); title(s, L('Clients à crédit et fournisseurs maîtrisés', 'ديون الزبائن والموردون تحت السيطرة', 'Customer credit and suppliers under control'))
    pic(s, '61-client-fiche', 0.7, 1.6, w=5.9); pic(s, '56-achat-form', 6.9, 1.6, w=5.9)
    text(s, 0.7, 5.5, 5.9, 1.4, [L('Fiche client : achats, solde dû, versements', 'ملف الزبون: المشتريات والرصيد والدفعات', 'Customer file: purchases, balance due, payments'), L('Rappel au client en un geste', 'تذكير الزبون بلمسة', 'Customer reminder in one tap')], size=16, color=INK)
    text(s, 6.9, 5.5, 5.9, 1.4, [L('Achat : stock et prix d\'achat mis à jour', 'الشراء: يُحدَّث المخزون وسعر الشراء', 'Purchase: stock and cost updated'), L('Dettes fournisseurs visibles et réglables', 'ديون الموردين ظاهرة وقابلة للتسديد', 'Supplier debts visible and payable')], size=16, color=INK)
    footer(s, n)

    # 8 — chiffres
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, CREAM); title(s, L('Les chiffres clairs, jour après jour', 'أرقام واضحة يوماً بعد يوم', 'Clear figures, day after day'))
    pic(s, '10-accueil', 0.7, 1.6, w=6.4); pic(s, '71-rapports', 7.3, 1.6, w=5.4)
    text(s, 0.7, 5.4, 6.4, 1.6, [L('Ventes et bénéfice du jour et du mois', 'مبيعات وربح اليوم والشهر', 'Sales and profit for the day and the month'), L('Meilleurs produits, résultat après dépenses', 'أفضل المنتجات والنتيجة بعد المصاريف', 'Best products, result after expenses')], size=16, color=INK)
    text(s, 7.3, 5.4, 5.4, 1.6, [L('Rapports par jour, catégorie, vendeur, mode de paiement', 'تقارير حسب اليوم والفئة والبائع وطريقة الدفع', 'Reports by day, category, seller, payment method'), L('Export CSV pour Excel', 'تصدير CSV لإكسل', 'CSV export for Excel')], size=16, color=INK)
    footer(s, n)

    # 9 — universel
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, WHITE); title(s, L('Universel : un modèle pour chaque commerce', 'شامل: نموذج لكل تجارة', 'Universal: a template for every business'))
    types = [('🏪', L('Kiosque', 'كشك', 'Kiosk'), L('Boissons, snacks, recharges, presse', 'مشروبات ووجبات خفيفة وتعبئة وصحف', 'Drinks, snacks, top-ups, press')), ('💄', L('Cosmétique', 'مستحضرات التجميل', 'Cosmetics'), L('Teintes, variantes, péremption', 'درجات الألوان وأنواع وصلاحية', 'Shades, variants, expiry')),
             ('🛒', L('Alimentation', 'مواد غذائية', 'Food & grocery'), L('Vente au poids, dates limites', 'بيع بالوزن وتواريخ الصلاحية', 'Sold by weight, expiry dates')), ('🛍️', L('Commerce général', 'تجارة عامة', 'General store'), L('Tout autre commerce de détail', 'أي تجارة تجزئة أخرى', 'Any other retail business'))]
    for i, (e, h1, d) in enumerate(types):
        x = 0.7 + i * 3.05; card(s, x, 1.7, 2.85, 2.6); text(s, x + 0.2, 1.9, 2.45, 0.8, e, size=36, align=PP_ALIGN.CENTER, fixed=True); text(s, x + 0.2, 2.8, 2.45, 0.5, h1, size=19, bold=True, color=DEEP, align=PP_ALIGN.CENTER); text(s, x + 0.25, 3.35, 2.35, 0.9, d, size=14, color=MUTED, align=PP_ALIGN.CENTER)
    pic(s, '11-bienvenue', 0.7, 4.5, h=2.35)
    text(s, 6.2, 4.7, 6.5, 2.0, [L('Au premier lancement, un choix suffit : catégories, options et produits d\'exemple sont préparés.', 'عند أول تشغيل يكفي اختيار واحد: تُجهَّز الفئات والخيارات ومنتجات تجريبية.', 'At first launch, one choice is enough: categories, options and sample products are prepared.'), L('Tout reste modifiable ensuite.', 'ويبقى كل شيء قابلاً للتعديل لاحقاً.', 'Everything remains editable afterwards.')], size=17, color=INK)
    footer(s, n)

    # 10 — mobile
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, CREAM); title(s, L('Sur téléphone, comme une vraie application', 'على الهاتف، كتطبيق حقيقي', 'On the phone, like a real app'))
    pic(s, 'm-20-caisse', 0.9, 1.6, h=5.2); pic(s, 'm-21-panier', 3.9, 1.6, h=5.2)
    bullets(s, 7.4, 1.9, 5.4, [(L('Installable en un geste', 'قابل للتثبيت بلمسة', 'Installable in one tap'), None), (L('Caisse et scan par la caméra', 'صندوق ومسح بالكاميرا', 'Checkout and camera scanning'), None), (L('Menu du bas pensé pour le pouce', 'قائمة سفلية مصمَّمة للإبهام', 'Thumb-friendly bottom menu'), None), (L('Mode sombre, arabe de droite à gauche', 'مظهر داكن وعربية من اليمين إلى اليسار', 'Dark mode, right-to-left Arabic'), None)], gap=0.95)
    footer(s, n)

    # 11 — langues
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, DEEP); title(s, L('Français, arabe, anglais — sur tous les écrans', 'العربية والفرنسية والإنجليزية — على كل الشاشات', 'French, Arabic, English — on every screen'), dark=True)
    pic(s, '10-accueil', 0.7, 1.6, w=5.5, lng='ar'); pic(s, '75-sombre', 6.9, 1.6, w=5.5)
    text(s, 0.7, 5.35, 5.8, 1.4, L('Arabe de droite à gauche, chiffres et dates adaptés', 'عربية من اليمين إلى اليسار مع أرقام وتواريخ مناسبة', 'Right-to-left Arabic, matching numbers and dates'), size=16, color=WHITE)
    text(s, 6.9, 5.35, 5.8, 1.4, L('Mode clair ou sombre, au choix de chacun', 'مظهر فاتح أو داكن، حسب اختيار كل شخص', 'Light or dark mode, each person\'s choice'), size=16, color=WHITE)
    footer(s, n, dark=True)

    # 12 — éditeur
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, CREAM); title(s, L('Pour l\'éditeur : vendre à plusieurs boutiques', 'للناشر: البيع لعدة متاجر', 'For the publisher: sell to many shops'))
    pic(s, '90-boutiques', 0.7, 1.6, w=6.4)
    bullets(s, 7.5, 1.85, 5.3, [(L('Une boutique = un espace séparé', 'متجر = فضاء منفصل', 'One shop = one separate space'), L('code entreprise, gérant, message de bienvenue', 'رمز المؤسسة والمسيّر ورسالة ترحيب', 'company code, manager, welcome message')), (L('Licence et statut', 'الرخصة والحالة', 'Licence and status'), L('essai, actif, suspendu — effet immédiat', 'تجربة، مفعّل، موقوف — أثر فوري', 'trial, active, suspended — immediate effect')), (L('Essais gratuits', 'تجارب مجانية', 'Free trials'), L('demandes reçues et converties en un clic', 'طلبات تصلك وتُحوَّل بنقرة', 'requests received and converted in one click')), (L('Support à distance', 'دعم عن بعد', 'Remote support'), L('entrer dans une boutique, journalisé', 'الدخول إلى متجر مع تسجيل ذلك', 'enter a shop, logged'))], gap=0.95)
    footer(s, n)

    # 13 — confiance
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, WHITE); title(s, L('Vos données sont protégées', 'بياناتكم محمية', 'Your data is protected'))
    cards = [(L('Un espace par boutique', 'فضاء لكل متجر', 'One space per shop'), L('Aucune donnée mélangée entre boutiques', 'لا اختلاط للبيانات بين المتاجر', 'No data mixed between shops')), (L('Droits par profil', 'صلاحيات حسب الصفة', 'Rights per role'), L('Chacun ne voit que son périmètre', 'يرى كل شخص نطاقه فقط', 'Everyone only sees their own scope')),
             (L('Mots de passe protégés', 'كلمات مرور محمية', 'Protected passwords'), L('Empreinte salée, blocage après essais répétés', 'بصمة مملّحة وحظر بعد المحاولات المتكررة', 'Salted hash, lock after repeated attempts')), (L('Accès support journalisé', 'دخول الدعم مسجَّل', 'Logged support access'), L('Jamais avec les droits d\'éditeur', 'ولا بصلاحيات الناشر أبداً', 'Never with publisher rights')),
             (L('Application en ligne', 'تطبيق على الإنترنت', 'Online application'), L('Sur boutika.jawladev.com, rien à installer', 'على boutika.jawladev.com دون تثبيت', 'On boutika.jawladev.com, nothing to install')), (L('Données exportables', 'بيانات قابلة للتصدير', 'Exportable data'), L('CSV, sauvegarde de la base à tout moment', 'CSV ونسخة احتياطية في أي وقت', 'CSV, database backup at any time'))]
    for i, (h1, d) in enumerate(cards):
        x = 0.7 + (i % 3) * 4.05; y = 1.75 + (i // 3) * 2.45
        card(s, x, y, 3.85, 2.2); text(s, x + 0.3, y + 0.3, 3.3, 0.5, h1, size=18, bold=True, color=DEEP); text(s, x + 0.3, y + 0.95, 3.3, 1.2, d, size=14, color=MUTED)
    footer(s, n)

    # 14 — démarrer
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, CREAM); title(s, L('Démarrer en trois étapes', 'ابدؤوا في ثلاث خطوات', 'Start in three steps'))
    steps = [(L('Essayez la démo', 'جرّبوا العرض التجريبي', 'Try the demo'), L('Un clic sur boutika.jawladev.com : identifiant demo, mot de passe demo', 'نقرة واحدة على boutika.jawladev.com: المعرّف demo وكلمة المرور demo', 'One click on boutika.jawladev.com: username demo, password demo')), (L('Nous préparons votre boutique', 'نجهّز متجركم', 'We prepare your shop'), L('Comptes, catégories, produits : nous vous guidons', 'الحسابات والفئات والمنتجات: نرافقكم', 'Accounts, categories, products: we guide you')), (L('Vous vendez, nous suivons', 'أنتم تبيعون ونحن نتابع', 'You sell, we follow up'), L('Aide dans l\'application et support', 'مساعدة داخل التطبيق ودعم', 'In-app help and support'))]
    for i, (h1, d) in enumerate(steps):
        x = 0.7 + i * 4.1
        card(s, x, 1.8, 3.85, 2.8); badge(s, x + 0.3, 2.1, str(i + 1), d=0.7, size=24); text(s, x + 0.3, 3.0, 3.3, 0.8, h1, size=20, bold=True, color=DEEP); text(s, x + 0.3, 3.8, 3.3, 0.8, d, size=14, color=MUTED)
    text(s, 0.7, 5.05, 11.9, 0.5, L('Formules : mensuelle · annuelle · paiement unique — tarifs communiqués sur demande', 'الصيغ: شهرية · سنوية · دفعة واحدة — التعريفات عند الطلب', 'Plans: monthly · yearly · one-time payment — prices on request'), size=18, bold=True, color=GREEN)
    text(s, 0.7, 5.75, 11.9, 0.8, L('Essai gratuit sans engagement : toutes les fonctions, avec vos vraies données.', 'تجربة مجانية دون التزام: كل الوظائف، ببياناتكم الحقيقية.', 'Free trial with no commitment: every feature, with your real data.'), size=17, color=INK)
    footer(s, n)

    # 15 — contact
    s = prs.slides.add_slide(BLANK); n += 1; bg(s, DEEP)
    text(s, 0.9, 1.7, 11.5, 1.2, L('Essayez Boutika dans votre commerce', 'جرّبوا بوتيكا في متجركم', 'Try Boutika in your shop'), size=44, bold=True, color=ORANGE, font=HEAD)
    text(s, 0.9, 3.1, 11.5, 0.6, L('Essai immédiat : ' + SITE + ' (demo / demo)', 'تجربة فورية: ' + SITE + ' (demo / demo)', 'Instant trial: ' + SITE + ' (demo / demo)'), size=22, color=WHITE)
    text(s, 0.9, 4.0, 11.5, 0.6, L('JawlaDev — éditeur de Boutika', 'JawlaDev — ناشر بوتيكا', 'JawlaDev — publisher of Boutika'), size=20, color=PALE)
    text(s, 0.9, 4.7, 11.5, 0.6, 'boutika@jawladev.com  ·  jawladev.com/#contact/boutika', size=22, color=WHITE, align=PP_ALIGN.RIGHT if ar else PP_ALIGN.LEFT)
    text(s, 0.9, 5.7, 11.5, 0.6, L('Boutika — votre commerce, simple et beau', 'بوتيكا — متجرك ببساطة وجمال', 'Boutika — your shop, simple and beautiful'), size=22, color=ORANGE)
    footer(s, n, dark=True)
    notes(s, L('Proposer une démonstration en direct, puis ouvrir la demande d\'essai avec le commerçant.', 'اقتراح عرض مباشر ثم فتح طلب التجربة مع التاجر.', 'Offer a live demo, then open the trial request with the shop owner.'))
    out = os.path.join(HERE, 'Boutika-presentation-' + lang + '.pptx'); prs.core_properties.author = 'JawlaDev'; prs.core_properties.last_modified_by = 'JawlaDev'; prs.core_properties.title = 'Boutika'; prs.core_properties.comments = 'https://boutika.jawladev.com/'; prs.save(out); print(out, n, 'diapositives')


for l in (sys.argv[1:] or ['fr', 'ar', 'en']): build(l)
