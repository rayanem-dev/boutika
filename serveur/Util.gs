/** Utilitaires communs : erreurs, identifiants, dates, nombres. */
function httpErr_(message, code) { var e = new Error(message); e.code = code || 'ERREUR'; return e; }

function newId_(prefix) {
  return (prefix ? prefix + '-' : '') + Date.now().toString(36).slice(-6) + Utilities.getUuid().replace(/-/g, '').slice(0, 5);
}

var Dates = (function () {
  function fmt(d, f) { return Utilities.formatDate(d, CFG.TZ, f); }
  function today() { return fmt(new Date(), 'yyyy-MM-dd'); }
  function now() { return fmt(new Date(), 'yyyy-MM-dd HH:mm:ss'); }
  function addDays(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + Number(n)); return d.toISOString().slice(0, 10); }
  function valid(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(new Date(s + 'T00:00:00Z').getTime()); }
  function diffDays(a, b) { return Math.round((new Date(a + 'T00:00:00Z') - new Date(b + 'T00:00:00Z')) / 86400000); }
  return { today: today, now: now, addDays: addDays, valid: valid, diffDays: diffDays };
})();

/** Nombres : tout est stocké en texte dans le classeur (jamais de conversion automatique en date). */
function num_(v) { var n = Number(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
function round2_(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
function clip_(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n); }
function bool_(v) { return v === true || v === 1 || v === '1' || v === 'true'; }
function email_(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
function validEmail_(v) { return /^\S+@\S+\.\S+$/.test(String(v || '')); }
function pick_(o, keys) { var r = {}; keys.forEach(function (k) { if (o[k] !== undefined) r[k] = o[k]; }); return r; }
