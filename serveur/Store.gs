/**
 * Stockage : un classeur Google Sheets par boutique (« client »). Le classeur principal est l'annuaire de l'éditeur ET son propre espace.
 * Toutes les valeurs sont écrites en TEXTE (format « @ ») : Sheets ne transforme donc jamais un code-barres ou une date.
 * Lecture : readTable (tout), tail / readWhile (les dernières lignes seulement : les journaux restent rapides même après des années).
 * Écriture : writeTable (tout), append (ajout), upsertMany (modifier quelques lignes sans tout réécrire), remove.
 */
var Store = (function () {
  var tenant = { code: '', id: '' };
  var books = {};      // classeurs ouverts pendant cette exécution
  var ready = {};      // onglets déjà vérifiés
  var memo = {};       // onglets déjà lus (invalidés à chaque écriture)

  function masterSs() {
    var id = PropertiesService.getScriptProperties().getProperty('MASTER_ID');
    if (id) return open_(id);
    var a = SpreadsheetApp.getActiveSpreadsheet();
    if (!a) throw httpErr_('Classeur principal introuvable : renseignez la propriété MASTER_ID');
    return a;
  }
  function open_(id) { if (!books[id]) books[id] = SpreadsheetApp.openById(id); return books[id]; }
  function ss() { return tenant.id ? open_(tenant.id) : masterSs(); }
  function setTenant(code, id) { tenant = { code: code || '', id: id || '' }; }
  function tenantCode() { return tenant.code; }
  function tenantId() { return tenant.id; }
  function reset() { memo = {}; ready = {}; }
  function withMaster(fn) { var keep = tenant; tenant = { code: '', id: '' }; try { return fn(); } finally { tenant = keep; } }

  function cols(name) { var c = CFG.TABLES[name]; if (!c) throw new Error('Onglet inconnu : ' + name); return c; }
  function key_(name) { return (tenant.id || 'MAIN') + '|' + name; }
  function str_(v) { return v == null ? '' : String(v); }

  function sheet(name) {
    var book = ss(); var k = key_(name); var c = cols(name);
    var sh = book.getSheetByName(name);
    if (!sh) sh = book.insertSheet(name);
    if (!ready[k]) {
      if (sh.getLastRow() < 1) {
        sh.getRange(1, 1, 1, c.length).setValues([c]).setFontWeight('bold');
        try { sh.getRange(1, 1, sh.getMaxRows(), c.length).setNumberFormat('@'); sh.setFrozenRows(1); } catch (e) { /* mise en forme facultative */ }
      }
      ready[k] = true;
    }
    return sh;
  }
  function toObj(c, row) { var o = {}; for (var i = 0; i < c.length; i += 1) o[c[i]] = str_(row[i]); return o; }
  function toRow(c, o) { return c.map(function (k) { return str_(o[k]); }); }
  function copyRows(a) { return a.map(function (o) { return Object.assign({}, o); }); }
  function room_(sh, lastNeeded) { var max = sh.getMaxRows(); if (lastNeeded > max) sh.insertRowsAfter(max, Math.max(lastNeeded - max, 500)); }

  function readTable(name) {
    var k = key_(name);
    if (!memo[k]) {
      var sh = sheet(name); var c = cols(name); var last = sh.getLastRow(); var out = [];
      if (last >= 2) sh.getRange(2, 1, last - 1, c.length).getValues().forEach(function (r) { if (str_(r[0]) !== '') out.push(toObj(c, r)); });
      memo[k] = out;
    }
    return copyRows(memo[k]);
  }
  function writeTable(name, rows) {
    var sh = sheet(name); var c = cols(name); var last = sh.getLastRow();
    if (last >= 2) sh.getRange(2, 1, last - 1, c.length).clearContent();
    if (rows.length) { room_(sh, rows.length + 1); sh.getRange(2, 1, rows.length, c.length).setValues(rows.map(function (o) { return toRow(c, o); })); }
    delete memo[key_(name)];
  }
  // Dernières lignes (les plus récentes en dernier), sans lire tout l'onglet.
  function tail(name, n) {
    var sh = sheet(name); var c = cols(name); var last = sh.getLastRow(); if (last < 2) return [];
    var from = Math.max(2, last - n + 1);
    return sh.getRange(from, 1, last - from + 1, c.length).getValues().filter(function (r) { return str_(r[0]) !== ''; }).map(function (r) { return toObj(c, r); });
  }
  // Remonte du plus récent au plus ancien par blocs, tant que keep(ligne) est vrai (ex. jour >= début) ; renvoie dans l'ordre chronologique.
  function readWhile(name, keep) {
    var k = key_(name); if (memo[k]) return copyRows(memo[k]).filter(keep);
    var sh = sheet(name); var c = cols(name); var last = sh.getLastRow(); var out = []; var end = last; var BLOC = 400;
    while (end >= 2) {
      var from = Math.max(2, end - BLOC + 1); var stop = false;
      var rows = sh.getRange(from, 1, end - from + 1, c.length).getValues();
      for (var i = rows.length - 1; i >= 0; i -= 1) { if (str_(rows[i][0]) === '') continue; var o = toObj(c, rows[i]); if (keep(o)) out.push(o); else { stop = true; break; } }
      if (stop) break; end = from - 1;
    }
    return out.reverse();
  }
  function append(name, rows) {
    rows = Array.isArray(rows) ? rows : [rows]; if (!rows.length) return;
    var sh = sheet(name); var c = cols(name); var last = Math.max(1, sh.getLastRow());
    room_(sh, last + rows.length);
    sh.getRange(last + 1, 1, rows.length, c.length).setValues(rows.map(function (o) { return toRow(c, o); }));
    delete memo[key_(name)];
  }
  // Modifie (ou ajoute) des lignes identifiées par leur première colonne. Peu de lignes : écriture ciblée ; beaucoup : réécriture de l'onglet.
  function upsertMany(name, objs) {
    if (!objs.length) return;
    var sh = sheet(name); var c = cols(name); var last = sh.getLastRow(); var idx = {};
    if (last >= 2) sh.getRange(2, 1, last - 1, 1).getValues().forEach(function (r, i) { idx[str_(r[0])] = i + 2; });
    var neuf = []; var changes = [];
    objs.forEach(function (o) { var row = idx[str_(o[c[0]])]; if (row) changes.push([row, o]); else neuf.push(o); });
    if (changes.length > 12) {
      var all = readTable(name); var map = {}; objs.forEach(function (o) { map[str_(o[c[0]])] = o; });
      writeTable(name, all.map(function (o) { return map[o[c[0]]] ? Object.assign({}, o, map[o[c[0]]]) : o; })); append(name, neuf); return;
    }
    changes.forEach(function (x) { sh.getRange(x[0], 1, 1, c.length).setValues([toRow(c, x[1])]); });
    if (neuf.length) append(name, neuf);
    delete memo[key_(name)];
  }
  function upsert(name, obj) { upsertMany(name, [obj]); }
  function remove(name, id) { var c = cols(name); writeTable(name, readTable(name).filter(function (o) { return o[c[0]] !== id; })); }

  return { masterSs: masterSs, ss: ss, setTenant: setTenant, tenantCode: tenantCode, tenantId: tenantId, reset: reset, withMaster: withMaster, sheet: sheet,
    readTable: readTable, writeTable: writeTable, tail: tail, readWhile: readWhile, append: append, upsert: upsert, upsertMany: upsertMany, remove: remove };
})();
