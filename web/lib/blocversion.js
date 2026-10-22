/* blocversion — carte « Version » : version du site, version du serveur, et ✓ « Tout est à jour » ou ⚠ message.
 * Sans dépendance. Extrait de Darsy+ (Réglages). Usage : voir README.md.
 *   BlocVersion.html({ site: '2026.10.10.2', serveur: '2026.10.09.1' })   → chaîne HTML
 *   BlocVersion.monter('#version', { site: …, serveur: … })               → écrit dans l'élément
 */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.BlocVersion = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DEFAUT = {
    site: '',                      // version du site (ex. '2026.10.10.2')
    serveur: '',                   // version du serveur ; vide / absente = « ancienne version »
    ok: undefined,                 // true / false pour décider vous-même ; sinon : site === serveur
    titre: 'Version',
    icone: '🏷️',
    carte: true,                   // false : sans cadre (si l'hôte met déjà le bloc dans une carte)
    libelles: {
      site: 'Site',
      serveur: 'Serveur (Apps Script)',
      ancienne: 'ancienne version',
      ok: 'Tout est à jour',
      alerte: 'Le serveur n\'est pas à la même version : mets-le à jour.'
    },
    t: null                        // function (texte) : traduction des libellés (facultatif)
  };
  function fusion(a, b) { var o = {}; Object.keys(a).forEach(function (k) { o[k] = a[k]; }); Object.keys(b || {}).forEach(function (k) { o[k] = b[k]; }); return o; }
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function options(o) { var r = fusion(DEFAUT, o); r.libelles = fusion(DEFAUT.libelles, o && o.libelles); return r; }
  function tr(r, s) { return typeof r.t === 'function' ? r.t(s) : s; }
  /** { site, serveur, ok, ancienne } : ok = true si les versions sont identiques (ou si `ok` est fourni). */
  function etat(o) {
    var r = options(o), srv = r.serveur ? String(r.serveur) : '';
    return { site: String(r.site), serveur: srv, ancienne: !srv, ok: typeof r.ok === 'boolean' ? r.ok : (!!srv && srv === String(r.site)) };
  }
  function html(o) {
    var r = options(o), e = etat(o), l = r.libelles;
    var srv = e.ancienne ? tr(r, l.ancienne) : 'v' + e.serveur;
    return '<div class="blv' + (r.carte ? ' blv-carte' : '') + '"><span class="blv-ico">' + esc(r.icone) + '</span><div class="blv-txt"><b>' + esc(tr(r, r.titre)) + '</b>'
      + '<div class="blv-lignes">' + esc(tr(r, l.site)) + ' : v' + esc(e.site) + '<br>' + esc(tr(r, l.serveur)) + ' : ' + esc(srv) + '</div>'
      + (e.ok ? '<div class="blv-ok">✓ ' + esc(tr(r, l.ok)) + '</div>' : '<div class="blv-alerte">⚠️ ' + esc(tr(r, l.alerte)) + '</div>')
      + '</div></div>';
  }
  function monter(cible, o) {
    var c = typeof cible === 'string' ? document.querySelector(cible) : cible;
    if (c) c.innerHTML = html(o);
    return c;
  }
  return { html: html, monter: monter, etat: etat };
});
