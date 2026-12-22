// Renders every hologram to holo/<name>-<theme>.webp. Needs Chrome, ffmpeg and the portfolio checked out next door.
// node scripts/holo/render.mjs <dark|light> [only,these] [--still]
import { spawn, execFileSync } from "node:child_process";
import http from "node:http";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { SCENES } from "./scenes.mjs";

const [, , theme, only = "", flag] = process.argv, still = flag === "--still", FPS = 10;
const port = theme === "dark" ? 3211 : 3212, debug = port + 6200;
const roots = { "/app/node_modules/three/": "../porto-app/node_modules/three/", "/app/src/lib/": "../porto-app/src/lib/", "/": "scripts/holo/" };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json" };
const server = http.createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname), root = Object.keys(roots).find((r) => path.startsWith(r)), file = normalize(path.slice(root.length));
  if (file.startsWith("..")) return res.writeHead(403).end();
  try { const body = await readFile(roots[root] + file); res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" }).end(body); } catch { res.writeHead(404).end(); }
}).listen(port, "127.0.0.1");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", [`--remote-debugging-port=${debug}`, "--headless=new", `--user-data-dir=${join(tmpdir(), "hz-holo-" + theme)}`, "--no-first-run", "--use-angle=d3d11", "--ignore-gpu-blocklist", "about:blank"], { stdio: "ignore" });
let page; for (let i = 0; i < 60 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${debug}/json/list`)).json()).find((t) => t.type === "page"); } catch { await sleep(200); } }
const ws = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map(); let id = 0;
await new Promise((r) => ws.addEventListener("open", r));
ws.addEventListener("message", ({ data }) => { const m = JSON.parse(data); waiting.get(m.id)?.(m); waiting.delete(m.id); });
const send = (method, params) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => { const { result } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description); return result.result.value; };
await send("Page.enable", {}); await send("Page.navigate", { url: `http://127.0.0.1:${port}/scene.html` });
for (let i = 0; i < 80 && !(await run("!!window.ready")); i++) await sleep(150);

mkdirSync("holo", { recursive: true });
const png = async (t, T) => Buffer.from((await run(`frame(${t},${T})`)).split(",")[1], "base64");
for (const [name, scene] of Object.entries(SCENES)) {
  if (only && !only.split(",").includes(name)) continue;
  await run(`stage(${JSON.stringify({ ...scene, theme })})`);
  const dir = mkdtempSync(join(tmpdir(), "holo-")), T = scene.seconds;
  if (still) { writeFileSync(`holo/test-${name}-${theme}.png`, await png(0, T)); continue; }
  for (let i = 0; i < T * FPS; i++) writeFileSync(join(dir, String(i).padStart(4, "0") + ".png"), await png(i / FPS, T));
  const ff = (...rest) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...rest]);
  ff("-framerate", String(FPS), "-i", join(dir, "%04d.png"), "-c:v", "libwebp_anim", "-pix_fmt", "yuva420p", "-q:v", String(scene.quality), "-compression_level", "3", "-loop", "0", `holo/${name}-${theme}.webp`);
  ff("-i", join(dir, "0000.png"), "-c:v", "libwebp", "-pix_fmt", "yuva420p", "-q:v", "75", `holo/${name}-still-${theme}.webp`);
}
ws.close(); chrome.kill(); server.close(); process.exit(0);
