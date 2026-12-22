// Generate plate SVG untuk README profil, dark + light, dengan identitas porto (museum / editorial).
// Semua huruf diubah jadi path lewat opentype.js supaya tampil sama di semua device. Hologramnya dari scripts/holo/render.mjs.
// Jalankan: node scripts/build.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { SCENES, STACKS } from "./holo/scenes.mjs";

const require = createRequire(import.meta.url);
const opentype = require("opentype.js");
const FONT_BAGKE = process.env.FONT_BAGKE ?? "../porto-app/public/fonts/BagkeMere-Regular.otf";
const FONT_SERIF_ITALIC = process.env.FONT_SERIF_ITALIC ?? "C:/Windows/Fonts/georgiai.ttf";
const FONT_SERIF = process.env.FONT_SERIF ?? "C:/Windows/Fonts/georgia.ttf";
const bagke = opentype.loadSync(FONT_BAGKE);
const serifItalic = opentype.loadSync(FONT_SERIF_ITALIC);
const serif = opentype.loadSync(FONT_SERIF);

// Token warna = theme.css porto.
const THEMES = {
  // Ruangan merah marun seperti room "About" di porto: dinding, lantai, plafon dan garis outline aksen.
  dark: {
    plate: "#1f080c",
    ink: "#f3e9e2", // --ink
    muted: "rgba(243,233,226,.62)",
    line: "rgba(243,233,226,.16)",
    accent: "#ff2d5a", // --accent
    wash: "#ffd9bd", // --light-wash
    washOpacity: 0.06,
    stars: true,
    back: "#160508", // dinding belakang
    wall: "#26090f", // dinding samping
    ceil: "#1b070a",
    floor: "#34101a",
    grid: 0.26, // opacity garis grid
    edge: 0.62, // opacity rusuk ruangan
    side: "#4a1420", // sisi extrude huruf
    dust: "#f3e9e2",
  },
  light: {
    plate: "#cfc5b8", // clay
    ink: "#261f1d",
    muted: "rgba(38,31,29,.66)",
    line: "rgba(38,31,29,.22)",
    accent: "#9c1128",
    wash: "#fff4ea",
    washOpacity: 0.3,
    stars: false,
    back: "#d8cfc4",
    wall: "#c3b8aa",
    ceil: "#cabfb2",
    floor: "#bcae9f",
    grid: 0.24,
    edge: 0.55,
    side: "#9a8473",
    dust: "#9c1128",
  },
};

const MONO = "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const EASE = "cubic-bezier(.22,1,.36,1)";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const r2 = (n) => Math.round(n * 100) / 100;

function textPath(font, text, x, y, size) {
  return font.getPath(text, x, y, size, { kerning: true }).toPathData(2);
}
function width(font, text, size) {
  return font.getAdvanceWidth(text, size, { kerning: true });
}
const capHeight = (font, size) => (font.tables.os2.sCapHeight / font.unitsPerEm) * size;

function mono(text, x, y, { size = 13, fill, spacing = 2.4, anchor = "start", extra = "" } = {}) {
  return `<text x="${r2(x)}" y="${r2(y)}" font-family="${MONO}" font-size="${size}" letter-spacing="${spacing}" fill="${fill}" text-anchor="${anchor}" ${extra}>${esc(text)}</text>`;
}
const monoWidth = (text, size = 13, spacing = 2.4) => text.length * (size * 0.6 + spacing);

// Pecah teks per kata sampai muat lebar tertentu (ukur pakai metrik Georgia).
function wrap(font, text, size, maxWidth) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && width(font, next, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
function svg(w, h, t, body, { style = "", defs = "" } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<defs>
<radialGradient id="wash" cx="18%" cy="0%" r="75%"><stop offset="0" stop-color="${t.wash}" stop-opacity="${t.washOpacity}"/><stop offset="1" stop-color="${t.wash}" stop-opacity="0"/></radialGradient>
${defs}
</defs>
<style>${ROOM_CSS}${style}</style>
<rect width="${w}" height="${h}" fill="${t.plate}"/>
<rect width="${w}" height="${h}" fill="url(#wash)"/>
${body}
</svg>
`;
}

// Bintang galaksi tipis di dark mode, posisi deterministik.
function stars(w, h, count, seed = 7) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let out = "";
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.5 + rand() * 1.1;
    const o = 0.08 + rand() * 0.3;
    out += `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}" fill="#f3e9e2" opacity="${r2(o)}"/>`;
  }
  return out;
}

/* ---------- Ruangan 3D ----------
   Perspektif satu titik: bingkai plate = mulut ruangan, dinding belakang = bingkai yang diskalakan s
   terhadap titik hilang (vx, vy). Lantai, plafon dan dinding samping diberi grid outline yang
   "tergambar" saat dimuat; debu melayang pelan sebagai gerak ambien. Status dasar tanpa animasi
   tetap utuh, jadi renderer yang tidak menjalankan CSS animation tetap menampilkan ruangan lengkap. */
const ROOM_CSS = `
.rl{animation:rdraw 1.6s ${EASE} both}
.dust{animation:drift linear infinite}
.ex{animation:exIn .45s ease both}
.glow{animation:glow 5s ease-in-out infinite}
@keyframes rdraw{from{stroke-dasharray:0 1}to{stroke-dasharray:1 0}}
@keyframes drift{0%{transform:translateY(0);opacity:0}25%{opacity:.75}100%{transform:translateY(-48px);opacity:0}}
@keyframes exIn{from{opacity:0}}
@keyframes glow{50%{opacity:.45}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

function room(t, W, H, { s = 0.8, vx = W / 2, vy = H / 2, rings = 5, cols = 12, rows = 4, delay = 0, dust = 18, seed = 5 } = {}) {
  const P = (x, y, k) => `${r2(vx + (x - vx) * k)} ${r2(vy + (y - vy) * k)}`;
  const kAt = (d) => 1 / (1 + d * (1 / s - 1)); // jarak kedalaman yang benar secara perspektif
  const back = { x: vx * (1 - s), y: vy * (1 - s), w: W * s, h: H * s };
  const quad = (pts, fill) => `<path d="M${pts.join("L")}Z" fill="${fill}"/>`;
  const fills = [
    quad([P(0, H, 1), P(W, H, 1), P(W, H, s), P(0, H, s)], "url(#floor)"),
    quad([P(0, 0, 1), P(W, 0, 1), P(W, 0, s), P(0, 0, s)], t.ceil),
    quad([P(0, 0, 1), P(0, H, 1), P(0, H, s), P(0, 0, s)], t.wall),
    quad([P(W, 0, 1), P(W, H, 1), P(W, H, s), P(W, 0, s)], t.wall),
    `<rect x="${r2(back.x)}" y="${r2(back.y)}" width="${r2(back.w)}" height="${r2(back.h)}" fill="${t.back}"/>`,
  ].join("\n");

  const grid = [];
  for (let i = 1; i < rings; i++) {
    const k = kAt(i / rings);
    grid.push(`M${P(0, 0, k)}L${P(W, 0, k)}L${P(W, H, k)}L${P(0, H, k)}Z`);
  }
  for (let i = 1; i < cols; i++) {
    const x = (W * i) / cols;
    grid.push(`M${P(x, H, 1)}L${P(x, H, s)}`, `M${P(x, 0, 1)}L${P(x, 0, s)}`);
  }
  for (let j = 1; j < rows; j++) {
    const y = (H * j) / rows;
    grid.push(`M${P(0, y, 1)}L${P(0, y, s)}`, `M${P(W, y, 1)}L${P(W, y, s)}`);
  }
  const edges = [
    `M${P(0, 0, 1)}L${P(0, 0, s)}`,
    `M${P(W, 0, 1)}L${P(W, 0, s)}`,
    `M${P(W, H, 1)}L${P(W, H, s)}`,
    `M${P(0, H, 1)}L${P(0, H, s)}`,
    `M${P(0, 0, s)}L${P(W, 0, s)}L${P(W, H, s)}L${P(0, H, s)}Z`,
  ];
  // Grid samar di dinding belakang, ikut kolom lantai dan baris dinding.
  const backGrid = [];
  for (let i = 1; i < cols; i++) {
    const x = back.x + (back.w * i) / cols;
    backGrid.push(`M${r2(x)} ${r2(back.y)}L${r2(x)} ${r2(back.y + back.h)}`);
  }
  for (let j = 1; j < rows; j++) {
    const y = back.y + (back.h * j) / rows;
    backGrid.push(`M${r2(back.x)} ${r2(y)}L${r2(back.x + back.w)} ${r2(y)}`);
  }
  const line = (d, i, op, w) =>
    `<path class="rl" pathLength="1" style="animation-delay:${delay + i * 22}ms" d="${d}" fill="none" stroke="${t.accent}" stroke-opacity="${op}" stroke-width="${w}"/>`;
  const lines = [
    ...backGrid.map((d, i) => line(d, i, r2(t.grid * 0.4), 0.7)),
    ...edges.map((d, i) => line(d, i, t.edge, 1.1)),
    ...grid.map((d, i) => line(d, i + edges.length, t.grid, 0.8)),
  ].join("\n");

  // Kolam cahaya di kaki dinding belakang, berdenyut pelan.
  const glow = `<ellipse class="glow" cx="${r2(vx)}" cy="${r2(back.y + back.h)}" rx="${r2(back.w * 0.42)}" ry="${r2((H - back.y - back.h) * 0.5)}" fill="url(#pool)" opacity=".8"/>`;

  let st = seed;
  const rand = () => ((st = (st * 16807) % 2147483647) / 2147483647);
  let motes = "";
  for (let i = 0; i < dust; i++) {
    const x = rand() * W;
    const y = H * 0.25 + rand() * H * 0.7;
    const dur = 6 + rand() * 7;
    motes += `<rect class="dust" style="animation-duration:${r2(dur)}s;animation-delay:-${r2(rand() * dur)}s" x="${r2(x)}" y="${r2(y)}" width="2.2" height="2.2" fill="${t.dust}" opacity=".5"/>`;
  }

  const defs = `<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.back}"/><stop offset="1" stop-color="${t.floor}"/></linearGradient>
<radialGradient id="pool"><stop offset="0" stop-color="${t.accent}" stop-opacity=".22"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>`;
  return { body: `${fills}\n${glow}\n${lines}\n${motes}`, defs, back };
}

// Huruf extrude: wajah depan + tumpukan salinan bergeser ke titik hilang = sisi blok 3D,
// rusuk diberi outline aksen seperti huruf raksasa di room porto. Salinan dipakai lewat <use>
// supaya ukuran file tetap kecil.
let glyphId = 0;
// Semua sisi digambar dulu, baru semua wajah, supaya sisi huruf sebelah tidak menimpa wajah huruf lain.
// Wajah muncul lebih dulu, lalu kedalamannya "tumbuh" ke belakang.
function extrude(font, text, x, base, size, t, { vx, vy, depth = 0.05, steps = 10, delay = 0, stagger = 38, face = t.ink } = {}) {
  let defs = "";
  let sides = "";
  let faces = "";
  font.getPaths(text, x, base, size, { kerning: true }).forEach((p, gi) => {
    const d = p.toPathData(2);
    if (!d) return;
    const b = p.getBoundingBox();
    const ox = (vx - (b.x1 + b.x2) / 2) * depth;
    const oy = (vy - (b.y1 + b.y2) / 2) * depth;
    const id = `gl${glyphId++}`;
    const t0 = delay + gi * stagger;
    defs += `<path id="${id}" d="${d}"/>`;
    for (let j = steps; j >= 1; j--) {
      const f = j / steps;
      const deepest = j === steps ? ` stroke="${t.accent}" stroke-opacity=".7" stroke-width=".9"` : "";
      sides += `<use href="#${id}" x="${r2(ox * f)}" y="${r2(oy * f)}" fill="${t.side}" class="ex" style="animation-delay:${t0 + 120 + j * 26}ms"${deepest}/>`;
    }
    faces += `<use href="#${id}" fill="${face}" stroke="${t.accent}" stroke-opacity=".85" stroke-width="1" class="c" style="animation-delay:${t0}ms"/>`;
  });
  return { defs, body: `${sides}
${faces}` };
}

/* ---------- Hologram ----------
   Gambar bergerak dari scripts/holo/render.mjs, ditanam di dalam plate. Frame pertamanya sudah utuh, dan versi
   diam dipakai kalau pengunjung meminta gerak dikurangi. */
const modeOf = (t) => Object.keys(THEMES).find((mode) => THEMES[mode] === t);
function hologram(t, name, x, y, w, h) {
  const image = (file, cls) => `<image class="${cls}" x="${r2(x)}" y="${r2(y)}" width="${w}" height="${h}" href="data:image/webp;base64,${readFileSync(`holo/${file}-${modeOf(t)}.webp`).toString("base64")}"/>`;
  return `<style>.hs{display:none}@media (prefers-reduced-motion:reduce){.hm{display:none}.hs{display:inline}}</style>${image(name, "hm")}${image(`${name}-still`, "hs")}`;
}

/* ---------- Tata letak ----------
   Satu gagasan per panel: judul dan satu kalimat di kiri, satu hologram besar berdiri di lantai kanan, sisanya kosong.
   Satuan px plate; versi HP (m) digambar ulang supaya hurufnya tetap terbaca di layar 390 px. */
const GAP = 22;
const copy = (text, x, y, size, fill) => `<path class="ex" style="animation-delay:900ms" d="${textPath(serif, text, x, y, size)}" fill="${fill}"/>`;
const middle = (text, cx, y, size, fill) => copy(text, cx - width(serif, text, size) / 2, y, size, fill);
const arrow = (t, x, y, size) => `<path d="M${x} ${y + size}L${x + size} ${y}M${r2(x + size * 0.3)} ${y}H${x + size}V${r2(y + size * 0.7)}" fill="none" stroke="${t.ink}" stroke-width="3"/>`;
// Hologram berdiri dengan kaki di (cx, bottom).
function stand(t, name, cx, bottom, scale = 1) {
  const { w, h } = SCENES[name];
  return hologram(t, name, cx - (w * scale) / 2, bottom - h * scale, r2(w * scale), r2(h * scale));
}
// Potongan ke-i dari n dalam satu baris; celahnya digambar di dalam gambar supaya tepi luarnya rata dengan panel.
function slice(cell, H, i, n, draw) {
  const w = cell - (GAP * (n - 1)) / n;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="${H}" viewBox="0 0 ${cell} ${H}"><g transform="translate(${r2((GAP * i) / n)} 0)">${draw(w)}</g></svg>\n`;
}

/* ---------- Hero: Tugu Kujang berdiri di antara nama ---------- */
function hero(t, m) {
  const [W, H] = m ? [600, 760] : [1200, 680];
  const [vx, vy] = [W / 2, m ? 250 : 250];
  const rm = room(t, W, H, { s: 0.4, vx, vy, rings: 6, cols: m ? 10 : 16, rows: 6, dust: m ? 14 : 26, seed: 11 });
  const say = (word, x, base, size, delay) => extrude(bagke, word, x, base, size, t, { vx, vy, depth: 0.05, steps: 12, delay });
  if (m) {
    const size = 500 / width(bagke, "HIZKIA DUSTIN", 1);
    const name = say("HIZKIA DUSTIN", 50, 582, size, 400);
    return svg(W, H, t, `${rm.body}
${stand(t, "tugu", 300, 496, 0.86)}
${stand(t, "rusa", 118, 486, 0.86)}
${stand(t, "angkot", 482, 486, 0.68)}
${name.body}
${middle("Front-End Developer", vx, 648, 34, t.ink)}
${middle("& UI/UX Designer", vx, 694, 34, t.ink)}`, { defs: rm.defs + name.defs });
  }
  const M = 76;
  const gate = 212; // tempat Tugu di antara dua kata
  const size = (W - M * 2 - gate) / (width(bagke, "HIZKIA", 1) + width(bagke, "DUSTIN", 1));
  const base = 400;
  const cx = W / 2;
  const first = say("HIZKIA", cx - gate / 2 - width(bagke, "HIZKIA", size), base, size, 400);
  const last = say("DUSTIN", cx + gate / 2, base, size, 600);
  return svg(W, H, t, `${rm.body}
${first.body}
${last.body}
${stand(t, "tugu", cx, 552)}
${stand(t, "rusa", 176, 664, 0.9)}
${stand(t, "angkot", 1016, 664, 0.86)}
${middle("Front-End Developer & UI/UX Designer", cx, 622, 32, t.ink)}`, { defs: rm.defs + first.defs + last.defs });
}

/* ---------- Panel: judul + satu kalimat + satu hologram ---------- */
function panel(t, m, { title, text = "", holo, scale = 1, seed, link }) {
  const [W, pad, size, body] = m ? [600, 60, 72, 31] : [1200, 156, 98, 30];
  const { w, h } = SCENES[holo];
  const lines = text ? wrap(serif, text, body, m ? W - pad * 2 : 500) : [];
  const cap = capHeight(bagke, size);
  const lead = body * 1.42;
  const tall = cap + (lines.length ? 68 + (lines.length - 1) * lead : 0);
  const k = m ? scale * 0.86 : scale;
  const H = Math.round(m ? 68 + tall + 24 + h * k + 26 : h * k + 74);
  const [vx, vy] = [W / 2, H * 0.4];
  const rm = room(t, W, H, { s: m ? 0.88 : 0.8, vx, vy, rings: 4, cols: m ? 9 : 16, rows: 4, dust: 12, seed });
  const base = (m ? 68 : (H - tall) / 2 - 6) + cap;
  const head = extrude(bagke, title, pad, base, Math.min(size, (W - pad * 2 - (m ? 60 : 0)) / width(bagke, title, 1)), t, { vx, vy, depth: 0.045, steps: 9, delay: 300 });
  return svg(W, H, t, `${rm.body}
${stand(t, holo, m ? W - pad - (w * k) / 2 : 905, H - 24, k)}
${head.body}
${lines.map((line, i) => copy(line, pad, base + 68 + i * lead, body, t.ink)).join("\n")}
${link ? arrow(t, W - (m ? 62 : 74), 44, m ? 24 : 22) : ""}`, { defs: rm.defs + head.defs });
}

/* ---------- Proyek: satu vitrin, benda di tengah, lalu nama dan teknologi yang dipakai ---------- */
function exhibit(t, m, p, i) {
  const [cell, H, k] = m ? [300, 388, 0.62] : [600, 610, 1];
  return slice(cell, H, i % 2, 2, (W) => {
    const [vx, vy, pad] = [W / 2, H * 0.3, m ? 20 : 40];
    const rm = room(t, W, H, { s: 0.58, vx, vy, rings: 4, cols: 8, rows: 4, dust: 6, seed: (i + 1) * 13 });
    const size = Math.min(m ? 36 : 54, (W - pad * 2) / width(bagke, p.title, 1));
    const lines = wrap(serif, p.line, m ? 23 : 26, W - pad * 2);
    const base = m ? 242 : 400;
    const stack = STACKS[p.id], step = (W - pad * 2) / stack.length;
    const head = extrude(bagke, p.title, pad, base, size, t, { vx, vy, depth: 0.04, steps: 6, delay: 300 });
    return svg(W, H, t, `${rm.body}
${stand(t, p.holo, vx, m ? 208 : 338, k)}
${head.body}
${lines.map((line, n) => copy(line, pad, base + (m ? 32 : 42) + n * 29, m ? 23 : 26, t.ink)).join("\n")}
${stack.map(([name, slug], n) => {
      const cx = pad + step * (n + 0.5);
      return m ? stand(t, slug, cx, 366, 0.56) : stand(t, slug, cx, 548, 0.84) + middle(name, cx, 576, 21, t.ink);
    }).join("\n")}
${arrow(t, r2(W - (m ? 38 : 56)), m ? 22 : 34, m ? 16 : 20)}`, { defs: rm.defs + head.defs });
  });
}

/* ---------- Kontak: empat pintu ---------- */
function door(t, m, c, i) {
  const [cell, H] = m ? [300, 250] : [300, 124];
  return slice(cell, H, i, 4, (W) => {
    const rm = room(t, W, H, { s: 0.82, vx: W / 2, vy: H / 2, rings: 3, cols: 6, rows: 3, dust: 3, seed: (i + 1) * 7 });
    if (m) return svg(W, H, t, `${rm.body}
${stand(t, c.holo, W / 2, 158, 1.05)}
${middle(c.label, W / 2, 200, 38, t.ink)}`, { defs: rm.defs });
    const size = 28;
    const labelW = width(serif, c.label, size);
    const x = (W - (64 + 12 + labelW)) / 2;
    return svg(W, H, t, `${rm.body}
${stand(t, c.holo, x + 32, H / 2 + 34, 68 / 110)}
${copy(c.label, x + 76, H / 2 + 9, size, t.ink)}`, { defs: rm.defs });
  });
}

/* ---------- Banner LinkedIn 1584×396 ----------
   Foto profil menutup pojok kiri bawah di desktop, dan app mobile memotong sisi kiri-kanan,
   jadi semua teks duduk di kolom kanan dan tengah-atas. */
function linkedinBanner(t) {
  const W = 1584;
  const H = 396;
  const R = W - 96;
  const word = "CREATIVE";
  const tail = "developer.";
  const size = 104;
  const base = 120 + capHeight(bagke, size);
  const tailSize = size * 0.98;
  const wordW = width(bagke, word, size);
  const tailW = width(serifItalic, tail, tailSize);
  const startX = R - (wordW + 24 + tailW);
  const ebText = "HIZKIA DUSTIN SITEPU";
  const body = `
${t.stars ? stars(W, H, 120, 11) : ""}
${mono(ebText, startX, 92, { fill: t.accent, spacing: 2.8 })}
<line x1="${r2(startX + monoWidth(ebText, 13, 2.8) + 10)}" y1="87.5" x2="${r2(startX + monoWidth(ebText, 13, 2.8) + 74)}" y2="87.5" stroke="${t.accent}"/>
<path d="${textPath(bagke, word, startX, base, size)}" fill="${t.ink}"/>
<path d="${textPath(serifItalic, tail, startX + wordW + 24, base, tailSize)}" fill="${t.accent}"/>
<line x1="${r2(startX)}" y1="${r2(base + 38)}" x2="${R}" y2="${r2(base + 38)}" stroke="${t.line}"/>
${mono("Web 3D / Computer vision / WebGIS / Motion", startX, base + 72, { fill: t.ink, spacing: 1.6, size: 15 })}
${mono("hizkia-sitepu.vercel.app ↗", R, base + 72, { fill: t.accent, spacing: 1.6, size: 15, anchor: "end" })}`;
  return svg(W, H, t, body);
}

/* ---------- Isi ---------- */
const SITE = "https://hizkia-sitepu.vercel.app/";
const panels = {
  about: { title: "HI, I'M HIZKIA", text: "I study software engineering at IPB Vocational School in Bogor. I design interfaces, then build them.", holo: "logo", seed: 5 },
  work: { title: "MY WORK", holo: "lawang", seed: 3, link: SITE },
  contact: { title: "CONTACT ME", holo: "mail", scale: 0.9, seed: 9 },
};
const projects = [
  { id: "sadar", title: "SADAR EDU", line: "Maps where Bogor needs schools", holo: "sadar", link: "https://sadar-edu.vercel.app/" },
  { id: "bungkok", title: "BUNGKOK", line: "Catches bad posture by webcam", holo: "bungkok", link: "https://bungkok-posture.vercel.app/" },
  { id: "akses", title: "AKSESKOTA", line: "Accessible routes through Bogor", holo: "akses", link: "https://akseskota.vercel.app/" },
  { id: "gki", title: "GKI PAKUWON", line: "A church run from one website", holo: "gki", link: "https://gkipakuwon.nue.dom.my.id/" },
];
const doors = [
  { id: "website", label: "Website", holo: "website", link: SITE },
  { id: "email", label: "Email", holo: "email", link: "mailto:hizkiadustin471@gmail.com" },
  { id: "linkedin", label: "LinkedIn", holo: "linkedin", link: "https://www.linkedin.com/in/hizkia-dustin-sitepu-b77501312/" },
  { id: "instagram", label: "Instagram", holo: "instagram", link: "https://www.instagram.com/hizkia_dst/" },
];

/* ---------- Tulis file ---------- */
// Folder bervers: GitHub menyimpan cache gambar per path, jadi path baru memaksa gambar baru tampil.
const ASSET_DIR = "assets/holo";
mkdirSync(ASSET_DIR, { recursive: true });
for (const [mode, t] of Object.entries(THEMES))
  for (const m of [false, true]) {
    const out = (name, content) => writeFileSync(`${ASSET_DIR}/${name}${m ? "-m" : ""}-${mode}.svg`, content);
    out("hero", hero(t, m));
    for (const [name, p] of Object.entries(panels)) out(name, panel(t, m, p));
    projects.forEach((p, i) => out(p.id, exhibit(t, m, p, i)));
    doors.forEach((c, i) => out(`to-${c.id}`, door(t, m, c, i)));
  }

const picture = (name, alt, size = "100%") => {
  const file = (variant) => `${ASSET_DIR}/${name}${variant}.svg`;
  const phone = "(max-width: 767px)", dark = "(prefers-color-scheme: dark)";
  return `<picture><source media="${phone} and ${dark}" srcset="${file("-m-dark")}"><source media="${phone}" srcset="${file("-m-light")}"><source media="${dark}" srcset="${file("-dark")}"><img align="top" src="${file("-light")}" width="${size}" alt="${alt}"></picture>`;
};
const go = (link, inner) => `<a href="${link}">${inner}</a>`;
const row = (...items) => `<p>${items.join("")}</p>`; // tanpa spasi di antara gambar, supaya lebarnya pas
const project = (p) => go(p.link, picture(p.id, `${p.title}: ${p.line}. Built with ${STACKS[p.id].map(([name]) => name).join(", ")}`, "50%"));
const NIGHTLY = "https://raw.githubusercontent.com/Hizkia-Dustin/Hizkia-Dustin/output/snake";
writeFileSync("README.md", `<!-- Dibuat oleh node scripts/build.mjs -->

${[
  row(go(SITE, picture("hero", "Hizkia Dustin Sitepu, Front-End Developer and UI/UX Designer. Visit the portfolio"))),
  row(go(SITE, picture("about", `Hi, I'm Hizkia. ${panels.about.text}`))),
  row(go(SITE, picture("work", "My work"))),
  row(...projects.slice(0, 2).map(project)),
  row(...projects.slice(2).map(project)),
  row(`<picture><source media="(prefers-color-scheme: dark)" srcset="${NIGHTLY}-dark.svg"><img align="top" src="${NIGHTLY}-light.svg" width="100%" alt="Contribution graph being eaten by a snake"></picture>`),
  row(go("mailto:hizkiadustin471@gmail.com", picture("contact", "Contact me"))),
  row(...doors.map((c) => go(c.link, picture(`to-${c.id}`, c.label, "25%")))),
].join("\n\n")}
`);

mkdirSync("brand", { recursive: true });
for (const [mode, t] of Object.entries(THEMES)) writeFileSync(`brand/linkedin-banner-${mode}.svg`, linkedinBanner(t));
console.log("assets written");
