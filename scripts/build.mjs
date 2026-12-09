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
  dark: {
    plate: "#120d0c", // --surface
    ink: "#f3e9e2", // --ink
    muted: "rgba(243,233,226,.58)",
    line: "rgba(243,233,226,.16)",
    accent: "#ff2d5a", // --accent
    wash: "#ffd9bd", // --light-wash
    washOpacity: 0.07,
    stars: true,
  },
  light: {
    plate: "#cfc5b8", // clay
    ink: "#261f1d",
    muted: "rgba(38,31,29,.62)",
    line: "rgba(38,31,29,.22)",
    accent: "#9c1128",
    wash: "#fff4ea",
    washOpacity: 0.35,
    stars: false,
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
${style ? `<style>${style}</style>` : ""}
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

// Penanda section kecil: "01 — WORK" + garis tipis, sama dengan porto.
function eyebrow(text, x, y, t) {
  const w = monoWidth(text, 13, 2.8);
  return mono(text, x, y, { fill: t.accent, spacing: 2.8 }) + `<line x1="${r2(x + w + 10)}" y1="${y - 4.5}" x2="${r2(x + w + 74)}" y2="${y - 4.5}" stroke="${t.accent}" stroke-width="1"/>`;
}

/* ---------- Header: satu-satunya momen bergerak ---------- */
function header(t) {
  const W = 1200;
  const H = 610;
  const M = 64;
  const name = "HIZKIA DUSTIN";
  const nameSize = (W - M * 2) / width(bagke, name, 1);
  const nameBase = 214 + capHeight(bagke, nameSize);
  const chars = glyphPaths(bagke, name, M, nameBase, nameSize);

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
.c{transform-box:fill-box;transform-origin:0 100%;animation:rise .9s ${EASE} both}
.rule{stroke-dasharray:1100;animation:draw 1.1s ${EASE} both}
.eb{animation:reveal .7s .15s ${EASE} both}
.sur{animation:fadeUp .9s 1s ${EASE} both}
.desc{animation:fade .8s 1.25s ease both}
.dot{animation:fade .3s 1.5s ease both}
.ping{transform-box:fill-box;transform-origin:center;animation:ping 1.6s 1.8s ${EASE} infinite}
.lead{stroke-dasharray:90;animation:draw .5s 1.6s ${EASE} both}
.lab{animation:fadeUp .6s 1.85s ${EASE} both}
.under{stroke-dasharray:${Math.ceil(labelW + 10)};animation:draw .6s 2s ${EASE} both}
@keyframes rise{from{transform:translateY(${Math.round(capHeight(bagke, nameSize) * 1.2)}px) rotate(6deg)}}
@keyframes draw{from{stroke-dashoffset:1100}}
@keyframes reveal{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes fadeUp{from{opacity:0;transform:translateY(18px)}}
@keyframes fade{from{opacity:0}}
@keyframes ping{0%{opacity:.9;transform:scale(.4)}100%{opacity:0;transform:scale(2.4)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

  const defs = `<clipPath id="nameClip"><rect x="0" y="${r2(nameBase - capHeight(bagke, nameSize) - 30)}" width="${W}" height="${r2(capHeight(bagke, nameSize) + 44)}"/></clipPath>`;

  const body = `
${t.stars ? stars(W, H, 90) : ""}
<path d="${textPath(bagke, "HZ", M, 92, 30)}" fill="${t.ink}"/>
${mono("Portfolio 2026", W - M, 88, { fill: t.muted, anchor: "end" })}
<line class="rule" x1="${M}" y1="118" x2="${W - M}" y2="118" stroke="${t.line}"/>
<g class="eb">${eyebrow("00 — INDEX", M, 184, t)}</g>
<g clip-path="url(#nameClip)" fill="${t.ink}">
${chars.map((d, i) => `<path class="c" style="animation-delay:${300 + i * 38}ms" d="${d}"/>`).join("\n")}
</g>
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
  return svg(W, H, t, body, { style, defs });
}

/* ---------- Kepala section: penanda + judul Bagke + italic, pola "CONTACT ME." ---------- */
function sectionHead(t, { marker, word, tail, note }) {
  const W = 1200;
  const H = 230;
  const M = 64;
  const size = 96;
  const base = 120 + capHeight(bagke, size);
  const wordW = width(bagke, word, size);
  const body = `
${eyebrow(marker, M, 78, t)}
<path d="${textPath(bagke, word, M, base, size)}" fill="${t.ink}"/>
<path d="${textPath(serifItalic, tail, M + wordW + 22, base, size * 0.98)}" fill="${t.accent}"/>
${note ? mono(note, W - M, 78, { fill: t.muted, anchor: "end", spacing: 1.4 }) : ""}`;
  return svg(W, H, t, body);
}

/* ---------- Plate exhibit per project ---------- */
function exhibit(t, p) {
  const W = 600;
  const H = 420;
  const M = 40;
  const inner = W - M * 2;
  const titleSize = Math.min(64, inner / width(bagke, p.title, 1));
  const titleBase = 140 + capHeight(bagke, titleSize);
  const insight = wrap(serif, p.insight, 17, inner).slice(0, 4);
  const insightTop = titleBase + 46;
  const stack = wrapMono(p.stack.join(" / "), 11, 1.2, inner);
  const stackTop = insightTop + (insight.length - 1) * 26 + 40;
  const body = `
<rect x="${M}" y="53" width="10" height="10" fill="${p.color}"/>
${mono(p.id, M + 20, 63, { fill: t.accent })}
${mono(p.year, W - M, 63, { fill: t.muted, anchor: "end", spacing: 1.2, size: 12 })}
<line x1="${M}" y1="86" x2="${W - M}" y2="86" stroke="${t.line}"/>
${mono(p.category, M, 124, { fill: t.muted, size: 12, spacing: 1.4 })}
<path d="${textPath(bagke, p.title, M, titleBase, titleSize)}" fill="${t.ink}"/>
${insight.map((line, i) => `<text x="${M}" y="${r2(insightTop + i * 26)}" font-family="${SERIF}" font-size="17" fill="${t.ink}">${esc(line)}</text>`).join("\n")}
${stack.map((line, i) => mono(line, M, stackTop + i * 18, { size: 11, fill: t.muted, spacing: 1.2 })).join("\n")}
<line x1="${M}" y1="${H - 66}" x2="${W - M}" y2="${H - 66}" stroke="${t.line}"/>
${mono(p.role, M, H - 36, { size: 11, fill: t.muted, spacing: 1.2 })}
${mono(p.link ? "Live site ↗" : "Case study ↗", W - M, H - 36, { size: 12, fill: t.accent, spacing: 1.6, anchor: "end" })}`;
  return svg(W, H, t, body);
}

/* ---------- Stack & tools ---------- */
// Tiap kelompok = satu laci katalog: nomor laci + nama di kiri, deretan cap (ikon + label) di kanan.
function toolkit(t, groups) {
  const W = 1200;
  const M = 64;
  const size = 96;
  const base = 120 + capHeight(bagke, size);
  const rowH = 112;
  const top = base + 56;
  const H = top + groups.length * rowH + 76;
  const cellsX = M + 300;
  const perRow = Math.max(...groups.map((g) => g.items.length));
  const cellW = (W - M - cellsX) / perRow;
  const iconSize = 30;
  const rows = groups
    .map((g, r) => {
      const y = top + r * rowH;
      const labelSize = Math.min(28, 250 / width(bagke, g.label, 1));
      const cells = g.items
        .map((item, i) => {
          const x = cellsX + i * cellW;
          return `${icon(item, x, y + 26, iconSize, t.ink)}
${mono(item.name, x, y + 86, { size: 11, fill: t.muted, spacing: 0.4 })}`;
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
  const body = `
${eyebrow("02 — STACK", M, 78, t)}
<path d="${textPath(bagke, "STACK", M, base, size)}" fill="${t.ink}"/>
<path d="${textPath(serifItalic, "& tools.", M + width(bagke, "STACK", size) + 22, base, size * 0.98)}" fill="${t.accent}"/>
${mono("Daily drivers, sorted by drawer", W - M, 78, { fill: t.muted, anchor: "end", spacing: 1.4 })}
${rows}
<line x1="${M}" y1="${bottom}" x2="${W - M}" y2="${bottom}" stroke="${t.line}"/>
${mono("Marks: Simple Icons (CC0) / type monogram where no logo exists", W - M, bottom + 34, { size: 10, fill: t.muted, spacing: 1.2, anchor: "end" })}`;
  return svg(W, H, t, body);
}

/* ---------- Kanal kontak: indeks tipografis seperti di contact room mobile ---------- */
function channel(t, { index, label, mark }) {
  const W = 300;
  const H = 120;
  const x = 22;
  const iconSize = 24;
  const labelX = x + iconSize + 16;
  const labelSize = Math.min(28, (W - labelX - 48) / width(bagke, label, 1));
  const base = 78;
  const body = `
${mono(index, x, 34, { size: 10, fill: t.accent, spacing: 2.4 })}
${icon(mark, x, base - capHeight(bagke, labelSize) / 2 - iconSize / 2, iconSize, t.accent)}
<path d="${textPath(bagke, label, labelX, base, labelSize)}" fill="${t.ink}"/>
${mono("↗", W - x, base - 2, { size: 14, fill: t.ink, spacing: 0, anchor: "end" })}
<line x1="${x}" y1="${base + 18}" x2="${W - x}" y2="${base + 18}" stroke="${t.line}"/>`;
  return svg(W, H, t, body);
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
mkdirSync("assets", { recursive: true });
for (const [mode, t] of Object.entries(THEMES)) {
  const out = (name, content) => writeFileSync(`assets/${name}-${mode}.svg`, content);
  out("header", header(t));
  out("work", sectionHead(t, { marker: "01 — WORK", word: "SELECTED", tail: "work.", note: "4 of 7 exhibits, full catalog on the site" }));
  for (const p of projects) out(`exhibit-${p.id}`, exhibit(t, p));
  out("stack", toolkit(t, stackGroups));
  out("contact", sectionHead(t, { marker: "03 — CONTACT", word: "CONTACT", tail: "me.", note: "Usually replies fast" }));
  for (const c of channels) out(`channel-${c.index}`, channel(t, c));
}
mkdirSync("brand", { recursive: true });
for (const [mode, t] of Object.entries(THEMES)) writeFileSync(`brand/linkedin-banner-${mode}.svg`, linkedinBanner(t));
console.log("assets written");
