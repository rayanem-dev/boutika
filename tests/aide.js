// Outils communs des tests du serveur. Deux versions du serveur, un même jeu de tests :
//   (par défaut)             Apps Script, exécuté dans Node sur la simulation de Google ;
//   BOUTIKA_BACKEND=php      version PHP / base de données (SQLite ici ; MySQL / MariaDB avec BOUTIKA_DSN, BOUTIKA_DB_*), pilotée par php/bin/ctl.php.
const assert = require('node:assert');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const { execFileSync } = require('node:child_process');

function outils(app) {
  const ok = (r) => { assert.strictEqual(r.ok, true, JSON.stringify(r)); return r.data; };
  const fail = (r, msg) => { assert.strictEqual(r.ok, false, 'devait échouer : ' + JSON.stringify(r).slice(0, 200)); if (msg) assert.match(r.error, msg); return r; };
  const b64 = (o) => Buffer.from(JSON.stringify(o), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return Object.assign(app, { ok, fail, b64 });
}

function creerAppsScript() {
  const { loadApp } = require('../dev/load');
  const app = loadApp(); const { call, run, env } = app;
  return outils(Object.assign(app, {
    backend: 'appsscript',
    get: (parameter) => JSON.parse(app.ctx.doGet({ parameter }).text),
    install: (email, mdp, nom) => run(`Setup.install(${JSON.stringify(email)}, ${JSON.stringify(mdp)}, ${JSON.stringify(nom)})`),
    setParams: (o) => run(`Params.set(${JSON.stringify(o)})`),
    setProp: (k, v) => { env.props[k] = v; },
    clearLimits: () => { Object.keys(env.cache).forEach((k) => delete env.cache[k]); },
    mails: () => env.mails, clearMails: () => { env.mails.length = 0; },
    version: () => run('CFG.VERSION'), call,
  }));
}

function creerPhp() {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'boutika-php-'));
  const cfg = process.env.BOUTIKA_DSN
    ? { dsn: process.env.BOUTIKA_DSN, db_user: process.env.BOUTIKA_DB_USER || '', db_pass: process.env.BOUTIKA_DB_PASS || '', db_prefix: 't' + Date.now().toString(36) + '_' }
    : { dsn: 'sqlite:' + path.join(dossier, 'test.sqlite'), db_prefix: 'bk_' };
  Object.assign(cfg, { mail_log: path.join(dossier, 'mails.jsonl'), mail_disabled: true, timezone: 'Africa/Algiers', data_dir: path.join(dossier, 'data'), base_url: 'https://boutika.test' });
  const fichier = path.join(dossier, 'config.php'); fs.writeFileSync(fichier, '<?php return ' + phpExport(cfg) + ';\n');
  const ctl = (req) => JSON.parse(execFileSync('php', [path.join(__dirname, '..', 'php', 'bin', 'ctl.php')], { input: JSON.stringify(req), env: Object.assign({}, process.env, { BOUTIKA_CONFIG: fichier }), maxBuffer: 64 * 1024 * 1024 }).toString());
  const app = {
    backend: 'php', dossier, ctl,
    call: (token, fn, ...args) => ctl({ op: 'rpc', token, fn, args }),
    get: (q) => ctl({ op: 'get', q }),
    depotProspect: (fiche) => ctl({ op: 'prospectSeed', fiche }),   // le dépôt public n'existe plus côté PHP : on passe par le code serveur
    install: (email, password, nom) => ctl({ op: 'install', email, password, nom }),
    setParams: (params) => ctl({ op: 'setParams', params }), setProp: (k, v) => ctl({ op: 'setProp', k, v }),
    clearLimits: () => ctl({ op: 'clearLimits' }), mails: () => ctl({ op: 'mails' }), clearMails: () => ctl({ op: 'clearMails' }),
    version: () => /VERSION = '([\d.]+)'/.exec(fs.readFileSync(path.join(__dirname, '..', 'php', 'src', 'Cfg.php'), 'utf8'))[1],
  };
  return outils(app);
}
function phpExport(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'string') return "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return '[' + Object.keys(v).map((k) => phpExport(k) + ' => ' + phpExport(v[k])).join(', ') + ']';
}
function creer() { return process.env.BOUTIKA_BACKEND === 'php' ? creerPhp() : creerAppsScript(); }
module.exports = { creer };
