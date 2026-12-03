// Lights On read-only viewer probe at 1440x800: sprite srcs per category, forbidden controls, info card.
// Run `npm run dev` first. Usage: node docs/design-review/tools/day-viewer-probe.mjs [--date YYYY-MM-DD]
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
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "day-viewer-"))}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
const SPRITES = `(() => {
  const imgs = [...document.querySelectorAll("button img")].filter((i) => decodeURIComponent(i.getAttribute("src") || "").includes("/art/"));
  const by = {};
  for (const i of imgs) {
    const raw = i.getAttribute("src");
    let cur = i.currentSrc || i.src;
    try { const u = new URL(cur); const q = u.searchParams.get("url"); cur = q ? decodeURIComponent(q) : u.pathname; } catch {}
    const key = (i.closest("[data-day-sprite]") ? "day-sprite" : "other") + " | requested=" + raw + " | shown=" + cur + " | loaded=" + (i.complete && i.naturalWidth > 0);
    by[key] = (by[key] ?? 0) + 1;
  }
  const attrSprites = [...document.querySelectorAll("[data-day-sprite]")].length;
  const text = (document.body.innerText || "").toLowerCase();
  const labels = [...document.querySelectorAll("button,a,[role=menuitem]")].map((e) => ((e.getAttribute("aria-label") || "") + " " + e.textContent).trim().toLowerCase());
  const forbidden = ["séance","seance","summon","kiro","badge","revive","seal","mark finished","undo"].map((w) => [w, labels.filter((l) => l.includes(w)).slice(0, 3)]).filter(([, l]) => l.length);
  return { theme: document.querySelector("#scene-root")?.getAttribute("data-theme"), imgCount: imgs.length, attrSprites, by, forbidden, draggable: document.querySelectorAll('[draggable="true"]').length };
})()`;
const CARD = `(() => {
  const c = document.querySelector('[data-testid="day-info-card"]');
  if (!c) return null;
  const a = c.querySelector("a");
  return { text: c.innerText, link: a && { href: a.href, target: a.target, rel: a.rel }, hint: c.querySelector('[data-testid="day-info-hint"]')?.textContent,
    buttons: [...c.querySelectorAll("button")].map((b) => b.getAttribute("aria-label") || b.textContent.trim()) };
})()`;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/json/version`)).ok) break; } catch {} await sleep(250); }
  const cdp = await connectToPage(port);
  await cdp.send("Page.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 800, deviceScaleFactor: 1, mobile: false });
  const out = {};
  const PLACES = [["sky", "sky"], ["ground", "ground"], ["gate", "gate"], ["crypt", "crypt"]];
  const targets = [];
  for (const [n, p] of [["estate", "/estate"], ["be4glebot", "/g/be4glebot"]]) for (const [pl, re] of PLACES) targets.push([`${n}-${pl}`, p, re]);
  for (const [name, path, placeRe] of targets) {
    await cdp.send("Page.navigate", { url: "http://localhost:3000" + path });
    await sleep(9000);
    await cdp.evaluate(`(() => { [...document.querySelectorAll("button")].find((b) => /skip/i.test(b.textContent))?.click(); })()`);
    await sleep(1500);
    await cdp.evaluate(`(() => { const b = [...document.querySelectorAll("button,[role=switch]")].find((b) => /lights on/i.test(b.textContent + (b.getAttribute("aria-label") ?? ""))); if (b && b.getAttribute("aria-pressed") !== "true") b.click(); })()`);
    await sleep(2500);
    const entered = await cdp.evaluate(`(() => { const t = document.querySelector('[data-testid="estate-place-${placeRe}"]'); if (!t) return false; t.click(); return true; })()`);
    await sleep(6000);
    const r = { entered, sprites: await cdp.evaluate(SPRITES) };
    // Click the first sprite button inside the scene.
    r.clicked = await cdp.evaluate(`(() => { const b = [...document.querySelectorAll('[data-testid="place-view"] button')].find((x) => x.querySelector("img")); if (!b) return null; b.click(); return b.getAttribute("aria-label"); })()`);
    await sleep(1200);
    r.card = await cdp.evaluate(CARD);
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(outDir, `${date}-viewer-${name}-day-card-1440x800.png`), Buffer.from(data, "base64"));
    out[name] = r;
  }
  console.log(JSON.stringify(out, null, 2));
  cdp.close();
} finally { proc.kill(); }
