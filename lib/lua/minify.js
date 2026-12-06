'use strict';
const { lex } = require('./lexer');

const PREFIX = 'local c=string.char local u=unpack or table.unpack local function S(t)return c(u(t))end ';

const ESCAPES = { n: 10, t: 9, r: 13, a: 7, b: 8, f: 12, v: 11, '\\': 92, '"': 34, "'": 39, '\n': 10 };

function bytesOf(body) {
  const out = [];
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch !== '\\') { out.push(...Buffer.from(ch, 'utf8')); continue; }
    const nx = body[i + 1];
    if (nx === undefined) { out.push(92); break; }
    if (nx in ESCAPES) { out.push(ESCAPES[nx]); i++; continue; }
    if (nx === 'x') {
      const hex = body.slice(i + 2, i + 4);
      if (/^[0-9a-fA-F]{2}$/.test(hex)) { out.push(parseInt(hex, 16)); i += 3; continue; }
      out.push(120); i++; continue;
    }
    if (/[0-9]/.test(nx)) {
      let d = '';
      let k = i + 1;
      while (k < body.length && d.length < 3 && /[0-9]/.test(body[k])) d += body[k++];
      out.push(parseInt(d, 10) % 256);
      i = k - 1;
      continue;
    }
    if (nx === 'z') { i++; continue; }
    out.push(...Buffer.from(nx, 'utf8'));
    i++;
  }
  return out;
}

function encodeString(tok) {
  const raw = tok.v;
  if (raw[0] === '[') return raw;
  const body = raw.slice(1, -1);
  if (body.length > 48) return raw;
  const bytes = bytesOf(body);
  if (!bytes.length) return '""';
  return 'S{' + bytes.join(',') + '}';
}

function wordish(t) {
  return t.t === 'name' || t.t === 'num' || t.t === 'kw';
}

function needsSpace(p, c) {
  if (!p) return false;
  if (wordish(p) && wordish(c)) return true;
  if (p.v === '-' && c.v === '-') return true;
  if (p.v === '..' && (c.v === '...' || c.v === '.' || c.t === 'num')) return true;
  if ((p.t === 'num' || p.v === '.') && c.v === '..') return true;
  if (p.v === '[' && (c.v === '[' || c.v === '=')) return true;
  if (p.v === ':' && c.v === ':') return true;
  if (p.t === 'str' && (wordish(c) || c.v === '...')) return true;
  if (c.t === 'str' && (wordish(p) || p.v === '...')) return true;
  return false;
}

function minify(src) {
  const tokens = lex(src).filter(t => t.t !== 'cmt' && t.t !== 'nl');
  let out = '';
  let prev = null;
  for (const tok of tokens) {
    const value = tok.t === 'str' ? encodeString(tok) : tok.v;
    if (needsSpace(prev, tok)) out += ' ';
    out += value;
    prev = tok;
  }
  return out;
}

function build({ code, name, id, discord }) {
  const body = minify(code);
  const header = '--[[ ' + String(name || 'script.lua').replace(/[\[\]]/g, '') + ' | ' + id + ' | discord.gg/ykHwgmQnD ]] ';
  const guard = 'if not game then return end ';
  return header + PREFIX + guard + body;
}

module.exports = { minify, build };