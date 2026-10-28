// Serveur local : sert le site (web/) et l'API (/api) avec le même code que Apps Script (simulation de Google).
// Les données sont gardées dans dev/data/state.json ; la première fois, une démonstration est créée.   Usage : node dev/server.js
// Utilisable aussi comme module : demarrer({ port, data, reinit }) -> { serveur, app, arreter }   (essais, captures du kit commercial)
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./load');
const { exporter, importer } = require('./mock');
const { seed, DEMO } = require('./seed');

const WEB = path.join(__dirname, '..', 'web');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
function lire(req) { return new Promise((ok) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c).toString('utf8'))); }); }

function demarrer(opts) {
  opts = opts || {}; const port = Number(opts.port || process.env.BOUTIKA_PORT || process.env.PORT || 8787);
  const data = opts.data || process.env.BOUTIKA_DATA || path.join(__dirname, 'data'); const state = path.join(data, 'state.json');
  const app = loadApp(); fs.mkdirSync(data, { recursive: true });
  if (fs.existsSync(state) && !opts.reinit && !process.env.BOUTIKA_RESET) importer(app.env, fs.readFileSync(state, 'utf8'));
  else { seed(app); fs.writeFileSync(state, exporter(app.env)); if (!opts.silencieux) console.log('Démonstration créée.'); }
  let dirty = false; const minuteur = setInterval(() => { if (dirty) { dirty = false; fs.writeFileSync(state, exporter(app.env)); } }, 1500); minuteur.unref();
  const serveur = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api') {
      res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
      const out = req.method === 'POST' ? app.ctx.doPost({ postData: { contents: await lire(req) } }).text : app.ctx.doGet({ parameter: Object.fromEntries(url.searchParams) }).text;
      dirty = true; res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(out);
    }
    const f = path.normalize(path.join(WEB, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
    if (!f.startsWith(WEB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('Introuvable'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(res);
  });
  return new Promise((ok) => serveur.listen(port, () => ok({ serveur, app, port, arreter: () => new Promise((fin) => { clearInterval(minuteur); serveur.close(fin); }) })));
}
module.exports = { demarrer };
if (require.main === module) {
  demarrer().then((s) => {
    console.log(`Boutika : http://localhost:${s.port}`);
    console.log(`  Éditeur (compte suprême) : code ADMIN · ${DEMO.editeur.email} · ${DEMO.editeur.mot_de_passe}`);
    console.log(`  Boutiques de démo        : KIOSQUE, BELLE, MARCHE · gerant@<code en minuscules>.dz · ${DEMO.mot_de_passe_boutiques}`);
  });
}
