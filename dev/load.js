// Charge le serveur (serveur/*.gs) dans un contexte Node avec la simulation Google : mêmes fichiers que dans Apps Script.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { creerEnv } = require('./mock');

const DOSSIER = path.join(__dirname, '..', 'serveur');
// Ordre de chargement (Apps Script charge tous les fichiers dans un même espace global).
const ORDRE = ['Config', 'Util', 'Store', 'Params', 'Agents', 'Mail', 'Auth', 'Tenants', 'Prospects', 'Setup', 'Catalogue', 'Stock', 'Ventes', 'Livraison', 'Clientele', 'Achats', 'Depenses', 'Rapports', 'Changelog', 'Main'];

function loadApp() {
  const env = creerEnv();
  const ctx = vm.createContext(Object.assign({ console }, env.globals));
  ORDRE.forEach((nom) => {
    const f = path.join(DOSSIER, nom + '.gs');
    if (fs.existsSync(f)) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: nom + '.gs' });
  });
  // Appel d'une entrée du serveur comme le ferait google.script.run : (jeton, fonction, arguments…) -> { ok, data } | { ok:false, error, code }
  const call = (token, fn, ...args) => JSON.parse(JSON.stringify(ctx.rpc(token, fn, args)));
  const run = (code) => vm.runInContext(code, ctx);
  return { ctx, env, call, run };
}
module.exports = { loadApp };
