'use strict';

const HERO = 'https://images6.alphacoders.com/805/thumb-350-805843.webp';
const BG = 'https://images.pexels.com/photos/144238/water-wave-macro-photography-144238.jpeg';

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

const TITLES = {
  locked: 'Script bloqueado',
  expired: 'Enlace caducado',
  missing: 'Script no encontrado',
  invalid: 'Firma inválida'
};

const NOTES = {
  locked: 'Entra a mi Discord para obtener el script completo.',
  expired: 'Este enlace ya expiró. Pide uno nuevo en mi Discord.',
  missing: 'El archivo no existe o fue eliminado. Búscalo en mi Discord.',
  invalid: 'El token no coincide. Copia el cargador exactamente como está.'
};

function page(opts) {
  const mode = opts.mode || 'locked';
  const name = esc(opts.name || 'script.lua');
  const loader = opts.loader ? esc(opts.loader) : '';
  const discord = esc(opts.discord || 'https://discord.gg/ykHwgmQnD');
  const meta = opts.lines ? opts.lines + ' líneas · ' + Math.max(1, Math.round((opts.size || 0) / 1024)) + ' KB' : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${TITLES[mode]} · ${name}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
:root{--bg:#04070b;--cyan:#38e1d0;--crimson:#e33b57;--ink:#eaf5f7;--muted:#93a9b3}
html,body{min-height:100%}
body{background:var(--bg);color:var(--ink);font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:22px;overflow-x:hidden}
.bg{position:fixed;inset:0;background:url("${BG}") center/cover no-repeat;opacity:.42;z-index:-2}
.veil{position:fixed;inset:0;background:radial-gradient(120% 90% at 50% 0%,rgba(6,12,18,.35),rgba(4,7,11,.96) 70%),linear-gradient(180deg,rgba(4,7,11,.55),rgba(4,7,11,.98));z-index:-1}
.card{width:100%;max-width:430px;background:rgba(9,16,23,.72);border:1px solid rgba(120,210,220,.16);border-radius:22px;backdrop-filter:blur(14px);box-shadow:0 30px 70px rgba(0,0,0,.6);overflow:hidden;animation:in .55s cubic-bezier(.2,.8,.2,1) both}
@keyframes in{from{opacity:0;transform:translateY(18px) scale(.985)}to{opacity:1;transform:none}}
.hero{position:relative;aspect-ratio:16/10;background:#0a1219}
.hero img{width:100%;height:100%;object-fit:cover;object-position:center 32%;display:block;filter:saturate(.92) contrast(1.06)}
.hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(4,7,11,.15),rgba(9,16,23,.95))}
.tag{position:absolute;left:14px;top:14px;z-index:2;font-size:11px;letter-spacing:.16em;text-transform:uppercase;padding:7px 11px;border-radius:999px;background:rgba(227,59,87,.16);border:1px solid rgba(227,59,87,.5);color:#ffb9c4}
.body{padding:20px 18px 24px}
h1{font-size:22px;line-height:1.15;letter-spacing:-.02em}
h1 span{color:var(--cyan)}
.file{margin-top:8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:var(--muted);word-break:break-all}
.file b{color:var(--ink);font-weight:600}
.meta{margin-top:4px;font-size:11px;color:rgba(147,169,179,.7)}
.note{margin-top:16px;padding:13px 14px;border-radius:14px;background:rgba(56,225,208,.07);border:1px solid rgba(56,225,208,.22);font-size:13.5px;line-height:1.5;color:#d6f6f2}
.cta{display:flex;align-items:center;justify-content:center;gap:9px;margin-top:16px;min-height:52px;border-radius:14px;background:linear-gradient(135deg,#5865f2,#4752c4);color:#fff;font-weight:700;font-size:15px;text-decoration:none;box-shadow:0 14px 30px rgba(88,101,242,.32);transition:transform .18s ease,box-shadow .18s ease}
.cta:active{transform:scale(.975);box-shadow:0 8px 18px rgba(88,101,242,.3)}
.cta svg{width:20px;height:20px;fill:#fff}
.block{margin-top:16px;border:1px solid rgba(120,210,220,.14);border-radius:14px;background:rgba(4,9,13,.72);overflow:hidden}
.block header{display:flex;justify-content:space-between;align-items:center;padding:9px 12px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);border-bottom:1px solid rgba(120,210,220,.1)}
.block button{border:0;background:rgba(56,225,208,.14);color:var(--cyan);font:inherit;font-size:11px;letter-spacing:.06em;padding:5px 10px;border-radius:8px}
pre{margin:0;padding:12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;line-height:1.6;color:#bfe9e3;white-space:pre-wrap;word-break:break-all}
footer{margin-top:18px;font-size:11px;color:rgba(147,169,179,.55);text-align:center;line-height:1.6}
footer b{color:var(--cyan);font-weight:600}
</style>
</head>
<body>
<div class="bg"></div><div class="veil"></div>
<main class="card">
  <div class="hero">
    <span class="tag">${esc(TITLES[mode])}</span>
    <img src="${HERO}" alt="Script protegido">
  </div>
  <div class="body">
    <h1>El código está <span>oculto</span>.</h1>
    <p class="file">Archivo: <b>${name}</b></p>
    ${meta ? `<p class="meta">${esc(meta)}</p>` : ''}
    <p class="note">${esc(NOTES[mode])}</p>
    <a class="cta" href="${discord}" target="_blank" rel="noopener">
      <svg viewBox="0 0 24 24"><path d="M20.3 4.5A17 17 0 0 0 16 3.2l-.3.7a13 13 0 0 0-3.4 0L12 3.2a17 17 0 0 0-4.3 1.3C4.9 8.8 4.2 13 4.5 17.2A17 17 0 0 0 9.7 20l.7-1.2a11 11 0 0 1-1.9-.9l.5-.4a12 12 0 0 0 10 0l.5.4c-.6.4-1.2.7-1.9.9L18.3 20a17 17 0 0 0 5.2-2.8c.4-4.9-.6-9-3.2-12.7ZM9.7 14.7c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.9.9 1.8 2c0 1.1-.8 2-1.8 2Zm4.6 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.9.9 1.8 2c0 1.1-.8 2-1.8 2Z"/></svg>
      Entrar al Discord
    </a>
    ${loader ? `<div class="block"><header><span>Cargador para Delta</span><button id="cp">Copiar</button></header><pre id="ld">${loader}</pre></div>` : ''}
    <footer>Ejecutores como <b>Delta</b> reciben el .lua real.<br>Navegadores solo ven esta página.</footer>
  </div>
</main>
<script>
var b=document.getElementById("cp"),l=document.getElementById("ld");
if(b&&l){b.addEventListener("click",function(){var t=l.textContent.trim();var done=function(){b.textContent="Copiado";setTimeout(function(){b.textContent="Copiar"},1600)};if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done,done)}else{var a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();document.execCommand("copy");a.remove();done()}})}
</script>
</body>
</html>`;
}

module.exports = { page };