(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const cfg = window.DX || {};
  const CAP = cfg.LIMITE_TOTAL || 209715200;
  const MAX = cfg.LIMITE_ARCHIVO || 524288;
  const TOPE = cfg.LIMITE_ENLACES || 600;
  const KKEY = 'dx.key';
  const KDB = 'dx.pastes';
  const file = location.pathname.split('/').pop() || 'index.html';

  const PAGES = [
    { href: 'index.html', ico: '⌂', label: 'Inicio', note: 'Qué es Destroya' },
    { href: 'pastes.html', ico: '⌸', label: 'Pastes', note: 'Requiere clave' },
    { href: 'subir.html', ico: '↑', label: 'Subir y ofuscar', note: 'Archivo, texto y enlaces' }
  ];

  const hdr = $('#hdr');
  if (hdr) {
    hdr.innerHTML =
      '<button class="fab" id="fab" aria-expanded="false" aria-controls="menu" aria-label="Abrir menú">' +
      '<img src="assets/icon.svg" alt="" width="44" height="44" decoding="async"></button>' +
      '<a class="brand" href="index.html"><b></b>DESTROYA</a>' +
      '<span class="live"><i></i>operativo</span>';
  }

  const menu = $('#menu');
  if (menu) {
    menu.innerHTML =
      '<div class="mtop"><span>Menú</span><button class="mx" id="mx" aria-label="Cerrar">✕</button></div>' +
      '<p class="mlabel">Navegación</p><nav>' +
      PAGES.map(p => `<a href="${p.href}"${p.href === file ? ' class="on" aria-current="page"' : ''}>` +
        `<i>${p.ico}</i><span>${p.label}<small>${p.note}</small></span></a>`).join('') +
      '</nav><p class="mlabel">Comunidad</p><nav>' +
      '<a href="https://discord.gg/TZn6BdUgj" target="_blank" rel="noopener">' +
      '<i>◈</i><span>Discord<small>Acceso y soporte</small></span></a></nav>' +
      '<p class="mfoot">Destroya Hub · v6</p>';

    const scrim = $('#scrim'), fab = $('#fab'), mx = $('#mx');
    let prev = null;

    const set = v => {
      menu.classList.toggle('open', v);
      scrim.classList.toggle('on', v);
      document.body.style.overflow = v ? 'hidden' : '';
      fab.setAttribute('aria-expanded', String(v));
      if (v) { prev = document.activeElement; mx.focus(); }
      else if (prev) prev.focus();
    };

    fab.addEventListener('click', () => set(!menu.classList.contains('open')));
    mx.addEventListener('click', () => set(false));
    scrim.addEventListener('click', () => set(false));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.classList.contains('open')) set(false);
      if (e.key === 'Tab' && menu.classList.contains('open')) {
        const f = [...menu.querySelectorAll('a,button')];
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => set(false)));
  }

  let tt;
  window.toast = m => {
    let el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = m;
    el.classList.add('on');
    clearTimeout(tt);
    tt = setTimeout(() => el.classList.remove('on'), 1800);
  };

  window.copy = async t => {
    try { await navigator.clipboard.writeText(t); }
    catch {
      const a = document.createElement('textarea');
      a.value = t;
      a.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(a);
      a.select();
      document.execCommand('copy');
      a.remove();
    }
    toast('Copiado');
  };

  window.kb = n => n > 1048576
    ? (n / 1048576).toFixed(1) + ' MB'
    : Math.max(1, Math.round(n / 1024)) + ' KB';

  const randId = () =>
    [...crypto.getRandomValues(new Uint8Array(5))]
      .map(b => b.toString(16).padStart(2, '0')).join('');

  window.pack = src => {
    const bytes = new TextEncoder().encode(src);
    let hex = '';
    for (const b of bytes) hex += b.toString(16).padStart(2, '0');
    return 'local h="' + hex + '"local b={}for i=1,#h,2 do b[#b+1]=string.char(tonumber(h:sub(i,i+1),16))end ' +
      'local f,e=loadstring(table.concat(b))if not f then error(e)end return f()';
  };

  window.loader = packed => `loadstring([==[\n${packed}\n]==])()`;

  window.dx = {
    clave: () => sessionStorage.getItem(KKEY) || '',
    guardarClave: k => sessionStorage.setItem(KKEY, k.trim()),
    borrarClave: () => sessionStorage.removeItem(KKEY),
    abierto: () => sessionStorage.getItem(KKEY) === (cfg.CLAVE || 'DestroyaKey'),
    cap: CAP,
    max: MAX,
    listar() {
      try { return JSON.parse(localStorage.getItem(KDB) || '[]'); } catch { return []; }
    },
    guardar(rows) { localStorage.setItem(KDB, JSON.stringify(rows)); },
    usado() { return this.listar().reduce((a, p) => a + p.size, 0); },
    buscar(id) { return this.listar().find(p => p.id === id) || null; },
    crear(nombre, codigo) {
      if (!codigo.trim()) throw new Error('Nada que guardar.');
      const size = new TextEncoder().encode(codigo).length;
      if (size > MAX) throw new Error('Pasa de 512 KB.');
      const rows = this.listar();
      if (rows.length >= TOPE) throw new Error('Límite de enlaces alcanzado.');
      if (this.usado() + size > CAP) throw new Error('Almacenamiento lleno.');
      const row = {
        id: randId(),
        name: (nombre || '').trim().slice(0, 80) || 'sin título',
        size,
        date: Date.now(),
        packed: pack(codigo)
      };
      rows.unshift(row);
      this.guardar(rows);
      return row;
    },
    borrar(id) { this.guardar(this.listar().filter(p => p.id !== id)); }
  };

  const RULES = [
    { sev: 'GRAVE', re: /\bLocalPlayer\.Character\b/, look: /\bif\b/, t: 'Character sin comprobar nil', f: 'Usa CharacterAdded o un if previo.' },
    { sev: 'GRAVE', re: /\bwhile\s+true\s+do/, look: /task\.wait|:Wait\(|RunService/, t: 'Bucle infinito sin yield', f: 'Añade task.wait() dentro.' },
    { sev: 'ALTO', re: /require\s*\(\s*\d{5,}\s*\)/, t: 'require de asset sin pcall', f: 'Envuelve en pcall.' },
    { sev: 'ALTO', re: /require\s*\(\s*script\.Parent/, t: 'require sobre script.Parent', f: 'Usa WaitForChild más pcall.' },
    { sev: 'ALTO', re: /:WaitForChild\s*\([^)]*\)/, t: 'WaitForChild sin timeout', f: 'Añade el segundo argumento.' },
    { sev: 'MEDIO', re: /SetPrimaryPartCFrame/, t: 'SetPrimaryPartCFrame obsoleto', f: 'Usa PivotTo.' },
    { sev: 'MEDIO', re: /(?<![\w.:])wait\s*\(/, t: 'wait() obsoleto', f: 'Cambia a task.wait().' },
    { sev: 'MEDIO', re: /(?<![\w.:])delay\s*\(/, t: 'delay() obsoleto', f: 'Cambia a task.delay().' },
    { sev: 'MEDIO', re: /(?<![\w.:])spawn\s*\(/, t: 'spawn() obsoleto', f: 'Cambia a task.spawn().' },
    { sev: 'MEDIO', re: /:Connect\s*\(/, look: /Disconnect/, t: 'Conexión sin guardar referencia', f: 'Guarda la conexión y usa Disconnect.' },
    { sev: 'BAJO', re: /game\.Workspace/, t: 'game.Workspace redundante', f: 'Usa workspace.' },
    { sev: 'BAJO', re: /\b_G\./, t: 'Contaminas _G', f: 'Usa tabla local.' }
  ];

  const PERF = [
    { imp: 3, re: /RenderStepped:Connect|Heartbeat:Connect|Stepped:Connect/, t: 'Trabajo pesado por frame' },
    { imp: 3, re: /Instance\.new/, look: /\bfor\s|\bwhile\s/, t: 'Instance.new dentro de bucle' },
    { imp: 3, re: /:Connect\s*\(/, look: /\bfor\s|\bwhile\s/, t: 'Conexiones dentro de bucle' },
    { imp: 2, re: /GetDescendants\s*\(\s*\)/, look: /\bfor\s|\bwhile\s/, t: 'GetDescendants dentro de bucle' },
    { imp: 2, re: /TweenService:Create/, look: /RenderStepped|Heartbeat/, t: 'Tween creado cada frame' }
  ];

  const PURPOSES = [
    { n: 'cambio de skins', w: [[/Shirt|Pants/, 3], [/HumanoidDescription/, 2]],
      need: [[/Shirt|Pants|HumanoidDescription/, 'GRAVE', 'no asigna ropa al Humanoid'],
             [/Humanoid/, 'ALTO', 'no obtiene el Humanoid'],
             [/CharacterAdded|Humanoid/, 'ALTO', 'no espera a que cargue el personaje']] },
    { n: 'aimbot', w: [[/ScreenPointToRay/, 3], [/Camera\.CFrame|CFrame\.lookAt/, 3]],
      need: [[/Camera\.CFrame|CFrame\.lookAt/, 'GRAVE', 'nunca mueve la cámara'],
             [/ScreenPointToRay|Mouse\.Hit/, 'ALTO', 'no calcula hacia dónde mira'],
             [/RenderStepped|Heartbeat/, 'ALTO', 'no corre en bucle']] },
    { n: 'ESP', w: [[/Drawing\.new/, 3], [/BillboardGui/, 3], [/Highlight/, 2]],
      need: [[/Drawing\.new|BillboardGui|Highlight/, 'GRAVE', 'no crea ningún marcador'],
             [/PlayerAdded|GetPlayers|CharacterAdded/, 'ALTO', 'no recorre jugadores'],
             [/Destroy\s*\(/, 'MEDIO', 'no limpia los marcadores']] },
    { n: 'auto farm', w: [[/:FireServer/, 3], [/:Activate/, 3]],
      need: [[/:FireServer|:Activate/, 'GRAVE', 'no dispara ningún remoto'],
             [/task\.wait|wait\s*\(/, 'GRAVE', 'el bucle no tiene yield'],
             [/Character|Humanoid/, 'ALTO', 'no comprueba el personaje']] },
    { n: 'panel', w: [[/ScreenGui/, 3], [/TextButton|TextLabel|Frame/, 2]],
      need: [[/ScreenGui/, 'GRAVE', 'no monta un ScreenGui'],
             [/TextButton|TextLabel/, 'ALTO', 'no crea controles'],
             [/Destroy\s*\(/, 'MEDIO', 'no destruye la interfaz']] }
  ];

  const PESO = { GRAVE: 22, ALTO: 10, MEDIO: 4, BAJO: 1 };
  const ORDEN = { GRAVE: 0, ALTO: 1, MEDIO: 2, BAJO: 3 };

  function stripLua(s) {
    let out = '', i = 0;
    const n = s.length;
    while (i < n) {
      const c = s[i];
      if (c === '-' && s[i + 1] === '-') {
        const m = /^--\[(=*)\[/.exec(s.slice(i));
        if (m) {
          const cl = ']' + m[1] + ']';
          const e = s.indexOf(cl, i + m[0].length);
          i = e < 0 ? n : e + cl.length;
          continue;
        }
        const j = s.indexOf('\n', i);
        i = j < 0 ? n : j;
        continue;
      }
      if (c === '[') {
        const m = /^\[(=*)\[/.exec(s.slice(i));
        if (m) {
          const cl = ']' + m[1] + ']';
          const e = s.indexOf(cl, i + m[0].length);
          out += ' ';
          i = e < 0 ? n : e + cl.length;
          continue;
        }
      }
      if (c === '"' || c === "'") {
        const q = c;
        i++;
        while (i < n) {
          if (s[i] === '\\') { i += 2; continue; }
          if (s[i] === q) { i++; break; }
          if (s[i] === '\n') break;
          i++;
        }
        out += ' ';
        continue;
      }
      out += c;
      i++;
    }
    return out;
  }

  function balance(src) {
    const clean = stripLua(src);
    const re = /\b(function|if|elseif|for|while|repeat|do|end|until)\b/g;
    const stack = [], extra = [];
    let pend = false, line = 1, pos = 0, m;
    const adv = i => {
      for (let k = pos; k < i; k++) if (clean[k] === '\n') line++;
      pos = i;
    };
    while ((m = re.exec(clean)) !== null) {
      adv(m.index);
      const w = m[1];
      if (w === 'for' || w === 'while') { stack.push(line); pend = true; }
      else if (w === 'do') { if (pend) pend = false; else stack.push(line); }
      else if (w === 'function' || w === 'if' || w === 'repeat') stack.push(line);
      else if (w === 'elseif') { }
      else if (stack.length) stack.pop();
      else extra.push(line);
    }
    return { unclosed: stack, extra };
  }

  window.analizar = code => {
    const lines = code.split('\n');
    const groups = new Map(), perf = new Map();
    const add = (sev, id, title, why, fix, line) => {
      if (!groups.has(id)) groups.set(id, { id, severity: sev, title, why, fix, count: 0, lines: [] });
      const g = groups.get(id);
      g.count++;
      if (g.lines.length < 5 && !g.lines.includes(line)) g.lines.push(line);
    };
    const addPerf = (id, imp, title, line) => {
      if (!perf.has(id)) perf.set(id, { id, impact: imp, title, count: 0, lines: [] });
      const p = perf.get(id);
      p.count++;
      if (p.lines.length < 5 && !p.lines.includes(line)) p.lines.push(line);
    };

    const bal = balance(code);
    if (bal.unclosed.length) add('GRAVE', 'bu', bal.unclosed.length + ' bloque(s) sin cerrar',
      'Hay function, if, for o while abiertos sin end.', 'Cierra los bloques marcados.', bal.unclosed[0]);
    if (bal.extra.length) add('GRAVE', 'be', bal.extra.length + ' end sobrante(s)',
      'Cierras bloques que nunca abriste.', 'Borra esos end.', bal.extra[0]);

    let inst = 0;
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i].replace(/--.*$/, '');
      const ahead = lines.slice(i, i + 16).join('\n');
      for (const r of RULES) {
        if (!r.re.test(ln)) continue;
        if (r.look && !r.look.test(ahead)) continue;
        add(r.sev, r.t, r.t, r.t, r.f, i + 1);
      }
      for (const p of PERF) {
        if (!p.re.test(ln)) continue;
        if (p.look && !p.look.test(ahead)) continue;
        addPerf(p.t, p.imp, p.t, i + 1);
      }
      if (/Instance\.new/.test(ln)) inst++;
    }
    if (inst > 60) addPerf('volumen', 3, inst + ' Instance.new en total', 1);

    const sc = PURPOSES
      .map(p => ({ p, s: p.w.reduce((a, [re, v]) => a + (re.test(code) ? v : 0), 0) }))
      .filter(x => x.s >= 3)
      .sort((a, b) => b.s - a.s);

    if (sc.length) {
      for (const need of sc[0].p.need) {
        if (need[0].test(code)) continue;
        add(need[1], 'nd' + need[2], 'Se detecta ' + sc[0].p.n + ' pero está incompleto',
          'El script ' + need[2] + '.', 'Revisa el bloque principal.', 1);
      }
    }

    const list = [...groups.values()]
      .sort((a, b) => ORDEN[a.severity] - ORDEN[b.severity] || b.count - a.count);
    const counts = { GRAVE: 0, ALTO: 0, MEDIO: 0, BAJO: 0 };
    for (const g of list) counts[g.severity] += g.count;

    let health = 100;
    for (const k in PESO) health -= counts[k] * PESO[k];

    return {
      purpose: sc.length ? sc.slice(0, 2).map(x => x.p.n) : ['sin clasificar'],
      health: Math.max(0, Math.min(100, health)),
      counts,
      findings: list.slice(0, 40),
      perf: [...perf.values()].sort((a, b) => b.impact - a.impact || b.count - a.count).slice(0, 20)
    };
  };

  window.report = (box, d) => {
    box.innerHTML = '';
    const h = d.health ?? 0;
    const col = h > 75 ? 'var(--ok)' : h > 45 ? 'var(--warn)' : 'var(--bad)';
    box.insertAdjacentHTML('beforeend',
      `<div class="g" style="border-left-color:${col}"><b>Salud ${h}/100</b>` +
      `<span class="why">Propósito: ${d.purpose.join(', ')} · ${d.counts.GRAVE} graves · ${d.counts.ALTO} altos</span></div>`);
    d.findings.forEach(f => box.insertAdjacentHTML('beforeend',
      `<div class="g ${f.severity}"><span class="n">L${f.lines[0]}</span><b>${f.title}</b>` +
      `<span class="cnt">×${f.count}</span><span class="why">${f.why}</span><span class="fix">${f.fix}</span></div>`));
    d.perf.forEach(p => box.insertAdjacentHTML('beforeend',
      `<div class="g MEDIO"><span class="n">L${p.lines[0]}</span><b>${p.title}</b>` +
      `<span class="cnt">×${p.count}</span><span class="why">impacto ${p.impact}/3</span></div>`));
    if (!d.findings.length && !d.perf.length) {
      box.insertAdjacentHTML('beforeend', '<p class="msg">Sin hallazgos.</p>');
    }
    const b = document.createElement('button');
    b.className = 'btn ghost wide';
    b.textContent = 'Copiar informe';
    b.addEventListener('click', () => copy(box.innerText));
    box.appendChild(b);
  };

  window.descargar = (nombre, texto) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'text/plain' }));
    a.download = (nombre || 'script').replace(/[^\w.-]+/g, '_') + '.lua';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  window.engancharDrop = (zona, input, alLeer) => {
    zona.addEventListener('click', () => input.click());
    input.addEventListener('change', e => alLeer(e.target.files[0]));
    ['dragenter', 'dragover'].forEach(ev =>
      zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev =>
      zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.remove('over'); }));
    zona.addEventListener('drop', e => alLeer(e.dataTransfer.files[0]));
  };

  const c = $('#snow');
  if (c && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const ctx = c.getContext('2d');
    let w, h, flakes = [], raf, run = true;

    const build = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = c.width = Math.floor(innerWidth * dpr);
      h = c.height = Math.floor(innerHeight * dpr);
      c.style.width = innerWidth + 'px';
      c.style.height = innerHeight + 'px';
      const n = Math.round(Math.min(70, Math.max(18, innerWidth / 14)));
      flakes = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: (0.7 + Math.random() * 2) * dpr,
        vy: (0.25 + Math.random() * 0.7) * dpr,
        vx: (-0.3 + Math.random() * 0.6) * dpr,
        a: 0.2 + Math.random() * 0.45
      }));
    };

    const tick = () => {
      if (!run) return;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.y / 44) * 0.2;
        if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
        if (f.x < -4) f.x = w + 4;
        if (f.x > w + 4) f.x = -4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, 6.2832);
        ctx.fillStyle = `rgba(214,240,255,${f.a})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };

    build();
    tick();
    let rt;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(build, 200);
    }, { passive: true });
    document.addEventListener('visibilitychange', () => {
      run = !document.hidden;
      if (run) tick(); else cancelAnimationFrame(raf);
    });
  }
})();