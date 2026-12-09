// Generate plate SVG untuk README profil, dark + light, dengan identitas porto (museum / editorial).
// Teks display (Bagke, Georgia italic) diubah jadi path lewat opentype.js supaya tampil sama di semua device;
// teks kecil tetap <text> dengan fallback font sistem.
// Jalankan: node scripts/build.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const opentype = require("opentype.js");
// Ikon brand: Simple Icons (CC0). Ikon generik: Lucide (ISC). Dua-duanya viewBox 24.
const simpleIcons = require("simple-icons");
const LUCIDE_DIR = "node_modules/lucide-static/icons/";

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
const SERIF = "Georgia, 'Times New Roman', serif";
const EASE = "cubic-bezier(.22,1,.36,1)";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const r2 = (n) => Math.round(n * 100) / 100;

function textPath(font, text, x, y, size) {
  return font.getPath(text, x, y, size, { kerning: true }).toPathData(2);
}
function width(font, text, size) {
  return font.getAdvanceWidth(text, size, { kerning: true });
}
// Satu path per huruf, untuk animasi naik bertingkat.
function glyphPaths(font, text, x, y, size) {
  return font
    .getPaths(text, x, y, size, { kerning: true })
    .map((p) => p.toPathData(2))
    .filter((d) => d.length > 0);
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
function wrapMono(text, size, spacing, maxWidth) {
  const max = Math.floor(maxWidth / (size * 0.6 + spacing));
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && next.length > max) {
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

// Ikon dalam kotak size×size di (x, y), satu warna seperti cap di katalog museum.
// { si } = Simple Icons slug, { lucide } = nama ikon Lucide, { mark } = monogram Bagke
// untuk alat yang tidak punya logo di library (atau logonya ditarik pemiliknya).
function icon(spec, x, y, size, color) {
  const k = size / 24;
  if (spec.si) {
    const key = "si" + spec.si[0].toUpperCase() + spec.si.slice(1);
    const ic = simpleIcons[key];
    if (!ic) throw new Error(`Simple Icons tidak punya "${spec.si}"`);
    return `<path transform="translate(${r2(x)} ${r2(y)}) scale(${r2(k)})" d="${ic.path}" fill="${color}"/>`;
  }
  if (spec.lucide) {
    const inner = readFileSync(`${LUCIDE_DIR}${spec.lucide}.svg`, "utf8")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<svg[\s\S]*?>/, "")
      .replace(/<\/svg>/, "")
      .trim();
    return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${r2(k)})" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
  }
  const fs = Math.min((size * 0.7) / capHeight(bagke, 1), size / width(bagke, spec.mark, 1));
  const w = width(bagke, spec.mark, fs);
  const base = y + size / 2 + capHeight(bagke, fs) / 2;
  return `<path d="${textPath(bagke, spec.mark, x + (size - w) / 2, base, fs)}" fill="${color}"/>`;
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

// Label hitam seperti "02 / ABOUT — PROFILE" di porto.
function tag(text, x, y, t, { size = 11, spacing = 2.8 } = {}) {
  const w = monoWidth(text, size, spacing) + 28;
  return `<rect x="${r2(x)}" y="${r2(y - size - 9)}" width="${r2(w)}" height="${r2(size + 18)}" fill="#0d0405" opacity=".92"/>
${mono(text, x + 14, y, { size, fill: "#f3e9e2", spacing })}`;
}

// Penanda section kecil: "01 — WORK" + garis tipis, sama dengan porto.
function eyebrow(text, x, y, t) {
  const w = monoWidth(text, 13, 2.8);
  return mono(text, x, y, { fill: t.accent, spacing: 2.8 }) + `<line x1="${r2(x + w + 10)}" y1="${y - 4.5}" x2="${r2(x + w + 74)}" y2="${y - 4.5}" stroke="${t.accent}" stroke-width="1"/>`;
}

/* ---------- Header: lobi ruangan, nama sebagai blok huruf raksasa ---------- */
function header(t) {
  const W = 1200;
  const H = 640;
  const M = 72;
  const VX = W / 2;
  const VY = 150;
  const name = "HIZKIA DUSTIN";
  const nameSize = (W - M * 2) / width(bagke, name, 1);
  const nameBase = 240 + capHeight(bagke, nameSize);
  const rm = room(t, W, H, { s: 0.34, vx: VX, vy: VY, rings: 6, cols: 16, rows: 5, dust: 30, seed: 11 });
  const nameBlock = extrude(bagke, name, M, nameBase, nameSize, t, { vx: VX, vy: VY, depth: 0.05, steps: 12, delay: 500 });

  const surname = "Sitepu.";
  const surSize = 118;
  const surBase = nameBase + 148;
  const surWidth = width(serifItalic, surname, surSize);

  // Callout: titik → garis 45° turun → label tipografis, mengarah ke situs.
  const dotX = M + surWidth + 46;
  const dotY = surBase - 78;
  const lead = 58;
  const labelX = dotX + lead;
  const labelY = dotY + lead;
  const labelWord = "PORTFOLIO";
  const labelSize = 40;
  const labelW = width(bagke, labelWord, labelSize);

  const desc = ["Creative developer building", "web 3D, computer vision,", "WebGIS and motion pieces."];
  const descSize = 19;

  const style = `
.c{animation:rise .9s ${EASE} both}
.eb{animation:reveal .7s .3s ${EASE} both}
.sur{animation:fadeUp .9s 1s ${EASE} both}
.desc{animation:fade .8s 1.25s ease both}
.dot{animation:fade .3s 1.5s ease both}
.ping{transform-box:fill-box;transform-origin:center;animation:ping 1.6s 1.8s ${EASE} infinite}
.lead{stroke-dasharray:90;animation:draw .5s 1.6s ${EASE} both}
.lab{animation:fadeUp .6s 1.85s ${EASE} both}
.under{stroke-dasharray:${Math.ceil(labelW + 10)};animation:draw .6s 2s ${EASE} both}
@keyframes rise{from{opacity:0;transform:translateY(60px)}}
@keyframes draw{from{stroke-dashoffset:1100}}
@keyframes reveal{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes fadeUp{from{opacity:0;transform:translateY(18px)}}
@keyframes fade{from{opacity:0}}
@keyframes ping{0%{opacity:.9;transform:scale(.4)}100%{opacity:0;transform:scale(2.4)}}`;

  const body = `
${rm.body}
<path d="${textPath(bagke, "HZ", M, 74, 26)}" fill="${t.ink}"/>
${mono("Portfolio 2026", W - M, 70, { fill: t.muted, anchor: "end" })}
<g class="eb">${tag("00 / INDEX — CREATIVE DEVELOPER", M, 196, t)}</g>
${nameBlock.body}
<path class="sur" d="${textPath(serifItalic, surname, M, surBase, surSize)}" fill="${t.accent}"/>
<g class="desc">
${desc.map((line, i) => `<text x="${W - M}" y="${r2(surBase - 52 + i * 28)}" font-family="${SERIF}" font-size="${descSize}" fill="${t.ink}" text-anchor="end">${esc(line)}</text>`).join("\n")}
</g>
<g class="dot">
<circle cx="${r2(dotX)}" cy="${r2(dotY)}" r="5" fill="${t.accent}"/>
<circle class="ping" cx="${r2(dotX)}" cy="${r2(dotY)}" r="10" fill="none" stroke="${t.accent}"/>
</g>
<line class="lead" x1="${r2(dotX)}" y1="${r2(dotY)}" x2="${r2(labelX)}" y2="${r2(labelY)}" stroke="${t.ink}"/>
<line class="under" x1="${r2(labelX)}" y1="${r2(labelY)}" x2="${r2(labelX + labelW + 10)}" y2="${r2(labelY)}" stroke="${t.ink}"/>
<g class="lab">
${mono("VISIT", labelX + 4, labelY + 22, { size: 11, fill: t.accent, spacing: 2.6 })}
<path d="${textPath(bagke, labelWord, labelX + 4, labelY + 22 + 8 + capHeight(bagke, labelSize), labelSize)}" fill="${t.ink}"/>
${mono("hizkia-sitepu.vercel.app ↗", labelX + 4, labelY + 22 + 8 + capHeight(bagke, labelSize) + 22, { size: 11, fill: t.muted, spacing: 1.6 })}
</g>`;
  return svg(W, H, t, body, { style, defs: rm.defs + nameBlock.defs });
}

/* ---------- Kepala section: ruangan dangkal, judul berdiri sebagai blok huruf ---------- */
function sectionHead(t, { marker, word, tail, note, seed = 3 }) {
  const W = 1200;
  const H = 270;
  const VX = W / 2;
  const VY = 118;
  const rm = room(t, W, H, { s: 0.74, vx: VX, vy: VY, rings: 4, cols: 16, rows: 3, dust: 14, seed });
  const M = rm.back.x + 36;
  const size = 96;
  const base = rm.back.y + 72 + capHeight(bagke, size);
  const wordW = width(bagke, word, size);
  const block = extrude(bagke, word, M, base, size, t, { vx: VX, vy: VY, depth: 0.045, steps: 9, delay: 450 });
  const body = `
${rm.body}
${tag(marker, M, rm.back.y + 42, t)}
${note ? mono(note, rm.back.x + rm.back.w - 36, rm.back.y + 42, { fill: t.muted, anchor: "end", spacing: 1.4, size: 12 }) : ""}
${block.body}
<path class="ex" style="animation-delay:900ms" d="${textPath(serifItalic, tail, M + wordW + 30, base, size * 0.98)}" fill="${t.accent}"/>`;
  return svg(W, H, t, body, { defs: rm.defs + block.defs });
}

/* ---------- Plate exhibit: tiap project = satu vitrine kecil ---------- */
function exhibit(t, p, seed) {
  const W = 600;
  const H = 440;
  const VX = W / 2;
  const VY = 210;
  const rm = room(t, W, H, { s: 0.86, vx: VX, vy: VY, rings: 4, cols: 10, rows: 4, dust: 8, seed });
  const M = 66;
  const inner = W - M * 2;
  const bb = rm.back.y + rm.back.h;
  const titleSize = Math.min(60, inner / width(bagke, p.title, 1));
  const titleBase = 142 + capHeight(bagke, titleSize);
  const insight = wrap(serif, p.insight, 17, inner).slice(0, 4);
  const insightTop = titleBase + 46;
  const stack = wrapMono(p.stack.join(" / "), 11, 1.2, inner);
  const stackTop = insightTop + (insight.length - 1) * 26 + 38;
  const title = extrude(bagke, p.title, M, titleBase, titleSize, t, { vx: VX, vy: VY, depth: 0.05, steps: 6, delay: 400 });
  const body = `
${rm.body}
<rect x="${M}" y="56" width="10" height="10" fill="${p.color}"/>
${mono(p.id, M + 20, 66, { fill: t.accent })}
${mono(p.year, W - M, 66, { fill: t.muted, anchor: "end", spacing: 1.2, size: 12 })}
<line x1="${M}" y1="88" x2="${W - M}" y2="88" stroke="${t.line}"/>
${mono(p.category, M, 124, { fill: t.muted, size: 12, spacing: 1.4 })}
${title.body}
${insight.map((line, i) => `<text x="${M}" y="${r2(insightTop + i * 26)}" font-family="${SERIF}" font-size="17" fill="${t.ink}">${esc(line)}</text>`).join("\n")}
${stack.map((line, i) => mono(line, M, stackTop + i * 18, { size: 11, fill: t.muted, spacing: 1.2 })).join("\n")}
<line x1="${M}" y1="${r2(bb - 50)}" x2="${W - M}" y2="${r2(bb - 50)}" stroke="${t.line}"/>
${mono(p.role, M, bb - 22, { size: 11, fill: t.muted, spacing: 1.2 })}
${mono(p.link ? "Live site ↗" : "Case study ↗", W - M, bb - 22, { size: 12, fill: t.accent, spacing: 1.6, anchor: "end" })}`;
  return svg(W, H, t, body, { defs: rm.defs + title.defs });
}

/* ---------- Stack & tools ---------- */
// Tiap kelompok = satu laci katalog di dinding belakang: nomor laci + nama di kiri, deretan cap di kanan.
function toolkit(t, groups) {
  const W = 1200;
  const size = 96;
  const rowH = 112;
  const base = 132 + capHeight(bagke, size);
  const top = base + 56;
  const H = top + groups.length * rowH + 112;
  const VX = W / 2;
  const VY = H / 2;
  const rm = room(t, W, H, { s: 0.9, vx: VX, vy: VY, rings: 4, cols: 18, rows: 6, dust: 22, seed: 23 });
  const M = 96;
  const cellsX = M + 290;
  const perRow = Math.max(...groups.map((g) => g.items.length));
  const cellW = (W - M - cellsX) / perRow;
  const iconSize = 30;
  const rows = groups
    .map((g, r) => {
      const y = top + r * rowH;
      const labelSize = Math.min(28, 240 / width(bagke, g.label, 1));
      const cells = g.items
        .map((item, i) => {
          const x = cellsX + i * cellW;
          return `<g class="ex" style="animation-delay:${700 + r * 120 + i * 40}ms">${icon(item, x, y + 26, iconSize, t.ink)}
${mono(item.name, x, y + 86, { size: 11, fill: t.muted, spacing: 0.4 })}</g>`;
        })
        .join("\n");
      return `<line x1="${M}" y1="${y}" x2="${W - M}" y2="${y}" stroke="${t.line}"/>
${mono(`S.0${r + 1}`, M, y + 34, { size: 11, fill: t.accent, spacing: 2.4 })}
<path d="${textPath(bagke, g.label, M, y + 46 + capHeight(bagke, labelSize), labelSize)}" fill="${t.ink}"/>
${mono(`${String(g.items.length).padStart(2, "0")} pieces`, M, y + 94, { size: 10, fill: t.muted, spacing: 1.6 })}
${cells}`;
    })
    .join("\n");
  const bottom = top + groups.length * rowH;
  const title = extrude(bagke, "STACK", M, base, size, t, { vx: VX, vy: VY, depth: 0.05, steps: 9, delay: 450 });
  const body = `
${rm.body}
${tag("02 / STACK — TOOLS", M, 92, t)}
${mono("Daily drivers, sorted by drawer", W - M, 92, { fill: t.muted, anchor: "end", spacing: 1.4, size: 12 })}
${title.body}
<path class="ex" style="animation-delay:900ms" d="${textPath(serifItalic, "& tools.", M + width(bagke, "STACK", size) + 30, base, size * 0.98)}" fill="${t.accent}"/>
${rows}
<line x1="${M}" y1="${bottom}" x2="${W - M}" y2="${bottom}" stroke="${t.line}"/>
${mono("Marks: Simple Icons (CC0) / type monogram where no logo exists", W - M, bottom + 34, { size: 10, fill: t.muted, spacing: 1.2, anchor: "end" })}`;
  return svg(W, H, t, body, { defs: rm.defs + title.defs });
}

/* ---------- Kanal kontak: pintu kecil, ikon + label di dinding belakang ---------- */
function channel(t, { index, label, mark }) {
  const W = 300;
  const H = 120;
  const rm = room(t, W, H, { s: 0.8, vx: W / 2, vy: 58, rings: 3, cols: 8, rows: 2, dust: 4, seed: Number(index) * 7 });
  // Ikon + label + panah dihitung sebagai satu grup lalu ditaruh tepat di tengah dinding belakang.
  const iconSize = 22;
  const gap = 12;
  const arrowW = 12;
  const labelSize = Math.min(24, (rm.back.w - iconSize - gap * 2 - arrowW - 24) / width(bagke, label, 1));
  const labelW = width(bagke, label, labelSize);
  const groupW = iconSize + gap + labelW + gap + arrowW;
  const x = (W - groupW) / 2;
  const labelX = x + iconSize + gap;
  const base = 80;
  const indexW = monoWidth(index, 10, 2.4) - 2.4;
  const body = `
${rm.body}
${mono(index, (W - indexW) / 2, 42, { size: 10, fill: t.accent, spacing: 2.4 })}
${icon(mark, x, base - capHeight(bagke, labelSize) / 2 - iconSize / 2, iconSize, t.accent)}
<path d="${textPath(bagke, label, labelX, base, labelSize)}" fill="${t.ink}"/>
${mono("↗", labelX + labelW + gap, base - 2, { size: 14, fill: t.ink, spacing: 0 })}`;
  return svg(W, H, t, body, { defs: rm.defs });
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

/* ---------- Data (dari src/data/projects.mjs porto) ---------- */
const projects = [
  {
    id: "01",
    title: "SADAR EDU",
    category: "WebGIS / Decision Support",
    color: "#234e4d",
    year: "Sep – Dec 2026",
    role: "Project Manager, Full-Stack GIS",
    stack: ["React", "Mapbox GL JS", "deck.gl", "Express.js", "PostGIS", "Gemini AI"],
    insight: "Analisis spasial MCDA 7 indikator pada 918 SMP di 46 kecamatan memetakan kekurangan 46.866 kursi dan 1.740 ruang kelas rusak.",
    link: "https://sadar-edu.vercel.app/",
  },
  {
    id: "03",
    title: "BUNGKOK",
    category: "Computer Vision / Web App",
    color: "#4ca4d8",
    year: "Oct – Dec 2026",
    role: "Machine Learning, Full-Stack",
    stack: ["React", "TypeScript", "FastAPI", "MediaPipe 3D", "TensorFlow", "WebRTC"],
    insight: "Kalibrasi personal 5 detik dan filter EMA mencapai akurasi subject-independent 98,10% dengan inferensi stabil ~35 FPS tanpa GPU khusus.",
    link: "https://bungkok-posture.vercel.app/",
  },
  {
    id: "04",
    title: "AKSESKOTA",
    category: "Inclusive Navigation / TIC 9.0",
    color: "#0e5e6f",
    year: "Jul – Aug 2026",
    role: "Team Lead, Full-Stack",
    stack: ["Next.js", "Express.js", "TypeScript", "Prisma", "MySQL", "Mapbox GL JS"],
    insight: "Rute 3 lapis bagi 5 profil mobilitas dan 460 destinasi inklusif di Bogor membawa tim meraih Juara Harapan 1 Web Development TIC 9.0.",
    link: "https://akseskota.vercel.app/",
  },
  {
    id: "02",
    title: "GKI PAKUWON",
    category: "Church Portal / Web System",
    color: "#163268",
    year: "Feb – Jul 2026",
    role: "Full-Stack, UI/UX Designer",
    stack: ["Laravel 13", "PHP 8.4", "Tailwind CSS", "Alpine.js", "MySQL", "DomPDF"],
    insight: "11 modul operasional disatukan dalam satu sistem tervalidasi 12 skenario Black Box dan penguatan keamanan OWASP ZAP sebelum rilis produksi.",
    link: "https://gkipakuwon.nue.dom.my.id/",
  },
];

const stackGroups = [
  {
    label: "3D & MOTION",
    items: [
      { name: "Three.js", si: "threedotjs" },
      { name: "R3F", mark: "R3F" },
      { name: "GSAP", si: "gsap" },
      { name: "Lenis", mark: "LE" },
      { name: "Blender", si: "blender" },
      { name: "Remotion", mark: "RM" },
    ],
  },
  {
    label: "VISION & ML",
    items: [
      { name: "MediaPipe", si: "mediapipe" },
      { name: "TensorFlow", si: "tensorflow" },
      { name: "OpenCV", si: "opencv" },
      { name: "FastAPI", si: "fastapi" },
      { name: "Flask", si: "flask" },
      { name: "WebRTC", si: "webrtc" },
    ],
  },
  {
    label: "WEBGIS",
    items: [
      { name: "Mapbox GL", si: "mapbox" },
      { name: "deck.gl", mark: "DK" },
      { name: "Leaflet", si: "leaflet" },
      { name: "PostGIS", mark: "PG" },
      { name: "Express", si: "express" },
      { name: "Zustand", mark: "ZU" },
    ],
  },
  {
    label: "WEB & DESIGN",
    items: [
      { name: "Next.js", si: "nextdotjs" },
      { name: "React", si: "react" },
      { name: "TypeScript", si: "typescript" },
      { name: "Laravel", si: "laravel" },
      { name: "Tailwind", si: "tailwindcss" },
      { name: "Figma", si: "figma" },
    ],
  },
];

// LinkedIn menarik logonya dari Simple Icons, jadi pakai monogram "IN".
const channels = [
  { index: "01", label: "WEBSITE", mark: { lucide: "globe" } },
  { index: "02", label: "EMAIL", mark: { lucide: "mail" } },
  { index: "03", label: "LINKEDIN", mark: { mark: "IN" } },
  { index: "04", label: "INSTAGRAM", mark: { si: "instagram" } },
];

/* ---------- Tulis file ---------- */
// Folder bervers: GitHub menyimpan cache gambar per path, jadi path baru memaksa gambar baru tampil.
const ASSET_DIR = "assets/room";
mkdirSync(ASSET_DIR, { recursive: true });
for (const [mode, t] of Object.entries(THEMES)) {
  const out = (name, content) => writeFileSync(`${ASSET_DIR}/${name}-${mode}.svg`, content);
  out("header", header(t));
  out("work", sectionHead(t, { marker: "01 / WORK — EXHIBITS", word: "SELECTED", tail: "work.", note: "4 of 7 exhibits, full catalog on the site", seed: 3 }));
  for (const p of projects) out(`exhibit-${p.id}`, exhibit(t, p, Number(p.id) * 13));
  out("stack", toolkit(t, stackGroups));
  out("contact", sectionHead(t, { marker: "03 / CONTACT — CHANNELS", word: "CONTACT", tail: "me.", note: "Usually replies fast", seed: 9 }));
  for (const c of channels) out(`channel-${c.index}`, channel(t, c));
}
mkdirSync("brand", { recursive: true });
for (const [mode, t] of Object.entries(THEMES)) writeFileSync(`brand/linkedin-banner-${mode}.svg`, linkedinBanner(t));
console.log("assets written");
