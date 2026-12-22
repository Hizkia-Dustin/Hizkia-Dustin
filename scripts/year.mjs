// A year of GitHub contributions as a mountain range: each day is a summit, drawn as stacked contour lines.
// GITHUB_TOKEN=... node scripts/year.mjs <login> <output folder>   (run every night by .github/workflows/year.yml)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const [login, folder] = process.argv.slice(2);
const answer = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, "content-type": "application/json" },
  body: JSON.stringify({ query: "query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}", variables: { login } }),
});
const { data, errors } = await answer.json();
if (!data?.user) throw new Error(`No calendar for ${login}: ${answer.status} ${JSON.stringify(errors)}`);
const cal = data.user.contributionsCollection.contributionCalendar;
// letters of the portfolio's display face as outlines, so they look the same on every device
const GLYPHS = JSON.parse(readFileSync(new URL("./glyphs.json", import.meta.url), "utf8"));
mkdirSync(folder, { recursive: true });
draw("year.svg", false);
draw("year-m.svg", true);

function draw(name, mobile) {
  const W = mobile ? 800 : 1540, H = mobile ? 620 : 700, INK = "#f3e9e2", RED = "#ff2d5a", BASE = "#0e0808";
  const days = cal.weeks.flatMap((w, x) => w.contributionDays.map((d) => ({ n: d.contributionCount, date: d.date, x, z: new Date(d.date + "T00:00Z").getUTCDay() })));
  const weeks = cal.weeks.length, top = Math.max(1, ...days.map((d) => d.n));
  // height field, weeks across and weekdays deep
  const S = 5, PX = 5, PZ = 4, nx = (weeks + PX * 2) * S, nz = (7 + PZ * 2) * S;
  const field = new Float64Array((nx + 1) * (nz + 1));
  const live = days.filter((d) => d.n);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = i / S - PX, z = j / S - PZ;
    let h = 0;
    for (const d of live) {
      const dx = x - d.x, dz = z - d.z, r = Math.hypot(dx, dz * 0.8);
      if (r > 6) continue;
      const a = Math.atan2(dz, dx), tall = Math.pow(d.n / top, 0.62), wide = 0.75 + 1.1 * tall, ridge = 1 + 0.17 * Math.sin(3 * a + d.x) + 0.08 * Math.sin(7 * a - d.x * 2);
      h = Math.max(h, tall * Math.exp(-r / (wide * ridge))) + 0.05 * tall * Math.exp(-r * r / 3);
    }
    h += 0.02 * (Math.sin(x * 0.55 + z * 0.4) + Math.sin(x * 0.23 - z * 0.7) + 0.6);
    const edge = Math.min(1, Math.min(i, nx - i, j, nz - j) / S / 1.5);
    field[j * (nx + 1) + i] = h * edge - (edge < 0.01 ? 1 : 0);
  }
  const at = (i, j) => field[j * (nx + 1) + i];
  const seen = (i, j) => { const a = Math.max(0, Math.min(nx, i)), b = Math.max(0, Math.min(nz, j)), i0 = Math.min(nx - 1, a | 0), j0 = Math.min(nz - 1, b | 0), u = a - i0, v = b - j0; return at(i0, j0) * (1 - u) * (1 - v) + at(i0 + 1, j0) * u * (1 - v) + at(i0, j0 + 1) * (1 - u) * v + at(i0 + 1, j0 + 1) * u * v; };
  // looking down the range; near edge wider than the far one
  const ground = mobile ? 470 : 560, deep = mobile ? 190 : 250, high = mobile ? 250 : 330;
  const project = (i, j, h) => { const u = i / nx - 0.5, v = j / nz, s = 0.72 + 0.30 * v; return [W / 2 + u * W * s, ground - deep * (1 - v) * (1 - 0.18 * (1 - v)) + (mobile ? 40 : 50) * v - h * high * (0.72 + 0.28 * v)]; };
  // marching squares, segments chained into loops
  function loops(level) {
    const next = new Map(), key = (p) => p[0].toFixed(4) + "," + p[1].toFixed(4), pts = new Map();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], h = c.map(([a, b]) => at(a, b)), cut = [];
      for (let k = 0; k < 4; k++) { const a = h[k], b = h[(k + 1) % 4]; if ((a >= level) === (b >= level)) continue; const t = (level - a) / (b - a), p = c[k], q = c[(k + 1) % 4]; cut.push({ p: [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], out: a >= level }); }
      for (let k = 0; k + 1 < cut.length; k += 2) { const [a, b] = cut[k].out ? [cut[k], cut[k + 1]] : [cut[k + 1], cut[k]]; next.set(key(a.p), key(b.p)); pts.set(key(a.p), a.p); pts.set(key(b.p), b.p); }
    }
    const all = [];
    while (next.size) { let k = next.keys().next().value; const loop = []; while (next.has(k)) { loop.push(pts.get(k)); const n = next.get(k); next.delete(k); k = n; } const xs = loop.map((p) => p[0]); if (loop.length > 5 && Math.max(...xs) - Math.min(...xs) > 0.9) all.push(loop); }
    return all;
  }
  const inside = ([x, y], loop) => { let hit = false; for (let a = 0, b = loop.length - 1; a < loop.length; b = a++) { const [xa, ya] = loop[a], [xb, yb] = loop[b]; if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) hit = !hit; } return hit; };
  const LEVELS = 26, first = 0.045, step = (1.02 - first) / LEVELS;
  const roots = [], nest = [];
  for (let l = 0; l < LEVELS; l++) for (const loop of loops(first + step * l)) { const o = { l, loop, kids: [], near: Math.max(...loop.map((p) => p[1])) }; const mum = nest.filter((q) => q.l === l - 1).find((q) => inside(loop[0], q.loop)); (mum ? mum.kids : roots).push(o); nest.push(o); }
  const line = (o) => { const p = o.loop.map(([i, j]) => project(i, j, first + step * o.l)); let d = ""; p.forEach(([x, y], k) => { if (k % 2 && p.length > 30) return; d += (d ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1); }); return d + "Z"; };
  let art = "";
  const stack = (o) => { const t = o.l / LEVELS; art += `<path class="l" style="--l:${o.l}" d="${line(o)}" fill="${BASE}" stroke="${RED}" stroke-opacity="${(0.34 + 0.66 * Math.min(1, t * 1.7)).toFixed(2)}" stroke-width="${mobile ? 1.5 : 1.7}"/>`; o.kids.sort((a, b) => a.near - b.near).forEach(stack); };
  roots.sort((a, b) => a.near - b.near).forEach(stack);
  // the ground's own faint grid, one line a week
  let floor = "";
  for (let w = -PX; w <= weeks + PX; w += 1) { const a = project((w + PX) * S, 0, 0), b = project((w + PX) * S, nz, 0); floor += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`; }
  for (let z = 0; z <= nz; z += S) { const a = project(0, z, 0), b = project(nx, z, 0); floor += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`; }
  const word = (t, x, y, size, fill, anchor = "middle") => {
    const k = size / 100, wide = [...t].reduce((sum, c) => sum + GLYPHS[c][0], 0) * k;
    let at = x - (anchor === "middle" ? wide / 2 : 0), out = "";
    for (const c of t) { if (GLYPHS[c][1]) out += `<path transform="translate(${at.toFixed(1)} ${y.toFixed(1)}) scale(${k})" d="${GLYPHS[c][1]}"/>`; at += GLYPHS[c][0] * k; }
    return `<g fill="${fill}">${out}</g>`;
  };
  const MONTH = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const tag = (d) => `${+d.date.slice(8)} ${MONTH[+d.date.slice(5, 7) - 1]}`;
  // the three highest days, marked the way a map marks its summits
  let marks = ""; const peaks = [];
  for (const d of [...live].sort((a, b) => b.n - a.n)) { if (peaks.length === 3) break; if (peaks.every((p) => Math.abs(p.x - d.x) > (mobile ? 9 : 5))) peaks.push(d); }
  for (const d of peaks) { const i = (d.x + PX) * S, j = (d.z + PZ) * S, [x, y] = project(i, j, seen(i, j)-.03), s = mobile ? 30 : 34; marks += `<g class="m"><path fill="${INK}" d="M${x} ${y - 20}l7 12h-14z"/>${word(String(d.n), x, y - 30 - s * 0.62, s, INK)}${word(tag(d), x, y - 28, s * 0.5, RED)}</g>`; }
  // months along the near edge
  let months = "", last = -1;
  cal.weeks.forEach((w, x) => { const m = +w.contributionDays[0].date.slice(5, 7) - 1; if (m === last) return; last = m; if (x < 1 || x > weeks - 2 || (mobile && m % 2)) return; const [px, py] = project((x + PX) * S, nz, 0); months += word(MONTH[m], px, py + (mobile ? 34 : 36), mobile ? 21 : 20, "#a8938f"); });
  const total = cal.totalContributions.toLocaleString("en-US");
  writeFileSync(`${folder}/${name}`, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${total} contributions in the last year, drawn as contour lines"><style>@media (prefers-reduced-motion:no-preference){.l{animation:up 1s calc(var(--l)*70ms + .2s) cubic-bezier(.2,.8,.2,1) backwards}.m{animation:in .8s 2.3s backwards}}@keyframes up{from{opacity:0;transform:translateY(${mobile ? 22 : 30}px)}}@keyframes in{from{opacity:0}}</style><rect width="${W}" height="${H}" fill="${BASE}"/><path d="${floor}" stroke="${RED}" stroke-opacity=".13" fill="none"/>${art}${marks}${months}${word(total, mobile ? 40 : 58, mobile ? 78 : 86, mobile ? 58 : 62, INK, "start")}${word("CONTRIBUTIONS IN A YEAR", mobile ? 42 : 60, mobile ? 108 : 118, mobile ? 21 : 21, RED, "start")}</svg>`);
  console.log(name, total, peaks.map((p) => p.n + " " + tag(p)).join(", "), nest.length, "lines");
}
