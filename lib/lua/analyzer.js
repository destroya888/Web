'use strict';
const { lex } = require('./lexer');
const { RULES } = require('./rules');

const MAX_LINES = 3000;

function checkBalance(tokens) {
  const stack = [];
  const out = [];
  let awaitDo = false;
  const sig = tokens.filter(t => t.t === 'kw' || t.t === 'op');

  for (const tk of sig) {
    const v = tk.v;
    if (v === 'function') { stack.push({ k: 'function', line: tk.line }); awaitDo = false; continue; }
    if (v === 'if') { stack.push({ k: 'if', line: tk.line }); awaitDo = false; continue; }
    if (v === 'for' || v === 'while') { stack.push({ k: v, line: tk.line }); awaitDo = true; continue; }
    if (v === 'do') { if (awaitDo) { awaitDo = false; continue; } stack.push({ k: 'do', line: tk.line }); continue; }
    if (v === 'repeat') { stack.push({ k: 'repeat', line: tk.line }); awaitDo = false; continue; }
    if (v === 'then') { awaitDo = false; continue; }
    if (v === 'end') {
      const top = stack.pop();
      if (!top) out.push({ rule: 'end-sin-abrir', severity: 'error', line: tk.line, message: '`end` sin bloque abierto.', fix: 'Elimina este `end` o abre antes un `function`, `if` o `do`.' });
      continue;
    }
    if (v === 'until') {
      const top = stack.pop();
      if (!top || top.k !== 'repeat') out.push({ rule: 'until-sin-repeat', severity: 'error', line: tk.line, message: '`until` sin `repeat` correspondiente.', fix: 'repeat ... until condicion' });
    }
  }
  for (const open of stack) out.push({ rule: 'bloque-sin-cerrar', severity: 'error', line: open.line, message: 'Bloque `' + open.k + '` abierto y sin cerrar.', fix: 'Agrega `end` para cerrar el bloque de la línea ' + open.line + '.' });
  return out;
}

function missingThen(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    if (tk.t !== 'kw' || (tk.v !== 'if' && tk.v !== 'elseif')) continue;
    let found = false;
    for (let j = i + 1; j < Math.min(tokens.length, i + 300); j++) {
      const v = tokens[j].v;
      if (v === 'then') { found = true; break; }
      if (v === 'end' || v === 'do' || v === 'function') break;
    }
    if (!found) out.push({ rule: 'falta-then', severity: 'error', line: tk.line, message: '`if`/`elseif` sin `then`.', fix: 'if condicion then' });
  }
  return out;
}

const PURPOSE = [
  { id: 'menu', label: 'Menú / interfaz', words: [['ScreenGui', 6], ['TextButton', 4], ['Rayfield', 8], ['Fluent', 8], ['Orion', 8], ['Kavo', 8], ['WindUI', 8], ['Frame', 2]] },
  { id: 'aimbot', label: 'Aimbot / cámara', words: [['WorldToScreenPoint', 6], ['Camera', 3], ['Mouse', 3], ['LockOn', 5]] },
  { id: 'esp', label: 'ESP / visuales', words: [['Drawing.new', 7], ['BoxHandleAdornment', 6], ['Highlight', 5], ['BillboardGui', 5]] },
  { id: 'farm', label: 'Auto-farm', words: [['FireServer', 5], ['ClickDetector', 5], ['ProximityPrompt', 5]] },
  { id: 'teleport', label: 'Teletransporte', words: [['CFrame.new', 3], ['Teleport', 5], ['HumanoidRootPart', 2]] },
  { id: 'admin', label: 'Hooks / admin', words: [['hookfunction', 6], ['getrawmetatable', 5], ['setreadonly', 4], ['getgenv', 3]] },
  { id: 'loader', label: 'Cargador remoto', words: [['HttpGet', 6], ['loadstring', 5]] }
];

const API_NOTES = [
  [/Visible/, 'alterna visibilidad sin guardar estado previo'],
  [/Destroy/, 'destruye la interfaz'],
  [/FireServer/, 'dispara un RemoteEvent al servidor'],
  [/CFrame/, 'mueve al personaje por CFrame'],
  [/TweenService|TweenInfo/, 'anima con TweenService'],
  [/HttpGet|loadstring/, 'descarga y ejecuta código externo'],
  [/pcall/, 'envuelve la operación en pcall'],
  [/task\.wait|task\.spawn|task\.delay/, 'usa hilos con yield'],
  [/Drawing\.new/, 'crea objetos de dibujo'],
  [/UserInputService/, 'escucha input del usuario']
];

function detectPurpose(low) {
  let best = null;
  for (const p of PURPOSE) {
    let score = 0;
    for (const [w, weight] of p.words) {
      const hits = low.split(w.toLowerCase()).length - 1;
      score += Math.min(hits, 6) * weight;
    }
    if (!best || score > best.score) best = { id: p.id, label: p.label, score };
  }
  if (!best || best.score < 6) return { id: 'generico', label: 'Utilidad general', confidence: 0 };
  return { id: best.id, label: best.label, confidence: Math.min(99, Math.round(best.score / 1.4)) };
}

function describeFunctions(tokens, lines) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    if (tk.t !== 'kw' || tk.v !== 'function') continue;
    let name = 'anónima';
    const a = tokens[i + 1];
    const b = tokens[i + 2];
    if (a && a.t === 'name') name = b && b.v === '.' ? a.v + '.' + (tokens[i + 3] ? tokens[i + 3].v : '') : a.v;
    let depth = 1;
    let j = i + 1;
    for (; j < tokens.length; j++) {
      if (tokens[j].v === 'function' || tokens[j].v === 'if' || tokens[j].v === 'do' || tokens[j].v === 'for' || tokens[j].v === 'while') depth++;
      else if (tokens[j].v === 'end') { depth--; if (depth === 0) break; }
    }
    const body = lines.slice(tk.line - 1, tokens[j] ? tokens[j].line : tk.line).join('\n');
    const notes = [];
    for (const [re, note] of API_NOTES) if (re.test(body)) notes.push(note);
    let verdict = 'sin APIs críticas detectadas, revisa que el retorno sea consistente';
    if (notes.length) verdict = notes.join('; ');
    if (/Visible/.test(body) && !/task\.wait/.test(body) && !/if\b/.test(body)) verdict += ' — el toggle no valida estado ni espera, puede desincronizarse';
    if (body.split('\n').length > 60) verdict += ' — función muy larga, divídela';
    out.push({ line: tk.line, name, verdict });
    if (out.length >= 40) break;
  }
  return out;
}

function analyze(code) {
  const clean = code.replace(/\r\n?/g, '\n');
  const lines = clean.split('\n');
  if (!clean.trim()) return { ok: false, error: 'Pega o sube un script primero.' };
  if (lines.length > MAX_LINES) return { ok: false, error: 'El límite es de ' + MAX_LINES + ' líneas (recibidas: ' + lines.length + ').' };

  const tokens = lex(clean);
  const findings = [...checkBalance(tokens), ...missingThen(tokens)];
  const has = re => re.test(clean);
  const ctx = { lines, i: 0, has, total: lines.length };

  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    ctx.i = i;
    for (const rule of RULES) {
      if (findings.length > 90) break;
      if (rule.test(lines[i], ctx)) {
        findings.push({ rule: rule.id, severity: rule.severity, line: i + 1, message: rule.message, fix: rule.fix, snippet: lines[i].trim().slice(0, 150) });
      }
    }
  }

  const good = [];
  if (has(/pcall/)) good.push({ line: 0, message: 'Usa `pcall`: los fallos no matan el script.' });
  if (has(/task\.wait/)) good.push({ line: 0, message: 'Usa `task.wait`: los bucles respiran.' });
  if (has(/GetService/)) good.push({ line: 0, message: 'Resuelve servicios con `GetService`.' });
  if (has(/WaitForChild/)) good.push({ line: 0, message: 'Espera instancias con `WaitForChild`.' });
  if (has(/getgenv/)) good.push({ line: 0, message: 'Aísla estado con `getgenv`.' });
  if (has(/Disconnect|:Destroy\(\)/)) good.push({ line: 0, message: 'Limpia conexiones e interfaz.' });

  findings.sort((a, b) => a.line - b.line || (a.severity === 'error' ? -1 : 1));
  const errors = findings.filter(f => f.severity === 'error').length;
  const warns = findings.filter(f => f.severity === 'warn').length;
  const infos = findings.filter(f => f.severity === 'info').length;

  let score = 100 - errors * 11 - warns * 3.2 - infos * 0.7;
  score = Math.max(0, Math.min(100, Math.round(score)));
  const verdict = score >= 90 ? 'Listo para publicar' : score >= 72 ? 'Publicable con detalles' : score >= 50 ? 'Necesita correcciones' : 'Revísalo antes de publicar';

  const services = [...new Set([...clean.matchAll(/GetService\(\s*["']([A-Za-z]+)["']/g)].map(m => m[1]))];
  const urls = [...new Set([...clean.matchAll(/https?:\/\/[^\s"')\]]+/g)].map(m => m[0]))].slice(0, 8);
  const purpose = detectPurpose(clean.toLowerCase());

  return {
    ok: true,
    score,
    verdict,
    purpose,
    stats: {
      lines: lines.length,
      chars: clean.length,
      functions: tokens.filter(t => t.t === 'kw' && t.v === 'function').length,
      connections: (clean.match(/:Connect\(/g) || []).length,
      loops: (clean.match(/\b(for|while|repeat)\b/g) || []).length,
      services,
      urls
    },
    findings: findings.slice(0, 90),
    good,
    functions: describeFunctions(tokens, lines)
  };
}

function toText(report, name) {
  const out = [];
  out.push('Informe: ' + (name || 'script.lua'));
  out.push('Puntaje: ' + report.score + '/100 — ' + report.verdict);
  out.push('Propósito detectado: ' + report.purpose.label);
  out.push('');
  for (const f of report.findings) {
    out.push('[' + f.severity.toUpperCase() + '] línea ' + f.line + ': ' + f.message);
    if (f.snippet) out.push('    actual: ' + f.snippet);
    if (f.fix) out.push('    arreglo: ' + f.fix.replace(/\n/g, '\n             '));
  }
  return out.join('\n');
}

module.exports = { analyze, toText, MAX_LINES };