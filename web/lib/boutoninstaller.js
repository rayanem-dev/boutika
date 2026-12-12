/* boutoninstaller — « Installer l'application » (PWA). Autonome (style inclus), sans dépendance. Usage : voir README.md.
 * RÈGLE COMMUNE : toute application non installée affiche TOUJOURS le bouton / la bande ; installée (display-mode: standalone), il disparaît.
 *   - Chrome / Edge / Android : bouton natif (beforeinstallprompt)
 *   - iPhone / iPad (Safari)  : consigne « Partager → Sur l'écran d'accueil »
 *   - Autres (Firefox, Safari ordinateur, critères PWA non remplis, invitation déjà refusée) : repli « Menu du navigateur → Installer l'application »
 * Deux présentations :
 *   BoutonInstaller.monter({ cible: '#barre', langue: 'fr', serviceWorker: 'sw.js' })                    // petit bouton (portail JawlaDev)
 *   BoutonInstaller.monter({ mode: 'bandeau', nom: 'Sijil', icone: 'icon-192.png', serviceWorker: 'sw.js' }) // bande avec icône (Sijil / Siraj)
 *   BoutonInstaller.maj({ langue: 'ar' })      // quand la langue change
 */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.BoutonInstaller = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var TEXTES = {
    fr: { installer: 'Installer', titre: function (n) { return 'Installer ' + n; }, sous: 'Accès direct depuis votre écran d’accueil, en plein écran.', fermer: 'Fermer',
      ios: 'Pour installer : touchez Partager, puis « Sur l\'écran d\'accueil ».', menu: 'Pour installer : menu du navigateur, puis « Installer l\'application ».',
      iosHtml: 'Touchez <b>Partager</b> <span aria-hidden="true">⬆️</span> puis <b>« Sur l’écran d’accueil »</b>.', menuHtml: 'Menu du navigateur <span aria-hidden="true">⋮</span> → <b>« Installer l’application »</b>.' },
    en: { installer: 'Install', titre: function (n) { return 'Install ' + n; }, sous: 'One tap from your home screen, full screen.', fermer: 'Close',
      ios: 'To install: tap Share, then "Add to Home Screen".', menu: 'To install: browser menu, then "Install app".',
      iosHtml: 'Tap <b>Share</b> <span aria-hidden="true">⬆️</span> then <b>“Add to Home Screen”</b>.', menuHtml: 'Browser menu <span aria-hidden="true">⋮</span> → <b>“Install app”</b>.' },
    ar: { installer: 'تثبيت', titre: function (n) { return 'تثبيت ' + n; }, sous: 'وصول مباشر من شاشتك الرئيسية، بملء الشاشة.', fermer: 'إغلاق',
      ios: 'للتثبيت: اضغط على مشاركة ثم «إضافة إلى الشاشة الرئيسية».', menu: 'للتثبيت: قائمة المتصفح ثم «تثبيت التطبيق».',
      iosHtml: 'اضغط على <b>مشاركة</b> <span aria-hidden="true">⬆️</span> ثم <b>«إضافة إلى الشاشة الرئيسية»</b>.', menuHtml: 'قائمة المتصفح <span aria-hidden="true">⋮</span> ← <b>«تثبيت التطبيق»</b>.' }
  };
  var CSS = '.bi-btn{border:1px solid var(--bi-line,#DADFE8);background:var(--bi-bg,#fff);color:var(--bi-ink,#1B1D23);border-radius:999px;padding:7px 14px;font:600 .88rem system-ui,sans-serif;cursor:pointer}' +
    '.bi-btn[hidden]{display:none}.bi-btn:hover{border-color:var(--bi-accent,#1B4575);color:var(--bi-accent,#1B4575)}' +
    ':root[data-theme="dark"] .bi-btn{--bi-bg:#232733;--bi-ink:#E8EAF0;--bi-line:#3A4052}' +
    '.bi-banner{display:none;align-items:center;gap:12px;margin:8px;padding:10px 12px;border-radius:14px;color:#fff;background:linear-gradient(135deg,var(--bi-main,#16598D),var(--bi-accent2,#2FB5B4));box-shadow:0 2px 10px rgba(0,0,0,.18);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '.bi-icon{width:40px;height:40px;border-radius:10px;background:#fff;flex:none}.bi-text{display:grid;gap:1px;flex:1;min-width:0}.bi-text strong{font-size:1rem}' +
    '.bi-sub,.bi-hint{font-size:.85rem;opacity:.95}.bi-hint[hidden],.bi-sub[hidden]{display:none}' +
    '.bi-banner .bi-go{flex:none;padding:9px 16px;border:0;border-radius:10px;background:#fff;color:var(--bi-main,#16598D);font:inherit;font-weight:700;cursor:pointer}.bi-banner .bi-go:hover{background:#f1fafa}.bi-banner .bi-go[hidden]{display:none}' +
    '@media (max-width:640px){.bi-sub{display:none}}';
  var etat = { langue: 'fr', t: null, btn: null, banniere: null, differe: null, ios: false, installee: false, opts: {}, rendre: null };

  function texte(cle, arg) {
    var perso = etat.opts.libelles && etat.opts.libelles[etat.langue] && etat.opts.libelles[etat.langue][cle];
    var base = (TEXTES[etat.langue] || TEXTES.fr)[cle]; if (base === undefined) base = TEXTES.fr[cle];
    var s = perso || (typeof base === 'function' ? base(arg) : base);
    return etat.t ? etat.t(s) : s;
  }
  function style() { if (document.getElementById('bi-style')) return; var s = document.createElement('style'); s.id = 'bi-style'; s.textContent = CSS; document.head.appendChild(s); }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function detecter(sim) {
    var ua = navigator.userAgent;
    etat.installee = sim ? sim === 'installee' : ((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true);
    etat.ios = sim ? sim === 'iphone' : (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  }
  function consigne() { return etat.ios ? 'ios' : 'menu'; }
  function installerOuConsigne(sim) {
    if (etat.differe) { var d = etat.differe; d.prompt(); Promise.resolve(d.userChoice).then(function () { etat.differe = null; if (!sim && etat.cacher) etat.cacher(); else if (etat.rendre) etat.rendre(); }); }
    else if (etat.mode !== 'bandeau') alert(texte(consigne()));
  }

  // Petit bouton (portail JawlaDev)
  function monterBouton(opts, sim) {
    var cible = typeof opts.cible === 'string' ? document.querySelector(opts.cible) : opts.cible;
    var btn = el('button', 'bi-btn'); btn.type = 'button'; btn.hidden = true;
    if (cible) cible.appendChild(btn); else { btn.style.cssText = 'position:fixed;top:12px;inset-inline-end:12px;z-index:50'; document.body.appendChild(btn); }
    etat.btn = btn; etat.cacher = function () { btn.hidden = true; };
    etat.rendre = function () { btn.textContent = '⤓ ' + texte('installer'); btn.title = etat.differe ? '' : texte(consigne()); btn.hidden = etat.installee && !opts.forcer; };
    btn.addEventListener('click', function () { installerOuConsigne(sim); });
    return btn;
  }

  // Bande avec icône (Sijil / Siraj) : pas de croix : toujours visible tant que non installée
  function monterBandeau(opts, sim) {
        var nom = opts.nom || document.title || 'l’application';
    var b = el('div', 'bi-banner'); b.setAttribute('role', 'region');
    if (opts.icone) { var im = el('img', 'bi-icon'); im.src = opts.icone; im.alt = ''; b.appendChild(im); }
    var tx = el('div', 'bi-text'); var titre = el('strong'); var sub = el('span', 'bi-sub'); var hint = el('span', 'bi-hint');
    tx.appendChild(titre); tx.appendChild(sub); tx.appendChild(hint); b.appendChild(tx);
    var go = el('button', 'bi-go'); go.type = 'button';
    b.appendChild(go);
    var cible = typeof opts.cible === 'string' ? document.querySelector(opts.cible) : opts.cible;
    if (cible) cible.appendChild(b); else document.body.insertBefore(b, document.body.firstChild);
    etat.banniere = b; etat.mode = 'bandeau';
    etat.cacher = function () { b.style.display = 'none'; };
    etat.rendre = function () {
      b.dir = etat.langue === 'ar' ? 'rtl' : ''; b.setAttribute('aria-label', texte('titre', nom));
      titre.textContent = texte('titre', nom); go.textContent = texte('installer');
      if (etat.differe) { sub.textContent = texte('sous'); sub.hidden = false; hint.hidden = true; go.hidden = false; }
      else { var k = consigne() + 'Html'; hint.innerHTML = (opts.libelles && opts.libelles[etat.langue] && opts.libelles[etat.langue][k]) || texte(k); hint.hidden = false; sub.hidden = true; go.hidden = true; }
      b.style.display = (etat.installee && !opts.forcer) ? 'none' : 'flex';
    };
    go.addEventListener('click', function () { installerOuConsigne(sim); });
    return b;
  }

  // opts.simuler (démo / tests) : 'chrome' | 'iphone' | 'firefox' | 'installee'
  function monter(opts) {
    opts = opts || {}; etat.opts = opts; etat.langue = opts.langue || (document.documentElement.lang || 'fr').slice(0, 2).toLowerCase(); if (!TEXTES[etat.langue]) etat.langue = 'fr'; etat.t = opts.t || null; style();
    var sim = opts.simuler || ''; etat.mode = opts.mode === 'bandeau' ? 'bandeau' : 'bouton';
    detecter(sim);
    var el1 = etat.mode === 'bandeau' ? monterBandeau(opts, sim) : monterBouton(opts, sim);
    etat.rendre();
    // Chrome / Edge / Android : le bouton natif remplace le repli dès que le navigateur l'annonce.
    function natif(e) { etat.differe = e; etat.rendre(); }
    if (sim === 'chrome') natif({ prompt: function () {}, userChoice: Promise.resolve({}) });
    else if (!sim) window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); natif(e); });
    window.addEventListener('appinstalled', function () { etat.installee = true; etat.differe = null; etat.rendre(); if (opts.surInstallation) opts.surInstallation(); });
    if (!sim && opts.serviceWorker && 'serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register(opts.serviceWorker).catch(function () {});
    return el1;
  }
  function maj(opts) {
    opts = opts || {};
    if (opts.langue && TEXTES[opts.langue]) etat.langue = opts.langue;
    if (opts.t) etat.t = opts.t;
    if (etat.rendre) etat.rendre();
  }
  return { monter: monter, maj: maj, installee: function () { return etat.installee; } };
});
