// Simulation locale des services Google utilisés par le serveur Apps Script (Sheets, Drive, cache, propriétés, e-mail…).
// Le même code (serveur/*.gs) tourne donc à l'identique dans Node (essais, serveur local) et dans Apps Script.
'use strict';
const crypto = require('node:crypto');

function creerEnv(opts) {
  opts = opts || {};
  const env = { props: {}, cache: {}, mails: [], shares: [], books: {}, trashed: {}, parents: {}, folders: {}, logs: [], seq: 0, masterId: 'MASTER', decalage: 0, tz: 'Africa/Algiers' };
  env.maintenant = () => Date.now() + env.decalage;

  class Range {
    constructor(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
    getValues() {
      const out = [];
      for (let i = 0; i < this.nr; i += 1) { const row = []; for (let j = 0; j < this.nc; j += 1) { const v = (this.sh.rows[this.r - 1 + i] || [])[this.c - 1 + j]; row.push(v === undefined ? '' : v); } out.push(row); }
      return out;
    }
    getDisplayValues() { return this.getValues().map((l) => l.map(String)); }
    setValues(vals) {
      if (this.r + vals.length - 1 > this.sh.maxRows) throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
      vals.forEach((row, i) => { const t = this.sh.rows[this.r - 1 + i] || (this.sh.rows[this.r - 1 + i] = []); row.forEach((v, j) => { t[this.c - 1 + j] = v; }); });
      return this;
    }
    setValue(v) { return this.setValues([[v]]); }
    clearContent() { for (let i = 0; i < this.nr; i += 1) { const t = this.sh.rows[this.r - 1 + i]; if (t) for (let j = 0; j < this.nc; j += 1) t[this.c - 1 + j] = ''; } return this; }
    setNumberFormat() { return this; } setFontWeight() { return this; } setBackground() { return this; }
  }
  class Sheet {
    constructor(book, name) { this.book = book; this.name = name; this.rows = []; this.maxRows = 1000; }
    getName() { return this.name; }
    getLastRow() { let last = 0; this.rows.forEach((r, i) => { if (r && r.some((v) => v !== '' && v !== undefined)) last = i + 1; }); return last; }
    getLastColumn() { let m = 0; this.rows.forEach((r) => { if (r) r.forEach((v, j) => { if (v !== '' && v !== undefined) m = Math.max(m, j + 1); }); }); return m; }
    getMaxRows() { return this.maxRows; }
    getDataRange() { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
    getRange(r, c, nr, nc) { return new Range(this, r, c, nr || 1, nc || 1); }
    insertRowsAfter(pos, n) { this.maxRows += n; }
    appendRow(arr) { new Range(this, this.getLastRow() + 1, 1, 1, arr.length).setValues([arr]); }
    clearContents() { this.rows = []; return this; }
    setFrozenRows() {} autoResizeColumns() {} setColumnWidth() {}
  }
  class Book {
    constructor(id, name) { this.id = id; this.name = name; this.sheets = [new Sheet(this, 'Feuille 1')]; }
    getId() { return this.id; } getName() { return this.name; } getSheets() { return this.sheets.slice(); }
    getSheetByName(n) { return this.sheets.find((s) => s.name === n) || null; }
    insertSheet(n) { const s = new Sheet(this, n); this.sheets.push(s); return s; }
    deleteSheet(s) { this.sheets = this.sheets.filter((x) => x !== s); }
    addEditor(e) { env.shares.push(['editor', this.id, e]); } addViewer(e) { env.shares.push(['viewer', this.id, e]); }
  }
  env.Book = Book;
  const ouvrir = (id) => { const b = env.books[id]; if (!b) throw new Error('Impossible de trouver le document avec l\'ID ' + id); return b; };

  const g = {
    Logger: { log: (m) => env.logs.push(String(m)) },
    SpreadsheetApp: {
      create(name) { env.seq += 1; const id = 'BOOK' + env.seq; env.books[id] = new Book(id, name); return env.books[id]; },
      openById: ouvrir,
      getActiveSpreadsheet() { if (!env.books[env.masterId]) env.books[env.masterId] = new Book(env.masterId, 'Boutika — principal'); return env.books[env.masterId]; },
    },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => (k in env.props ? env.props[k] : null), setProperty: (k, v) => { env.props[k] = String(v); },
      getProperties: () => Object.assign({}, env.props), deleteProperty: (k) => { delete env.props[k]; },
    }) },
    CacheService: { getScriptCache: () => ({
      get: (k) => { const e = env.cache[k]; if (!e) return null; if (e.exp < env.maintenant()) { delete env.cache[k]; return null; } return e.v; },
      put: (k, v, ttl) => { env.cache[k] = { v: String(v), exp: env.maintenant() + (ttl || 600) * 1000 }; },
      remove: (k) => { delete env.cache[k]; },
    }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    MailApp: { sendEmail(a, b, c) { env.mails.push(typeof a === 'object' ? { to: a.to, replyTo: a.replyTo, subject: a.subject, body: a.body, html: a.htmlBody } : { to: a, subject: b, body: c }); } },
    Session: { getScriptTimeZone: () => env.tz, getActiveUser: () => ({ getEmail: () => '' }) },
    DriveApp: {
      getFileById(id) { ouvrir(id); return {
        moveTo(folder) { env.parents[id] = folder; return this; }, setTrashed(t) { env.trashed[id] = t; },
        getParents() { const p = env.parents[id]; let done = !p; return { hasNext: () => !done, next: () => { done = true; return p; } }; },
      }; },
    },
    ContentService: { MimeType: { JSON: 'JSON', TEXT: 'TEXT' }, createTextOutput(text) { return { text, mime: 'TEXT', setMimeType(m) { this.mime = m; return this; } }; } },
    HtmlService: { createHtmlOutputFromFile: (n) => ({ html: n, setTitle() { return this; }, addMetaTag() { return this; }, setXFrameOptionsMode() { return this; } }), XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' } },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256', SHA_1: 'sha1', MD5: 'md5' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => Array.from(crypto.createHash(alg).update(String(s), 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)),
      base64Encode: (s) => Buffer.from(s, 'utf8').toString('base64'),
      base64DecodeWebSafe: (s) => Array.from(Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64')).map((b) => (b > 127 ? b - 256 : b)),
      newBlob: (bytes) => ({ getDataAsString: () => Buffer.from(bytes.map((b) => b & 255)).toString('utf8') }),
      formatDate(d, tz, fmt) {
        const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).forEach((x) => { p[x.type] = x.value; });
        return fmt.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second);
      },
      sleep() {},
    },
    Date: class extends Date { constructor(...a) { if (a.length) super(...a); else super(env.maintenant()); } static now() { return env.maintenant(); } },
  };
  g.Date.UTC = Date.UTC; g.Date.parse = Date.parse;
  env.globals = g;
  return env;
}

// État sérialisable (serveur local : les données survivent au redémarrage).
function exporter(env) {
  const books = {}; Object.keys(env.books).forEach((id) => { const b = env.books[id]; books[id] = { name: b.name, sheets: b.sheets.map((s) => ({ name: s.name, rows: s.rows, maxRows: s.maxRows })) }; });
  return JSON.stringify({ props: env.props, cache: env.cache, books, seq: env.seq, trashed: env.trashed });
}
function importer(env, json) {
  const d = JSON.parse(json); env.props = d.props; env.cache = d.cache; env.seq = d.seq; env.trashed = d.trashed || {}; env.books = {};
  Object.keys(d.books).forEach((id) => { const b = new env.Book(id, d.books[id].name); b.sheets = d.books[id].sheets.map((s) => { const sh = new (new env.Book('x', 'x').sheets[0].constructor)(b, s.name); sh.rows = s.rows; sh.maxRows = s.maxRows; return sh; }); env.books[id] = b; });
}
module.exports = { creerEnv, exporter, importer };
