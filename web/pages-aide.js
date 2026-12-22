/* Boutika — aide intégrée : guides pas à pas par profil, avec captures d'écran (textes : kit/aide.json -> aide-data.js ; captures : aide/<langue>/*.webp). */
'use strict';
var AIDE_IDX = { fr: 0, ar: 1, en: 2 };
function aideTr(a) { return a[AIDE_IDX[S.lang] || 0]; }
function aideImg(nom) { return ((S.info && S.info.shell) || '') + 'aide/' + (AIDE_IDX[S.lang] === undefined ? 'fr' : S.lang) + '/' + nom + '.webp'; }
function aideSujets() {
  var A = (window.AIDE && window.AIDE.roles) || {}; var r = role();
  var base = r === 'livreur' ? A.livreur : r === 'agent' ? A.agent : A.admin;
  return base || [];
}
function AidePage() {
  var sujets = aideSujets(); var wrap = h('div', { class: 'stack' });
  if (!sujets.length) return empty('📘', 'Aucun guide disponible');
  wrap.append(h('div', { class: 'card compact' }, h('p', { class: 'muted', style: 'margin:0' }, '💡 ' + tr('Touchez un sujet pour afficher les étapes. Besoin d’un coup de main ? Contactez votre boutique ou l’éditeur.'))));
  var voulu = (/[?&]s=([a-z0-9]+)/.exec(location.hash) || [])[1] || '';   // lien direct #/aide?s=<id> (assistant Naïm) : ouvre ce guide
  sujets.forEach(function (tp, i) {
    var corps = h('div', { class: 'aide-body', hidden: true });
    var tete = h('button', { class: 'aide-head', type: 'button', 'aria-expanded': 'false', onclick: function () { var ouvert = corps.hidden; corps.hidden = !ouvert; tete.setAttribute('aria-expanded', ouvert ? 'true' : 'false'); tete.classList.toggle('on', ouvert); } },
      h('span', { class: 'aide-n' }, String(i + 1)), h('span', { class: 'grow' }, aideTr(tp.t)), h('span', { class: 'chev' }, '⌄'));
    corps.append(h('ol', { class: 'aide-steps' }, tp.steps.map(function (s) { return h('li', null, aideTr(s)); })));
    tp.img.forEach(function (n) { corps.append(h('img', { class: 'aide-shot' + (/^m-/.test(n) ? ' m' : ''), src: aideImg(n), alt: aideTr(tp.t), loading: 'lazy', onerror: function () { this.style.display = 'none'; } })); });
    var carte = h('div', { class: 'card aide', id: 'aide-' + tp.id }, tete, corps); wrap.append(carte);
    if (tp.id === voulu) { corps.hidden = false; tete.setAttribute('aria-expanded', 'true'); tete.classList.add('on'); setTimeout(function () { try { carte.scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ } }, 50); }
  });
  return wrap;
}
Object.assign(ROUTES, { '/aide': AidePage });
