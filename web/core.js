/* Boutika — noyau de la page : état, petits outils (h, call, act…), langue, fenêtres, impression. Sans dépendance. */
'use strict';
var ROUTES = {};
var S = { token: null, user: null, owner: false, back: null, info: null, me: null, path: '/', lang: 'fr', cart: null, badges: null, announced: {}, clientsFetched: false };
var ROLE_LIB = { admin: 'Gérant', chef: 'Responsable', agent: 'Vendeur', livreur: 'Livreur', client: 'Client' };
var UNITE_LIB = { pce: 'pce', kg: 'kg', g: 'g', l: 'L', ml: 'mL', m: 'm', boite: 'boîte', pack: 'pack' };
var STATUT_LIV = { nouvelle: ['Nouvelle', 'info'], preparee: ['Préparée', 'warn'], en_livraison: ['En livraison', 'warn'], livree: ['Livrée', ''], echec: ['Échec', 'danger'], annulee: ['Annulée', 'gray'] };
var MODE_LIB = { especes: 'Espèces', carte: 'Carte', ccp: 'CCP / Baridimob', credit: 'Crédit', cod: 'À la livraison' };

/* ---------- DOM ---------- */
// replaceChildren accepte aussi des tableaux (et ignore null / false) : plus simple pour construire les listes.
(function () {
  var natif = Element.prototype.replaceChildren;
  Element.prototype.replaceChildren = function () { var a = []; (function aplatir(l) { l.forEach(function (c) { if (Array.isArray(c)) aplatir(c); else if (c !== null && c !== undefined && c !== false) a.push(c); }); })(Array.prototype.slice.call(arguments)); return natif.apply(this, a); };
})();
function h(tag, attrs) {
  var el = document.createElement(tag); var later = {};
  if (attrs) Object.keys(attrs).forEach(function (k) {
    var v = attrs[k]; if (v === null || v === undefined || v === false) return;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.slice(0, 2) === 'on' && typeof v === 'function') el[k] = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected' || k === 'readOnly' || k === 'required' || k === 'multiple') later[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  });
  (function add(list) { list.forEach(function (c) { if (c === null || c === undefined || c === false) return; if (Array.isArray(c)) add(c); else el.append(c.nodeType ? c : document.createTextNode(String(c))); }); })(Array.prototype.slice.call(arguments, 2));
  Object.keys(later).forEach(function (k) { el[k] = later[k]; });
  if (tag === 'a' && /^tel:/.test(el.getAttribute('href') || '')) el.setAttribute('dir', 'ltr');   // les numéros restent lisibles dans les langues de droite à gauche
  return el;
}
function loading() { return h('div', { class: 'spin', role: 'status', 'aria-label': tr('Chargement') }); }
function empty(emoji, text) { return h('div', { class: 'empty' }, h('span', { class: 'big-e' }, emoji), tr(text)); }
function msgBox() { var el = h('p', { class: 'msg', role: 'status' }); el.show = function (t, ok) { el.className = 'msg ' + (ok ? 'ok' : 'err'); el.textContent = t; }; el.clear = function () { el.className = 'msg'; el.textContent = ''; }; return el; }
function field(label, input, cls) { return h('label', { class: 'fld' + (cls ? ' ' + cls : '') }, h('span', { class: 'lbl' }, tr(label)), input); }
function toast(msg) { var t = h('div', { class: 'toast', role: 'status' }, tr(msg)); document.body.append(t); setTimeout(function () { t.remove(); }, 3200); }
function asyncBlock(fn) {
  var box = h('div', null, loading());
  Promise.resolve().then(fn).then(function (el) { box.replaceChildren(el); }).catch(function (e) { box.replaceChildren(h('p', { class: 'msg err' }, tr(e.message))); });
  return box;
}
function act(btn, box, fn, okMsg) {
  if (btn) btn.disabled = true; if (box && box.clear) box.clear();
  return Promise.resolve().then(fn).then(function (r) { if (btn) btn.disabled = false; if (box && okMsg) box.show('✓ ' + tr(okMsg), true); return r === undefined ? true : r; },
    function (e) { if (btn) btn.disabled = false; if (box && box.show) box.show(tr(e.message), false); else toast(e.message); return undefined; });
}
function modal(title, content, opts) {
  opts = opts || {}; var ov = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' });
  function close() { ov.remove(); document.removeEventListener('keydown', esc); if (opts.onClose) opts.onClose(); }
  function esc(e) { if (e.key === 'Escape') close(); }
  var dlg = h('div', { class: 'dialog' + (opts.wide ? ' wide' : '') }, h('h2', null, tr(title), h('button', { class: 'ghost x sm', type: 'button', 'aria-label': tr('Fermer'), onclick: close }, '✕')), content);
  ov.append(dlg); ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
  document.addEventListener('keydown', esc); document.body.append(ov);
  var first = dlg.querySelector('input:not([type=checkbox]),select,textarea'); if (first && !opts.noFocus) setTimeout(function () { first.focus(); }, 30);
  return { close: close, el: dlg };
}
function confirmBox(text, label, danger) {
  return new Promise(function (resolve) {
    var done = false; var m;
    function fin(v) { if (done) return; done = true; m.close(); resolve(v); }
    var body = h('div', null, h('p', null, tr(text)), h('div', { class: 'foot' }, h('button', { type: 'button', onclick: function () { fin(false); } }, tr('Annuler')), h('button', { type: 'button', class: danger ? 'danger solid' : 'primary', onclick: function () { fin(true); } }, tr(label || 'Confirmer'))));
    m = modal('Confirmation', body, { onClose: function () { fin(false); } });
  });
}
function askBox(title, label, value, opts) {
  opts = opts || {};
  return new Promise(function (resolve) {
    var done = false; var m; var inp = h('input', { type: opts.type || 'text', value: value === undefined ? '' : value, step: opts.step || 'any', inputmode: opts.inputmode, placeholder: opts.placeholder || '' });
    function fin(v) { if (done) return; done = true; m.close(); resolve(v); }
    var form = h('form', { onsubmit: function (e) { e.preventDefault(); fin(inp.value); } }, field(label, inp), h('div', { class: 'foot' }, h('button', { type: 'button', onclick: function () { fin(null); } }, tr('Annuler')), h('button', { class: 'primary', type: 'submit' }, tr('Valider'))));
    m = modal(title, form, { onClose: function () { fin(null); } }); setTimeout(function () { inp.select(); }, 40);
  });
}

/* ---------- Langue ---------- */
var I18N = window.I18N || {};
var PREFIXES = {};
function tr(t) {
  var d = I18N[S.lang]; if (!d || !t) return t; if (d[t]) return d[t];
  var p = PREFIXES[S.lang] || (PREFIXES[S.lang] = Object.keys(d).filter(function (k) { return k.length > 6 && /[: (]$/.test(k); }));
  for (var i = 0; i < p.length; i += 1) if (t.indexOf(p[i]) === 0) return d[p[i]] + t.slice(p[i].length);
  if (window.__manque && S.lang !== 'fr' && !tr.vu[t] && /[a-zA-ZÀ-ÿ]{3}/.test(t)) { tr.vu[t] = 1; console.log('I18N-MANQUE:' + t); }
  return t;
}
tr.vu = {};
function trf(t, vars) { return tr(t).replace(/\{(\w+)\}/g, function (_, k) { return vars[k] === undefined ? '' : vars[k]; }); }
function plural(n, word) { var w = tr(word); return n + ' ' + w + (S.lang === 'fr' && n > 1 && !/s$/.test(w) ? 's' : ''); }
function setLang(code) { S.lang = code; document.documentElement.lang = code; render(); }

/* ---------- Formats ---------- */
function locale() { return S.lang === 'en' ? 'en-GB' : 'fr-FR'; }
function nf(n, d) { return Number(n || 0).toLocaleString(locale(), { maximumFractionDigits: d === undefined ? 2 : d }); }
function devise() { return (S.me && S.me.params && S.me.params.devise) || 'DA'; }
function money(n) { var t = nf(n) + ' ' + devise(); return S.lang === 'ar' ? '\u2066' + t + '\u2069' : t; }
function qte(n, u) { return nf(n, 3) + (u && u !== 'pce' ? ' ' + (UNITE_LIB[u] || u) : ''); }
function frDate(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso); }
function frDateTime(iso) {
  if (!iso) return ''; var s = String(iso);
  if (s.indexOf('T') > 0) { var d = new Date(s); return isNaN(d) ? s : d.toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }); }
  return frDate(s) + ' ' + s.slice(11, 16);
}
function today() { var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
function addDays(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function initials(n) { return String(n || '?').replace(/[^\p{L}\s]/gu, '').trim().split(/\s+/).slice(0, 2).map(function (x) { return x[0]; }).join('').toUpperCase(); }
function normalise(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function download(nom, texte, mime) { var a = h('a', { href: URL.createObjectURL(new Blob(['﻿' + texte], { type: mime || 'text/csv;charset=utf-8' })), download: nom }); document.body.append(a); a.click(); setTimeout(function () { a.remove(); }, 500); }
function csv(rows) { return rows.map(function (r) { return r.map(function (v) { v = v === null || v === undefined ? '' : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\n'); }
function parseCsv(text) {
  var sep = text.indexOf(';') >= 0 && text.indexOf(';') < (text.indexOf(',') < 0 ? 1e9 : text.indexOf(',')) ? ';' : ','; var rows = []; var row = []; var cur = ''; var q = false;
  for (var i = 0; i < text.length; i += 1) { var c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i += 1; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === sep) { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i += 1; row.push(cur); cur = ''; if (row.some(function (x) { return x !== ''; })) rows.push(row); row = []; } else cur += c; }
  row.push(cur); if (row.some(function (x) { return x !== ''; })) rows.push(row); return rows;
}

/* ---------- Appels au serveur ----------
 * Dans Apps Script, google.script.run existe ; ailleurs (serveur local, GitHub Pages) un équivalent envoie la requête à l'API (config.js). */
(function () {
  if (window.google && google.script && google.script.run) return;
  function runner(ok, ko) {
    return { withSuccessHandler: function (f) { return runner(f, ko); }, withFailureHandler: function (f) { return runner(ok, f); },
      rpc: function (token, fn, args) {
        var api = (window.BOUTIKA && window.BOUTIKA.api) || '/api';
        fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: token, fn: fn, args: args || [] }) })
          .then(function (r) { return r.json(); }).then(function (r) { if (ok) ok(r); }).catch(function (e) { if (ko) ko(e); });
      } };
  }
  window.google = { script: { run: runner(null, null) } };
})();
function rpcRaw(token, fn, args) {
  return new Promise(function (resolve, reject) { google.script.run.withSuccessHandler(resolve).withFailureHandler(function () { reject(new Error('Connexion impossible : vérifiez le réseau')); }).rpc(token, fn, args || []); });
}
function call(fn) {
  var args = Array.prototype.slice.call(arguments, 1);
  return rpcRaw(S.token, fn, args).then(function (r) {
    if (r && r.ok) return r.data;
    var e = new Error((r && r.error) || 'Erreur'); e.code = r && r.code;
    if (e.code === 'AUTH' && S.user) { sessionEnd(); }
    throw e;
  });
}
function saveSession(token) { S.token = token; try { sessionStorage.setItem('tk', token); localStorage.setItem('boutika-tk', token); } catch (e) { /* ignore */ } }
function sessionEnd() {
  S.token = null; S.user = null; S.me = null; S.owner = false; S.cart = null; S.badges = null; S.clientsFetched = false; setBack(null);
  try { sessionStorage.removeItem('tk'); sessionStorage.removeItem('cl'); localStorage.removeItem('boutika-tk'); } catch (e) { /* ignore */ }
  if (typeof boot === 'function') boot();
}

/* ---------- Impression : ticket de caisse 80 mm dans un cadre invisible ---------- */
function printHtml(html, css) {
  var f = h('iframe', { style: 'position:fixed;width:0;height:0;border:0;inset-inline-start:-100px', 'aria-hidden': 'true' }); document.body.append(f);
  var d = f.contentWindow.document; d.open(); d.write('<!doctype html><meta charset="utf-8"><style>' + css + '</style><body dir="' + (S.lang === 'ar' ? 'rtl' : 'ltr') + '">' + html); d.close();
  setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } finally { setTimeout(function () { f.remove(); }, 2000); } }, 250);
}
function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function ticketHtml(d) {
  var p = (S.me && S.me.params) || {}; var v = d.vente; var l = ['<div class="c"><b class="t">' + esc(p.emoji || '') + ' ' + esc(p.prestataire_nom) + '</b>'];
  if (p.adresse) l.push(esc(p.adresse)); if (p.tel) l.push(esc(p.tel)); if (p.nif) l.push('NIF ' + esc(p.nif));
  l.push('</div><hr><div>' + esc(tr('Ticket')) + ' ' + esc(v.num) + '<br>' + esc(frDateTime(v.date)) + '<br>' + esc(tr('Vendeur')) + ' : ' + esc(v.agent_nom) + (v.client_nom ? '<br>' + esc(tr('Client')) + ' : ' + esc(v.client_nom) : '') + '</div><hr><table>');
  d.lignes.forEach(function (x) { l.push('<tr><td colspan="2">' + esc(x.nom) + '</td></tr><tr><td>' + esc(qte(x.qte, '') + ' × ' + nf(x.pu)) + '</td><td class="r">' + esc(nf(x.total)) + '</td></tr>'); });
  l.push('</table><hr><table>');
  if (v.remise) l.push('<tr><td>' + esc(tr('Remise')) + '</td><td class="r">-' + esc(nf(v.remise)) + '</td></tr>');
  if (v.frais) l.push('<tr><td>' + esc(tr('Livraison')) + '</td><td class="r">' + esc(nf(v.frais)) + '</td></tr>');
  l.push('<tr class="tot"><td>' + esc(tr('TOTAL')) + '</td><td class="r">' + esc(money(v.total)) + '</td></tr>');
  if (v.tva) l.push('<tr><td>' + esc(tr('dont TVA')) + '</td><td class="r">' + esc(nf(v.tva)) + '</td></tr>');
  l.push('<tr><td>' + esc(tr(MODE_LIB[v.mode] || v.mode)) + '</td><td class="r">' + esc(nf(v.paye)) + '</td></tr>');
  if (v.reste > 0) l.push('<tr><td>' + esc(tr('Reste à payer')) + '</td><td class="r">' + esc(nf(v.reste)) + '</td></tr>');
  if (v.type === 'livraison') l.push('</table><hr><div>' + esc(tr('Livraison')) + ' : ' + esc(v.adresse) + ', ' + esc(v.wilaya) + '<br>' + esc(v.tel) + '</div><table>');
  if (d.rendu) l.push('<tr><td>' + esc(tr('Rendu')) + '</td><td class="r">' + esc(nf(d.rendu)) + '</td></tr>');
  l.push('</table><hr><div class="c">' + esc(p.ticket_pied) + '</div>');
  return l.join('');
}
var TICKET_CSS = '@page{margin:0}body{font:12px/1.35 monospace;width:72mm;margin:3mm auto;color:#000}table{width:100%;border-collapse:collapse}td{padding:1px 0;vertical-align:top}.r{text-align:end}.c{text-align:center}.t{font-size:15px}hr{border:0;border-top:1px dashed #000;margin:5px 0}.tot td{font-size:15px;font-weight:bold}';
function printTicket(d) { printHtml(ticketHtml(d), TICKET_CSS); }

/* ---------- Lecture d'un code-barres par la caméra (si le navigateur sait le faire) ---------- */
function scanSupported() { return 'BarcodeDetector' in window && navigator.mediaDevices && navigator.mediaDevices.getUserMedia; }
function scanCamera() {
  return new Promise(function (resolve) {
    var stream = null; var live = true; var m;
    var video = h('video', { playsinline: '', muted: true, style: 'width:100%;border-radius:14px;background:#000;max-height:60vh' });
    function stop(v) { live = false; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); m.close(); resolve(v || ''); }
    m = modal('Scanner un code-barres', h('div', null, video, h('p', { class: 'muted' }, tr('Placez le code-barres devant la caméra.')), h('div', { class: 'foot' }, h('button', { type: 'button', onclick: function () { stop(''); } }, tr('Annuler')))), { onClose: function () { live = false; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); resolve(''); }, noFocus: true });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (s) {
      stream = s; video.srcObject = s; video.play(); var det = new BarcodeDetector();
      (function loop() { if (!live) return; det.detect(video).then(function (r) { if (r.length) stop(r[0].rawValue); else setTimeout(loop, 250); }).catch(function () { setTimeout(loop, 400); }); })();
    }).catch(function () { toast('Caméra indisponible'); stop(''); });
  });
}
