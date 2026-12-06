'use strict';

const KW = new Set('and break do else elseif end false for function goto if in local nil not or repeat return then true until while continue'.split(' '));
const OPS2 = new Set(['..', '==', '~=', '<=', '>=', '//', '<<', '>>', '::']);

function lex(src) {
  const out = [];
  let i = 0;
  let line = 1;
  const n = src.length;
  const push = (t, v, l) => out.push({ t, v, line: l });

  while (i < n) {
    const c = src[i];
    if (c === '\n') { push('nl', '\n', line); line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }

    if (c === '-' && src[i + 1] === '-') {
      const start = line;
      const long = src.slice(i + 2).match(/^\[(=*)\[/);
      if (long) {
        const close = ']' + long[1] + ']';
        const end = src.indexOf(close, i + 2 + long[0].length);
        const stop = end === -1 ? n : end + close.length;
        const body = src.slice(i, stop);
        for (const ch of body) if (ch === '\n') line++;
        push('cmt', body, start);
        i = stop;
        continue;
      }
      let end = src.indexOf('\n', i);
      if (end === -1) end = n;
      push('cmt', src.slice(i, end), start);
      i = end;
      continue;
    }

    const longStr = c === '[' ? src.slice(i).match(/^\[(=*)\[/) : null;
    if (longStr) {
      const start = line;
      const close = ']' + longStr[1] + ']';
      const end = src.indexOf(close, i + longStr[0].length);
      const stop = end === -1 ? n : end + close.length;
      const body = src.slice(i, stop);
      for (const ch of body) if (ch === '\n') line++;
      push('str', body, start);
      i = stop;
      continue;
    }

    if (c === '"' || c === "'") {
      const start = line;
      let j = i + 1;
      let buf = c;
      while (j < n) {
        const d = src[j];
        if (d === '\\') { buf += d + (src[j + 1] || ''); j += 2; continue; }
        buf += d;
        j++;
        if (d === '\n') line++;
        if (d === c) break;
      }
      push('str', buf, start);
      i = j;
      continue;
    }

    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i;
      while (j < n) {
        const d = src[j];
        if (d === '.' && src[j + 1] === '.') break;
        if (!/[0-9a-zA-Z_.]/.test(d)) {
          if ((d === '+' || d === '-') && /[eEpP]/.test(src[j - 1] || '')) { j++; continue; }
          break;
        }
        j++;
      }
      push('num', src.slice(i, j), line);
      i = j;
      continue;
    }

    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
      const w = src.slice(i, j);
      push(KW.has(w) ? 'kw' : 'name', w, line);
      i = j;
      continue;
    }

    if (src.startsWith('...', i)) { push('op', '...', line); i += 3; continue; }
    const two = src.slice(i, i + 2);
    if (OPS2.has(two)) { push('op', two, line); i += 2; continue; }
    push('op', c, line);
    i++;
  }
  return out;
}

function stripComments(tokens) {
  return tokens.filter(t => t.t !== 'cmt');
}

module.exports = { lex, stripComments, KW };