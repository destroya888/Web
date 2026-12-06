'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DIR = path.join(__dirname, '..', 'data', 'scripts');

function ensure() {
  fs.mkdirSync(DIR, { recursive: true });
}

function newId() {
  return crypto.randomBytes(6).toString('hex');
}

function file(id) {
  if (!/^[a-f0-9]{6,32}$/.test(id)) return null;
  return path.join(DIR, id + '.json');
}

function save(doc) {
  ensure();
  const target = file(doc.id);
  const tmp = target + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(doc));
  fs.renameSync(tmp, target);
  return doc;
}

function get(id) {
  const p = file(id);
  if (!p) return null;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    return null;
  }
}

function update(id, patch) {
  const doc = get(id);
  if (!doc) return null;
  Object.assign(doc, patch);
  return save(doc);
}

function prune() {
  ensure();
  const now = Date.now();
  for (const name of fs.readdirSync(DIR)) {
    if (!name.endsWith('.json')) continue;
    const p = path.join(DIR, name);
    try {
      const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (doc.expires && doc.expires < now) fs.unlinkSync(p);
    } catch (e) {
      try { fs.unlinkSync(p); } catch (err) {}
    }
  }
}

module.exports = { ensure, newId, save, get, update, prune };