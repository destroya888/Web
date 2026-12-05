const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const zlib = require("zlib");
const luamin = require("luamin");

const DATA = process.env.DATA_DIR || "/data/pastes";
const MAX = 512 * 1024;
fs.mkdirSync(DATA, { recursive: true });

const app = express();
app.set("trust proxy", true);
app.use(express.json({ limit: "1mb" }));
app.use((req, res, next) => { console.log(req.method, req.url); next(); });
app.use(express.static("public", {
  setHeaders: (res, p) => {
    if (p.endsWith(".html")) res.setHeader("Cache-Control", "no-cache");
    else res.setHeader("Cache-Control", "public, max-age=604800");
  },
}));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX } });
const baseUrl = (req) => `https://${req.get("host")}`;
console.log("[destroya] arrancando, data =", DATA);

function pack(src) {
  const hex = Buffer.from(src, "utf8").toString("hex");
  const parts = hex.match(/.{1,20000}/g) || [];
  return (
    "-- empaquetado\nlocal t={" + parts.map((p) => `"${p}"`).join(",") + "}\n" +
    'loadstring((table.concat(t):gsub("%x%x",function(c)return string.char(tonumber(c,16))end)))()\n'
  );
}
function ofuscar(src) {
  try { return pack(luamin.minify(src)); }
  catch { return pack(src); }
}

let crcTable = null;
function crc32(buf) {
  if (!crcTable) {
    crcTable = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c;
    }
  }
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
function noisePng(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  let o = 0;
  for (let y = 0; y < h; y++) {
    raw[o++] = 0;
    for (let x = 0; x < w; x++) {
      const v = 14 + Math.random() * 40;
      raw[o++] = v; raw[o++] = v + 8; raw[o++] = v + 30;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const hits = new Map();
function limited(ip, max = 20) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > max;
}

const meta = (f) => path.join(DATA, f + ".json");

app.post("/api/create", upload.single("file"), (req, res) => {
  if (limited(req.ip)) return res.status(429).json({ error: "Espera un momento" });

  let code = "";
  if (req.file) code = req.file.buffer.toString("utf8");
  else if (typeof req.body.code === "string") code = req.body.code;

  if (!code.trim()) return res.status(400).json({ error: "No hay código" });
  if (Buffer.byteLength(code) > MAX) return res.status(413).json({ error: "Máximo 512 KB" });

  const obf = req.body.obf !== "0";
  const final = obf ? ofuscar(code) : code;
  const id = crypto.randomBytes(5).toString("hex");

  fs.writeFileSync(path.join(DATA, id + ".lua"), final);
  fs.writeFileSync(meta(id), JSON.stringify({
    id,
    name: (req.file && req.file.originalname) || "pegado.txt",
    size: Buffer.byteLength(final),
    obf,
    created: Date.now(),
  }));

  console.log("[destroya] creado", id, Buffer.byteLength(final), "bytes");
  res.json({ url: `${baseUrl(req)}/r/${id}`, id });
});

app.get("/r/:id", (req, res) => {
  const id = req.params.id.replace(/[^a-z0-9]/g, "");
  const file = path.join(DATA, id + ".lua");
  if (!fs.existsSync(file)) return res.status(404).type("text").send("404");

  const ua = (req.headers["user-agent"] || "").toLowerCase();
  const accept = (req.headers.accept || "").toLowerCase();

  let score = 0;
  if (accept.includes("text/html")) score += 1;
  if (req.headers["sec-fetch-dest"] === "document") score += 2;
  if (req.headers["sec-fetch-mode"] === "navigate") score += 2;
  if (/mozilla|chrome|safari|firefox|edg\//.test(ua)) score += 1;
  if (/roblox|delta|krnl|fluxus|hydrogen|codex|argon|trigon|wave|synapse|wininet|okhttp|dalvik|httpclient/.test(ua)) score -= 2;

  const wantImage = req.query.img ? true : score >= 3;
  res.set("Vary", "Accept, User-Agent");

  if (wantImage) {
    res.set({ "Content-Type": "image/png", "Cache-Control": "public, max-age=30" });
    return res.end(noisePng(640, 170));
  }

  const body = fs.readFileSync(file);
  res.set({
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
});

app.get("/v/:id", (req, res) => {
  const id = req.params.id.replace(/[^a-z0-9]/g, "");
  const file = path.join(DATA, id + ".lua");
  if (!fs.existsSync(file)) return res.status(404).type("text").send("404");
  const code = fs.readFileSync(file, "utf8")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  res.type("html").send(`<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${id}</title>
<style>body{margin:0;background:#04070d;color:#cfe6ff;font:13px/1.5 ui-monospace,monospace}
pre{padding:16px;white-space:pre-wrap;word-break:break-word}
a{color:#63d2ff;padding:12px 16px;display:inline-block}</style>
<a href="/r/${id}">/r/${id}</a><pre>${code}</pre>`);
});

app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "public/admin.html")));

app.get("/api/stats", (req, res) => {
  const n = fs.readdirSync(DATA).filter((f) => f.endsWith(".lua")).length;
  res.json({ total: n });
});

app.get("/api/list", (req, res) => {
  const items = fs.readdirSync(DATA)
    .filter((f) => f.endsWith(".json"))
    .map((f) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8")); } catch { return null; } })
    .filter(Boolean)
    .sort((a, b) => b.created - a.created);
  res.json({ items });
});

app.delete("/api/paste/:id", (req, res) => {
  const id = req.params.id.replace(/[^a-z0-9]/g, "");
  for (const ext of [".lua", ".json"]) {
    const p = path.join(DATA, id + ext);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  res.json({ ok: true });
});

app.post("/api/wipe", (req, res) => {
  for (const f of fs.readdirSync(DATA)) fs.unlinkSync(path.join(DATA, f));
  res.json({ ok: true });
});

app.listen(process.env.PORT ?? 8080, "0.0.0.0", () => {
  console.log("[destroya] escuchando en", process.env.PORT ?? 8080);
});