'use strict';
const http = require('node:http');
const path = require('node:path');
const crypto = require('node:crypto');
const store = require('./lib/store');
const token = require('./lib/token');
const { analyze, toText, MAX_LINES } = require('./lib/lua/analyzer');
const { build } = require('./lib/lua/minify');
const steal = require('./lib/pages/steal');
const staticFiles = require('./lib/http/static');
const { isExecutor } = require('./lib/http/agent');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_BODY = 1024 * 1024;
const MAX_LINES = MAX_LINES || 3000;
const DISCORD = process.env.DISCORD_INVITE || 'https://discord.gg/ykHwgmQnD';
const SITE = (process.env.SITE_URL || '').replace(/\/+$/, '');

const buckets = new Map();

function limit(key, max, ms) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now > b.reset) {
    buckets.set(key, { n: 1, reset: now + ms });
    return true;
  }
  b.n++;
  return b.n <= max;
}

function ip(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return req.socket.remoteAddress || '0.0.0.0';
}

function base(req) {
  if (SITE) return SITE;
  const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  return proto + '://' + (req.headers.host || 'localhost:' + PORT);
}

function send(res, status, body, type, extra) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
  res.writeHead(status, Object.assign({
    'content-type': type || 'text/plain; charset=utf-8',
    'content-length': buf.length,
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'cache-control': 'no-store'
  }, extra || {}));
  if (res.req.method === 'HEAD') return res.end();
  res.end(buf);
}

function json(res, status, data) {
  send(res, status, JSON.stringify(data), 'application/json; charset=utf-8');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY) { reject(new Error('Cuerpo demasiado grande.')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseJson(raw) {
  try { return JSON.parse(raw || '{}'); } catch (e) { return null; }
}

function cleanName(name) {
  const base = String(name || 'script.lua').split(/[\\/]/).pop().trim();
  const safe = base.replace(/[^\w.\- ]+/g, '_').slice(0, 64) || 'script.lua';
  return /\.lua$/i.test(safe) ? safe : safe + '.lua';
}

function countLines(code) {
  return code.replace(/\r\n?/g, '\n').split('\n').length;
}

async function handleAnalyze(req, res) {
  if (!limit('a:' + ip(req), 40, 60000)) return json(res, 429, { ok: false, error: 'Demasiados análisis. Espera un minuto.' });
  const data = parseJson(await readBody(req));
  if (!data || typeof data.code !== 'string') return json(res, 400, { ok: false, error: 'Falta el campo code.' });
  const report = analyze(data.code);
  if (!report.ok) return json(res, 400, report);
  report.text = toText(report, data.name);
  return json(res, 200, report);
}

async function handlePublish(req, res) {
  if (!limit('p:' + ip(req), 12, 600000)) return json(res, 429, { ok: false, error: 'Límite de publicaciones alcanzado.' });
  const data = parseJson(await readBody(req));
  if (!data || typeof data.code !== 'string' || !data.code.trim()) return json(res, 400, { ok: false, error: 'El script está vacío.' });
  const lines = countLines(data.code);
  if (lines > MAX_LINES) return json(res, 400, { ok: false, error: 'Máximo ' + MAX_LINES + ' líneas.' });

  const report = analyze(data.code);
  if (report.ok && report.findings.some(f => f.severity === 'error' && /bloque-sin-cerrar|end-sin-abrir|falta-then|until-sin-repeat/.test(f.rule))) {
    return json(res, 422, { ok: false, error: 'La estructura Lua está rota. Corrige los errores marcados en rojo.', report });
  }

  const id = store.newId();
  const name = cleanName(data.name);
  const days = Number(data.days || 0);
  const expires = days > 0 ? Date.now() + days * 86400000 : 0;
  const maxUses = Math.max(0, Math.min(100000, Number(data.maxUses || 0)));
  const code = build({ code: data.code, name, id, discord: DISCORD });

  store.save({
    id,
    name,
    code,
    lines,
    size: Buffer.byteLength(code),
    created: Date.now(),
    expires,
    maxUses,
    uses: 0,
    bots: 0,
    humans: 0
  });

  const sig = token.sign(id, expires);
  const url = base(req) + '/s/' + id + (expires ? '?t=' + sig + '&e=' + expires : '?t=' + sig);
  const loader = 'local ok, err = pcall(function()\n    loadstring(game:HttpGet("' + url + '"))()\nend)\nif not ok then warn("[Vault] " .. tostring(err)) end';

  return json(res, 200, { ok: true, id, name, url, loader, lines, size: Buffer.byteLength(code), score: report.score || 0 });
}

function handleScript(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  const id = parts[1] || '';
  const doc = store.get(id);
  const ua = req.headers['user-agent'] || '';

  if (!doc) return send(res, 404, steal.page({ mode: 'missing', name: id, discord: DISCORD }), 'text/html; charset=utf-8');
  if (doc.expires && Date.now() > doc.expires) return send(res, 410, steal.page({ mode: 'expired', name: doc.name, discord: DISCORD }), 'text/html; charset=utf-8');
  if (doc.maxUses && doc.uses >= doc.maxUses) return send(res, 429, steal.page({ mode: 'expired', name: doc.name, discord: DISCORD }), 'text/html; charset=utf-8');

  const exp = doc.expires || Number(url.searchParams.get('e') || 0);
  const sig = url.searchParams.get('t') || '';
  if (doc.expires && !token.verify(doc.id, doc.expires, sig)) {
    return send(res, 403, steal.page({ mode: 'invalid', name: doc.name, discord: DISCORD }), 'text/html; charset=utf-8');
  }
  if (!doc.expires && sig && !token.verify(doc.id, Number(url.searchParams.get('e') || 0), sig)) {
    return send(res, 403, steal.page({ mode: 'invalid', name: doc.name, discord: DISCORD }), 'text/html; charset=utf-8');
  }

  if (!isExecutor(ua)) {
    doc.humans++;
    store.update(doc.id, { humans: doc.humans });
    const loader = 'loadstring(game:HttpGet("' + base(req) + '/s/' + doc.id + (sig ? '?t=' + sig + '&e=' + exp : '') + '"))()';
    return send(res, 200, steal.page({ mode: 'locked', name: doc.name, lines: doc.lines, size: doc.size, loader, discord: DISCORD }), 'text/html; charset=utf-8', { vary: 'User-Agent' });
  }

  doc.uses++;
  doc.bots++;
  store.update(doc.id, { uses: doc.uses, bots: doc.bots });

  return send(res, 200, doc.code, 'text/plain; charset=utf-8', {
    vary: 'User-Agent',
    'content-disposition': 'inline; filename="' + doc.name.replace(/"/g, '') + '"'
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://' + (req.headers.host || 'localhost'));
  const pathname = url.pathname;

  try {
    if (pathname === '/healthz') return send(res, 200, 'ok');

    if (pathname.startsWith('/api/')) {
      if (req.method === 'POST' && pathname === '/api/analyze') return await handleAnalyze(req, res);
      if (req.method === 'POST' && pathname === '/api/publish') return await handlePublish(req, res);
      return json(res, 404, { ok: false, error: 'Ruta no encontrada.' });
    }

    if (pathname.startsWith('/s/')) return handleScript(req, res, url);

    if (req.method === 'GET' || req.method === 'HEAD') {
      if (staticFiles.serve(req, res, pathname, pathname === '/' ? 'no-cache' : undefined)) return;
    }

    return send(res, 404, 'No encontrado', 'text/plain; charset=utf-8');
  } catch (err) {
    return json(res, 500, { ok: false, error: err.message || 'Error interno.' });
  }
});

store.ensure();
store.prune();
server.listen(PORT, HOST, () => {
  console.log('Vault Lua en ' + HOST + ':' + PORT);
});

process.on('SIGTERM', () => server.close(() => process.exit(0)));