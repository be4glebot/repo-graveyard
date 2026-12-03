// Day art/readability probe (task 18.3): night art loaded in day, plaque colours, pager colours, sprite opacity,
// landing screenshot. Run `npm run dev` first. Usage: node docs/design-review/tools/day-art-probe.mjs [--date YYYY-MM-DD]
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { connectToPage } from "./cdp.mjs";
import { browserCandidates } from "./capture.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const argDate = process.argv.indexOf("--date");
const date = argDate > 0 ? process.argv[argDate + 1] : new Date().toISOString().slice(0, 10);
const outDir = resolve("docs/design-review");
const browser = browserCandidates().find((p) => existsSync(p));
const port = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(browser, ["--headless=new", `--remote-debugging-port=${port}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "day-art-"))}`, "--no-first-run", "about:blank"], { stdio: "ignore" });

const ART = `(() => {
  const res = performance.getEntriesByType("resource").map((e) => decodeURIComponent(e.name)).filter((n) => /\\/art\\//.test(n)).map((n) => n.replace(/^.*?(\\/art\\/[^&?]*).*$/, "$1"));
  const night = [...new Set(res)].filter((n) => !/\\/art\\/day\\//.test(n) && /moon|fog-wisps|place-|bg-far|mg-fence|mausoleum|fg-frame/.test(n));
  const imgs = [...document.querySelectorAll("img")].map((i) => decodeURIComponent(i.currentSrc || i.src)).filter((s) => /moon|fog-wisps/.test(s));
  const bgs = [...document.querySelectorAll("*")].filter((e) => /moon\\.webp|fog-wisps/.test(getComputedStyle(e).backgroundImage)).map((e) => e.getAttribute("data-testid") || e.className.toString().slice(0, 40));
  return { nightResourcesLoaded: night, nightImgsInDom: imgs, nightBackgroundsInDom: bgs, theme: document.querySelector("#scene-root")?.getAttribute("data-theme") };
})()`;

const TEXT = `(() => {
  const effBg = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; const bi = getComputedStyle(e).backgroundImage;
    if ((c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent") || (bi && bi !== "none")) return { el: e.getAttribute("data-testid") || e.tagName, bg: c, bgImage: bi.slice(0, 60) }; } return null; };
  const effOp = (el) => { let o = 1; for (let e = el; e && e !== document.body; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return +o.toFixed(3); };
  const info = (e) => ({ t: e.textContent.trim().slice(0, 28), color: getComputedStyle(e).color, op: effOp(e), behind: effBg(e) });
  const leaves = (root) => [...root.querySelectorAll("*")].filter((e) => !e.children.length && e.textContent.trim());
  const tags = [...document.querySelectorAll('[data-testid="scatter-plaque"]')].slice(0, 4).map((p) => ({ own: { color: getComputedStyle(p).color, bg: getComputedStyle(p).backgroundColor }, leaves: leaves(p).map(info) }));
  const header = document.querySelector("header");
  const headerLeaves = header ? leaves(header).slice(0, 14).map(info) : [];
  const pager = [...document.querySelectorAll("*")].filter((e) => !e.children.length && /nearer the gate|further down the path|nearer|further/i.test(e.textContent)).slice(0, 4).map(info);
  const sprites = [...document.querySelectorAll("#scene-root img")].filter((i) => /art%2Fday|\\/art\\/day|ghost|zombie|risen|coffin|tomb/.test(decodeURIComponent(i.currentSrc || i.src))).map((i) => ({ src: decodeURIComponent(i.currentSrc || i.src).replace(/^.*url=/, "").slice(0, 40), op: effOp(i), own: getComputedStyle(i).opacity, rect: (() => { const b = i.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; })(), anims: i.getAnimations().length }));
  return { tags, headerLeaves, pager, sprites: sprites.filter((s) => s.op < 1), spriteTotal: sprites.length };
})()`;

const SKY = `(() => { const l = document.querySelector('[data-testid="estate-place-sky"]'); if (!l) return "no-place"; l.click(); return "clicked"; })()`;
const shot = async (cdp, name) => { const { data } = await cdp.send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(outDir, `${date}-${name}.png`), Buffer.from(data, "base64")); };

try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/json/version`)).ok) break; } catch {} await sleep(250); }
  const cdp = await connectToPage(port);
  await cdp.send("Page.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 800, deviceScaleFactor: 1, mobile: false });
  const out = {};

  // landing
  await cdp.send("Page.navigate", { url: "http://localhost:3000/" });
  await sleep(6000);
  out.landing = await cdp.evaluate(`(() => {
    const col = (e) => getComputedStyle(e).color;
    const imgs = [...document.querySelectorAll("img")].map((i) => decodeURIComponent(i.currentSrc || i.src).replace(/^.*url=/, "").replace(/&.*$/, ""));
    const bgs = [...document.querySelectorAll("*")].map((e) => getComputedStyle(e).backgroundImage).filter((b) => /url\\(/.test(b)).map((b) => b.slice(0, 80));
    const leaves = [...document.querySelectorAll("main *, footer *")].filter((e) => !e.children.length && e.textContent.trim()).slice(0, 14).map((e) => ({ t: e.textContent.trim().slice(0, 30), color: col(e), bg: (() => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor; if (c !== "rgba(0, 0, 0, 0)") return c; } return null; })() }));
    const sel = (s) => document.querySelector(s);
    return { backdropSrc: sel('[data-testid="landing-backdrop"] img') && decodeURIComponent(sel('[data-testid="landing-backdrop"] img').currentSrc).replace(/^.*url=/, "").replace(/&.*$/, ""), imgs, bgs,
      sun: !!sel('[data-testid="gate-sun"]'), sunImg: sel('[data-testid="gate-sun"] img') ? "present" : "absent",
      night: { fog: !!sel('[data-testid^="shell-fog"]'), moon: imgs.some((s) => /moon/.test(s)), nightTheme: !!sel("[data-theme='night']"), html: /candle|raven|vignette|flicker|fog-wisps/i.test(document.body.innerHTML.replaceAll("day-candle-ring", "").replaceAll("candle-400", "")) },
      leaves, resources: performance.getEntriesByType("resource").map((e) => decodeURIComponent(e.name)).filter((n) => /\\/art\\//.test(n)).map((n) => n.replace(/^.*?(\\/art\\/[^&?]*).*$/, "$1")) };
  })()`);
  await shot(cdp, "landing-day-1440x800");

  // estate map view, no toggling
  const argPath = process.argv.indexOf("--path");
  const mapPath = argPath > 0 ? process.argv[argPath + 1] : "/estate";
  await cdp.send("Page.navigate", { url: "http://localhost:3000" + mapPath });
  await sleep(9000);
  await cdp.evaluate(`(() => { [...document.querySelectorAll("button")].find((b) => /skip/i.test(b.textContent))?.click(); })()`);
  await sleep(1500);
  out.estateMap = await cdp.evaluate(ART);
  out.estateMapText = await cdp.evaluate(TEXT);
  out.skyClick = await cdp.evaluate(SKY);
  await sleep(300);
  out.skyEarly = await cdp.evaluate(TEXT);
  await sleep(6000);
  out.skyLate = await cdp.evaluate(TEXT);
  out.skyArt = await cdp.evaluate(ART);
  await shot(cdp, "sky-day-probe-1440x800");
  console.log(JSON.stringify(out, null, 2));
  cdp.close();
} finally { proc.kill(); }
