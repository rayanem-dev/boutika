const assert = require('node:assert');
const { loadApp } = require('../dev/load');
function creer() {
  const app = loadApp(); const { call, run } = app;
  const ok = (r) => { assert.strictEqual(r.ok, true, JSON.stringify(r)); return r.data; };
  const fail = (r, msg) => { assert.strictEqual(r.ok, false, 'devait échouer : ' + JSON.stringify(r).slice(0, 200)); if (msg) assert.match(r.error, msg); return r; };
  const b64 = (o) => Buffer.from(JSON.stringify(o), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const get = (parameter) => JSON.parse(app.ctx.doGet({ parameter }).text);
  return Object.assign(app, { ok, fail, b64, get, call, run });
}
module.exports = { creer };
