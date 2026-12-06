'use strict';

const $ = (sel, root) => (root || document).querySelector(sel);
const codeEl = $('#code');
const gutter = $('#gutter');
const counter = $('#counter');
const toastEl = $('#toast');
const reportEl = $('#reporte');
const resultEl = $('#result');
const DRAFT = 'vault.draft.v1';
const LIMIT = 3000;

let toastTimer = null;

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2400);
}

function lines() {
  return codeEl.value.replace(/\r\n?/g, '\n').split('\n');
}

function syncGutter() {
  const total = lines().length;
  const nums = [];
  for (let i = 1; i <= total; i++) nums.push(i);
  gutter.textContent = nums.join('\n');
  gutter.scrollTop = codeEl.scrollTop;
  counter.textContent = total + ' / ' + LIMIT;
  counter.classList.toggle('over', total > LIMIT);
}

function saveDraft() {
  try {
    localStorage.setItem(DRAFT, JSON.stringify({ code: codeEl.value, name: $('#name').value }));
  } catch (e) {}
}

let saveTimer = null;
function queueSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDraft, 500);
}

async function copy(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMsg || 'Copiado');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast(okMsg || 'Copiado');
  }
}

function loadFile(file) {
  if (!file) return;
  if (file.size > 1024 * 1024) return toast('Archivo mayor a 1 MB');
  const reader = new FileReader();
  reader.onload = () => {
    codeEl.value = String(reader.result || '');
    if (!$('#name').value) $('#name').value = file.name.replace(/\.[^.]+$/, '') + '.lua';
    syncGutter();
    saveDraft();
    toast('Archivo cargado: ' + file.name);
    codeEl.scrollTop = 0;
  };
  reader.readAsText(file);
}

$('#file').addEventListener('change', e => loadFile(e.target.files[0]));

const drop = $('#drop');
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('on'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('on'); }));
drop.addEventListener('drop', e => loadFile(e.dataTransfer.files[0]));

codeEl.addEventListener('input', () => { syncGutter(); queueSave(); });
codeEl.addEventListener('scroll', () => { gutter.scrollTop = codeEl.scrollTop; });
codeEl.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  e.preventDefault();
  const s = codeEl.selectionStart;
  const t = codeEl.selectionEnd;
  codeEl.value = codeEl.value.slice(0, s) + '    ' + codeEl.value.slice(t);
  codeEl.selectionStart = codeEl.selectionEnd = s + 4;
  syncGutter();
});

$('#name').addEventListener('input', queueSave);

const EXAMPLE = [
  'local Players = game.Players',
  'local plr = Players.LocalPlayer',
  '',
  'local gui = Instance.new("ScreenGui")',
  'gui.Name = "MenuRoto"',
  '',
  'local frame = Instance.new("Frame")',
  'frame.Size = UDim2.new(0, 320, 0, 260)',
  'frame.Position = UDim2.new(0, 40, 0, 40)',
  'frame.BackgroundColor3 = Color3.fromRGB(18, 22, 30)',
  'frame.Parent = gui',
  '',
  'local boton = Instance.new("TextButton")',
  'boton.Text = "Activar"',
  'boton.Size = UDim2.new(0, 200, 0, 44)',
  'boton.Parent = frame',
  'boton.MouseButton1Click',
  '',
  'local activo = false',
  '',
  'function toggle()',
  '    activo = true',
  '    frame.Visible = true',
  'end',
  '',
  'spawn(function()',
  '    while true do',
  '        if activo then',
  '            plr.Character.Humanoid.WalkSpeed = 60',
  '        end',
  '    end',
  'end)',
  '',
  'local ok, res = pcall(function()',
  '    return game:HttpGet("http://miapi.com/config")',
  'end)',
  '',
  'wait(2)',
  'print("cargado")'
].join('\n');

$('#example').addEventListener('click', () => {
  codeEl.value = EXAMPLE;
  $('#name').value = 'menu-roto.lua';
  syncGutter();
  saveDraft();
  toast('Ejemplo cargado');
});

$('#clear').addEventListener('click', () => {
  codeEl.value = '';
  syncGutter();
  saveDraft();
  reportEl.hidden = true;
  resultEl.hidden = true;
  toast('Editor limpio');
});

function chip(kind, label) {
  const el = document.createElement('span');
  el.className = 'chip ' + kind;
  el.textContent = label;
  return el;
}

function render(report) {
  $('#score').textContent = report.score;
  $('#ring').style.setProperty('--p', report.score);
  $('#verdict').textContent = report.verdict;
  $('#purpose').textContent = 'Propósito: ' + report.purpose.label + (report.purpose.confidence ? ' (' + report.purpose.confidence + '% confianza)' : '');
  $('#meta').textContent = report.stats.lines + ' líneas · ' + report.stats.functions + ' funciones · ' + report.stats.connections + ' conexiones · ' + report.stats.loops + ' bucles';

  const chips = $('#chips');
  chips.textContent = '';
  const errors = report.findings.filter(f => f.severity === 'error').length;
  const warns = report.findings.filter(f => f.severity === 'warn').length;
  const infos = report.findings.filter(f => f.severity === 'info').length;
  if (errors) chips.appendChild(chip('error', errors + ' errores'));
  if (warns) chips.appendChild(chip('warn', warns + ' avisos'));
  if (infos) chips.appendChild(chip('info', infos + ' mejoras'));
  if (!errors && !warns) chips.appendChild(chip('ok', 'sin bloqueos'));

  const list = $('#findings');
  list.textContent = '';
  for (const f of report.findings) {
    const item = document.createElement('div');
    item.className = 'item ' + f.severity;
    const top = document.createElement('div');
    top.className = 'item-top';
    top.innerHTML = '<b>Línea ' + f.line + '</b><span>' + f.severity + '</span>';
    const p = document.createElement('p');
    p.textContent = f.message;
    item.append(top, p);
    if (f.snippet) {
      const c = document.createElement('code');
      c.textContent = f.snippet;
      item.appendChild(c);
    }
    if (f.fix) {
      const pre = document.createElement('pre');
      pre.textContent = f.fix;
      item.appendChild(pre);
    }
    list.appendChild(item);
  }

  const good = $('#good');
  good.textContent = '';
  for (const g of report.good) {
    const p = document.createElement('p');
    p.textContent = g.message;
    good.appendChild(p);
  }

  const funcs = $('#funcs');
  const funcList = $('#funcList');
  funcList.textContent = '';
  if (report.functions.length) {
    funcs.hidden = false;
    for (const fn of report.functions) {
      const p = document.createElement('p');
      p.innerHTML = '<b>línea ' + fn.line + ' · ' + fn.name + '</b><br>';
      p.appendChild(document.createTextNode(fn.verdict));
      funcList.appendChild(p);
    }
  } else {
    funcs.hidden = true;
  }

  reportEl.hidden = false;
  reportEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('#analyze').addEventListener('click', async () => {
  const code = codeEl.value;
  if (!code.trim()) return toast('Sube o pega un script');
  if (lines().length > LIMIT) return toast('Máximo ' + LIMIT + ' líneas');
  const btn = $('#analyze');
  btn.disabled = true;
  btn.textContent = 'Analizando...';
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, name: $('#name').value })
    });
    const data = await res.json();
    if (!data.ok) return toast(data.error || 'No se pudo analizar');
    render(data);
    toast('Análisis listo');
  } catch (e) {
    toast('Fallo de red');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Analizar código';
  }
});

$('#copyReport').addEventListener('click', () => {
  const rows = [];
  rows.push('Informe: ' + ($('#name').value || 'script.lua'));
  rows.push('Puntaje: ' + $('#score').textContent + '/100');
  rows.push('');
  document.querySelectorAll('#findings .item').forEach(item => {
    const line = item.querySelector('.item-top b');
    const msg = item.querySelector('p');
    const fix = item.querySelector('pre');
    rows.push('[' + item.className.replace('item ', '').toUpperCase() + '] ' + (line ? line.textContent : '') + ': ' + (msg ? msg.textContent : ''));
    if (fix) rows.push('    arreglo: ' + fix.textContent.replace(/\n/g, '\n             '));
  });
  copy(rows.join('\n'), 'Errores copiados');
});

$('#publish').addEventListener('click', async () => {
  const code = codeEl.value;
  if (!code.trim()) return toast('No hay script para publicar');
  if (lines().length > LIMIT) return toast('Máximo ' + LIMIT + ' líneas');
  const btn = $('#publish');
  btn.disabled = true;
  btn.textContent = 'Publicando...';
  try {
    const res = await fetch('/api/publish', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        code,
        name: $('#name').value,
        days: Number($('#days').value),
        maxUses: Number($('#maxUses').value)
      })
    });
    const data = await res.json();
    if (!data.ok) {
      toast(data.error || 'No se pudo publicar');
      if (data.report) render(data.report);
      return;
    }
    $('#link').textContent = data.url;
    $('#loader').textContent = data.loader;
    $('#preview').src = data.url;
    resultEl.hidden = false;
    resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast('Enlace protegido generado');
  } catch (e) {
    toast('Fallo de red');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Publicar con protección';
  }
});

$('#copyLink').addEventListener('click', () => copy($('#link').textContent, 'Enlace copiado'));
$('#copyLoader').addEventListener('click', () => copy($('#loader').textContent, 'Cargador copiado'));
$('#openPreview').addEventListener('click', () => {
  const url = $('#link').textContent;
  if (url) window.open(url, '_blank', 'noopener');
});

try {
  const draft = JSON.parse(localStorage.getItem(DRAFT) || '{}');
  if (draft.code) codeEl.value = draft.code;
  if (draft.name) $('#name').value = draft.name;
} catch (e) {}

syncGutter();