'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const SECRET_FILE = path.join(__dirname, '..', 'data', '.secret');

function loadSecret() {
  const env = process.env.SIGNING_SECRET;
  if (env && env.length >= 16) return env;
  try {
    const disk = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    if (disk.length >= 32) return disk;
  } catch (e) {}
  const made = crypto.randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(path.dirname(SECRET_FILE), { recursive: true });
    fs.writeFileSync(SECRET_FILE, made, { mode: 0o600 });
  } catch (e) {}
  return made;
}

const SECRET = loadSecret();

function sign(id, exp) {
  return crypto.createHmac('sha256', SECRET).update(id + '.' + exp).digest('base64url').slice(0, 24);
}

function verify(id, exp, token) {
  const e = Number(exp);
  if (!token || !Number.isFinite(e) || e < 0) return false;
  if (e && Date.now() > e) return false;
  const a = Buffer.from(sign(id, e));
  const b = Buffer.from(String(token));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { sign, verify };