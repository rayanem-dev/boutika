/**
 * Nouveautés par version. Marqueurs en début de point : « # » = réservé aux gérants et responsables, « § » = réservé à l'éditeur.
 * Public (page d'accueil, vendeurs, livreurs) : points sans marqueur ; gérant : sans « § » ; éditeur : tout (marqueurs retirés).
 */
var CHANGELOG = [
  { v: '1.2.18', date: '2026-12-24', titre: 'Préparation de la version Android', points: [
    'Dossier android/ (enveloppe TWA, paquet de test), liaison site ↔ application prête à remplir.'
  ], pub: { fr: ['Préparation de l\'application Android de Boutika.'], en: ['Preparing the Android app for Boutika.'], ar: ['تحضير تطبيق بوتيكا لنظام أندرويد.'] } },
  { v: '1.2.17', date: '2026-12-24', titre: 'Téléphone : plus de défilement de côté', points: [
    'À 390 px, les pages Clients, Prospects, Ventes, Rapports et Connexions ne dépassent plus la largeur de l\'écran.'
  ], pub: { fr: ['Sur téléphone, les pages ne se décalent plus sur le côté.'], en: ['On phones, pages no longer scroll sideways.'], ar: ['على الهاتف، لم تعد الصفحات تنزاح جانبًا.'] } },
  { v: '1.2.16', date: '2026-12-23', titre: 'Caisse : panier mieux placé', points: [
    'Sur ordinateur, le panier de la caisse s\'arrête au-dessus du bouton de l\'assistant Naïm : plus aucun bouton ne se superpose.'
  ], pub: { fr: ['Sur ordinateur, le panier de la caisse ne passe plus sous le bouton de l\'assistant.'], en: ['On computers, the checkout cart no longer goes under the assistant button.'], ar: ['على الحاسوب، لم تعد سلة الصندوق تمر تحت زر المساعد.'] } },
  { v: '1.2.15', date: '2026-12-23', titre: 'Assistant Naïm', points: [
    'Un bouton rond en bas à gauche ouvre Naïm, l\'assistant qui répond à vos questions sur l\'utilisation de Boutika en s\'appuyant sur l\'aide.'
  ], pub: { fr: ['Un nouvel assistant, Naïm, répond à vos questions sur l\'utilisation de Boutika grâce à un bouton en bas à gauche.'], en: ['A new assistant, Naïm, answers your questions about using Boutika from a button at the bottom left.'], ar: ['مساعد جديد اسمه نعيم يجيب عن أسئلتك حول استخدام بوتيكا عبر زر في أسفل اليسار.'] } },
  { v: '1.2.14', date: '2026-12-22', titre: 'Aide reliée à l\'assistant Naïm', points: [
    'Chaque guide de l\'aide a maintenant un lien direct (aide?s=…) qui l\'ouvre tout de suite.',
    '§ Fichier naim-kb.json généré depuis l\'aide intégrée pour l\'assistant Naïm (même version que version.json, sans chapitre éditeur).'
  ], pub: { fr: ['Chaque guide de l\'aide peut maintenant être ouvert directement par un lien.'], en: ['Each help guide can now be opened directly from a link.'], ar: ['يمكن الآن فتح كل دليل في المساعدة مباشرة عبر رابط.'] } },
  { v: '1.2.13', date: '2026-12-22', titre: 'Bouton « Installer » mis à jour', points: [
    'Le bouton « Installer » est mis à jour (même rendu, placement plus fiable sur tous les écrans).'
  ], pub: { fr: ['Le bouton « Installer » est mis à jour, avec un placement plus fiable sur tous les écrans.'], en: ['The “Install” button is updated, with more reliable placement on every screen.'], ar: ['تم تحديث زر «تثبيت» مع موضع أكثر ثباتًا على جميع الشاشات.'] } },
  { v: '1.2.12', date: '2026-12-22', titre: 'Inscriptions via la vitrine', points: [
    '§ La demande d\'essai publique du serveur est retirée (plus aucune page ne l\'utilise) : les inscriptions passent par la vitrine JawlaDev ; les fiches déjà reçues sont conservées.'
  ], pub: { fr: ['Les inscriptions pour essayer Boutika passent désormais uniquement par la page JawlaDev.'], en: ['Sign-ups to try Boutika now go only through the JawlaDev page.'], ar: ['التسجيل لتجربة بوتيكا يتم الآن عبر صفحة JawlaDev فقط.'] } },
  { v: '1.2.11', date: '2026-12-22', titre: 'Page de connexion simplifiée', points: [
    'La page d\'accueil ne garde que la connexion ; pour essayer Boutika gratuitement, un lien mène à la page d\'inscription de JawlaDev.'
  ], pub: { fr: ['La page de connexion est simplifiée : pour essayer Boutika gratuitement, un lien mène à la page d\'inscription.'], en: ['The sign-in page is simplified: a link leads to the sign-up page to try Boutika for free.'], ar: ['تم تبسيط صفحة الدخول: رابط يقود إلى صفحة التسجيل لتجربة بوتيكا مجانًا.'] } },
  { v: '1.2.10', date: '2026-12-20', titre: 'Décor de fête plus présent', points: [
    'Le décor de fête reste visible une fois connecté : guirlande, une ligne de vœux et une neige ou des étoiles très légères, sans gêner la caisse ni la gestion.'
  ], pub: { fr: ['Le décor de fête reste visible une fois connecté, avec une ligne de vœux, sans gêner la caisse.'], en: ['The festive decoration stays visible once signed in, with a line of greetings, without getting in the way of the till.'], ar: ['يبقى ديكور المناسبات ظاهرًا بعد تسجيل الدخول مع سطر تهانٍ، دون إزعاج الصندوق.'] } },
  { v: '1.2.9', date: '2026-12-20', titre: 'Décor de fête', points: [
    'Un décor discret apparaît lors des fêtes (fin d\'année, Ramadan, Aïd, fêtes nationales) : guirlande, vœux et, sur la page d\'accueil, neige légère ou étoiles. Une fois connecté, il reste très sobre pour ne pas gêner la caisse.'
  ], pub: { fr: ['Un décor discret apparaît lors des fêtes, avec des vœux ; il reste très sobre une fois connecté.'], en: ['A discreet festive decoration appears during holidays, with greetings; it stays very subtle once you are signed in.'], ar: ['يظهر ديكور هادئ في المناسبات مع تهانٍ، ويبقى بسيطًا جدًا بعد تسجيل الدخول.'] } },
  { v: '1.2.8', date: '2026-12-19', titre: 'Bouton « Installer »', points: [
    'Un bouton « Installer » avec le logo de Boutika remplace la bande : un clic installe l\'application sur votre téléphone ou votre ordinateur (ou vous indique comment faire).'
  ], pub: { fr: ['Un bouton « Installer » avec le logo de Boutika permet d\'installer l\'application en un clic, ou vous indique comment faire.'], en: ['An “Install” button with the Boutika logo installs the app in one click, or shows you how.'], ar: ['زر «تثبيت» بشعار بوتيكا يثبّت التطبيق بنقرة واحدة أو يوضح لك الطريقة.'] } },
  { v: '1.2.7', date: '2026-12-18', titre: 'Sauvegardes automatiques', points: [
    'Vos données sont sauvegardées automatiquement chaque nuit (7 jours, puis la dernière de chaque mois pendant un an).',
    '# Dans Réglages → Sauvegardes : sauvegarde à la demande, téléchargement et restauration de votre boutique.',
    '§ Les sauvegardes sont déclenchées par la console JawlaDev ; fichiers chiffrés, restauration limitée à l\'espace d\'origine (jamais d\'une entreprise vers une autre ni vers l\'éditeur).'
  ], pub: { fr: ['Vos données sont sauvegardées chaque nuit. Le gérant peut les télécharger ou les restaurer dans Réglages → Sauvegardes.'], en: ['Your data is backed up every night. The manager can download or restore it in Settings → Backups.'], ar: ['تُحفظ بياناتك كل ليلة. يمكن للمسير تحميلها أو استعادتها من الإعدادات ← النسخ الاحتياطية.'] } },
  { v: '1.2.6', date: '2026-12-12', titre: 'Installation de l\'application', points: [
    'Un bandeau « Installer Boutika » reste affiché tant que l\'application n\'est pas installée, avec la marche à suivre pour chaque navigateur (Chrome, Safari, Firefox).'
  ], pub: { fr: ['Un bandeau « Installer Boutika » reste affiché tant que l\'application n\'est pas installée, avec la marche à suivre pour votre navigateur.'], en: ['An “Install Boutika” banner stays visible until the app is installed, with the steps for your browser.'], ar: ['يبقى شريط «تثبيت بوتيكا» ظاهرًا ما دام التطبيق غير مثبّت، مع الخطوات الخاصة بمتصفحك.'] } },
  { v: '1.2.5', date: '2026-12-08', titre: 'Nouveautés publiques', points: [
    '§ Les notes de version sont publiées en français, anglais et arabe (nouveautes.json) pour la vitrine JawlaDev.'
  ], pub: { fr: ['Les nouveautés de chaque version sont désormais présentées sur la page de l\'application.'], en: ['What is new in each version is now shown on the app page.'], ar: ['أصبحت مستجدات كل نسخة معروضة في صفحة التطبيق.'] } },
  { v: '1.2.4', date: '2026-12-05', titre: 'Essais et licences pilotés par la console JawlaDev', points: [
    '§ La console JawlaDev peut créer un espace d\'essai (invitation par e-mail : le client choisit son mot de passe), prolonger, fixer la fin, suspendre, réactiver ou convertir une licence ; chaque action est journalisée et rejouable sans effet double.'
  ], pub: { fr: ['Nouveaux essais : vous recevez un e-mail avec un lien pour choisir votre mot de passe.'], en: ['New trials: you receive an email with a link to choose your password.'], ar: ['التجارب الجديدة: تصلك رسالة بريدية برابط لاختيار كلمة المرور.'] } },
  { v: '1.2.3', date: '2026-12-05', titre: 'Suivi des clients par la console JawlaDev', points: [
    '§ Une route de lecture seule, signée par une clé secrète, permet à la console JawlaDev de lister les clients et leur licence.'
  ], pub: { fr: ['Petites améliorations de fiabilité.'], en: ['Small reliability improvements.'], ar: ['تحسينات صغيرة في الاستقرار.'] } },
  { v: '1.2.2', date: '2026-12-03', titre: 'Aide simplifiée', points: [
    'L\'aide intégrée ne présente plus que les guides des profils de la boutique (gérant, vendeur, livreur).'
  ], pub: { fr: ['L\'aide intégrée est plus simple : un guide pour le gérant, un pour le vendeur, un pour le livreur.'], en: ['The built-in help is simpler: one guide each for the manager, the seller and the delivery driver.'], ar: ['أصبحت المساعدة المدمجة أبسط: دليل للمسير ودليل للبائع ودليل للموزّع.'] } },
  { v: '1.2.1', date: '2026-11-25', titre: 'Correctif d\'affichage', points: [
    'L\'application s\'affiche correctement sur l\'hébergement jawladev.com (page blanche corrigée).'
  ], pub: { fr: ['Correction d\'un affichage : l\'application s\'ouvre correctement.'], en: ['Display fix: the app now opens correctly.'], ar: ['إصلاح في العرض: يفتح التطبيق الآن بشكل صحيح.'] } },
  { v: '1.2.0', date: '2026-11-24', titre: 'Démonstration en un clic et publication sur jawladev.com', points: [
    'Essayez Boutika tout de suite : bouton « Essayer la démo » (identifiant et mot de passe : demo), avec des données fictives du jour.',
    '# Boutika est publiée sur boutika.jawladev.com : la version PHP / MySQL se met à jour automatiquement.',
    '§ Remise à zéro quotidienne de la démonstration et liens du kit commercial vers la nouvelle adresse.'
  ], pub: { fr: ['Essayez Boutika tout de suite avec le bouton « Essayer la démo » (identifiant et mot de passe : demo).'], en: ['Try Boutika right away with the “Try the demo” button (username and password: demo).'], ar: ['جرّب بوتيكا فورًا بزر «جرّب العرض التجريبي» (المعرّف وكلمة المرور: demo).'] } },
  { v: '1.1.0', date: '2026-10-28', titre: 'Version PHP / MySQL et aide intégrée', points: [
    'Aide complète dans l’application : guides pas à pas par profil, avec captures d’écran, en français, arabe et anglais.',
    'Traductions revues et complétées dans les trois langues.',
    '# Nouvelle version PHP / MySQL, identique à la version Apps Script, pour un hébergement classique.',
    '§ Déploiement automatique sur Apps Script et kit commercial (manuel, présentation, e-mails, flyer, dépliant).'
  ], pub: { fr: ['Aide complète dans l\'application, pas à pas et avec captures, en français, arabe et anglais.', 'Traductions revues et complétées.'], en: ['Complete in-app help, step by step with screenshots, in French, Arabic and English.', 'Translations reviewed and completed.'], ar: ['مساعدة كاملة داخل التطبيق، خطوة بخطوة مع لقطات شاشة، بالفرنسية والعربية والإنجليزية.', 'ترجمات مراجَعة ومكتملة.'] } },
  { v: '1.0.0', date: '2026-10-22', titre: 'Première version', points: [
    'Caisse tactile : recherche, scan de code-barres, remises, paiement espèces, carte, CCP ou crédit, ticket imprimable.',
    'Catalogue universel : kiosque, cosmétique, alimentation ou commerce général, avec modèles prêts à l’emploi.',
    'Vente au poids (kg, g, L), dates de péremption, variantes (teintes, tailles).',
    'Livraison : commandes, tarifs par wilaya, affectation d’un livreur, paiement à la livraison et remise des fonds.',
    'Clients à crédit avec versements, fournisseurs et achats, dépenses.',
    'Tableau de bord : chiffre d’affaires, bénéfice, alertes de stock et de péremption.',
    'Français, arabe (de droite à gauche) et anglais ; thème clair et sombre ; installable sur le téléphone.',
    '# Réglages : type de commerce, TVA, frais de livraison, équipe et profils (gérant, responsable, vendeur, livreur).',
    '# Import des produits depuis un fichier CSV ; inventaire et ajustements de stock.',
    '§ Console de l’éditeur : boutiques clientes, licences, essais, prospects, connexions et accès support.'
  ], pub: { fr: ['Première version : caisse rapide, stock, livraison, clients à crédit et chiffres clairs pour votre commerce.', 'Disponible en français, arabe et anglais, en thème clair ou sombre, et installable sur téléphone.'], en: ['First version: fast checkout, stock, delivery, customer credit and clear figures for your shop.', 'Available in French, Arabic and English, in light or dark theme, and installable on your phone.'], ar: ['النسخة الأولى: صندوق سريع ومخزون وتوصيل وزبائن بالدين وأرقام واضحة لمتجرك.', 'متوفرة بالفرنسية والعربية والإنجليزية، بمظهر فاتح أو داكن، وقابلة للتثبيت على الهاتف.'] } }
];

function changelogView(mode) {
  var out = [];
  CHANGELOG.forEach(function (v) {
    var pts = v.points.filter(function (p) {
      if (/^§ /.test(p)) return mode === 'proprio';
      if (/^# /.test(p)) return mode === 'proprio' || mode === 'staff';
      return true;
    }).map(function (p) { return p.replace(/^[§#] /, ''); });
    if (pts.length) out.push({ v: v.v, date: v.date, titre: v.titre, points: pts });
  });
  return out;
}
