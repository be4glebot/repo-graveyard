// Day-by-default check (task 17.9): scene opens in day, no veil, readable chrome, Lights Off cutscene frames,
// reduced-motion check. Run `npm run dev` first. Usage: node docs/design-review/tools/day-default-check.mjs [--date YYYY-MM-DD]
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
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "day-default-"))}`, "--no-first-run", "about:blank"], { stdio: "ignore" });

const PROBE = `(() => {
  const root = document.querySelector("#scene-root");
  const col = (el) => el ? getComputedStyle(el).color : null;
  const effOpacity = (el) => { let o = 1; for (let e = el; e && e !== document.body; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return +o.toFixed(3); };
  const anyFilter = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const f = getComputedStyle(e).filter; if (f && f !== "none") return f; } return "none"; };
  const sprites = [...document.querySelectorAll("#scene-root img")].filter((i) => /\\/art\\/day\\/|art%2Fday/.test(i.currentSrc || i.src)).slice(0, 400);
  const spriteOp = sprites.map((i) => effOpacity(i));
  const spriteFilters = [...new Set(sprites.map(anyFilter))];
  const vw = innerWidth, vh = innerHeight;
  const overlays = [...document.querySelectorAll("#scene-root *")].filter((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    return b.width >= vw * 0.95 && b.height >= vh * 0.95 && cs.position !== "static" && cs.backgroundColor !== "rgba(0, 0, 0, 0)"; })
    .map((e) => ({ tag: e.tagName, testid: e.getAttribute("data-testid"), bg: getComputedStyle(e).backgroundColor, op: getComputedStyle(e).opacity, z: getComputedStyle(e).zIndex }));
  const q = (sel) => [...document.querySelectorAll(sel)].slice(0, 3).map((e) => ({ text: e.textContent.trim().slice(0, 30), color: col(e), bg: getComputedStyle(e).backgroundColor, bgParent: getComputedStyle(e.parentElement).backgroundColor }));
  const header = document.querySelector('[data-testid="scene-header"]') ?? document.querySelector("header");
  const footer = document.querySelector("footer");
  return { theme: root?.getAttribute("data-theme"), spriteCount: sprites.length, spriteMinOpacity: spriteOp.length ? Math.min(...spriteOp) : null, spriteFilters, overlays,
    header: header ? { color: col(header), leaf: [...header.querySelectorAll("*")].filter((e) => !e.children.length && e.textContent.trim()).slice(0, 8).map((e) => ({ t: e.textContent.trim().slice(0, 24), c: col(e), bg: getComputedStyle(e.parentElement).backgroundColor })) } : null,
    plaqueName: q('[data-testid="plaque-name"]'), plaqueSub: q('[data-testid="plaque-sub"]'), scatterPlaque: q('[data-testid="scatter-plaque"]'),
    footer: footer ? { bg: getComputedStyle(footer).backgroundColor, leaf: [...footer.querySelectorAll("*")].filter((e) => !e.children.length && e.textContent.trim()).slice(0, 8).map((e) => ({ t: e.textContent.trim().slice(0, 24), c: col(e) })) } : null,
    themeTransitionPresent: !!document.querySelector('[data-testid="theme-transition"]') };
})()`;

const CARD = `(() => { const c = document.querySelector('[data-testid="day-info-card"]'); if (!c) return null; const cs = getComputedStyle(c);
  return { bg: cs.backgroundColor, color: cs.color, opacity: cs.opacity, shadow: cs.boxShadow.slice(0, 70), text: c.innerText.slice(0, 160),
    close: (() => { const b = c.querySelector("button"); return b ? { color: getComputedStyle(b).color, bg: getComputedStyle(b).backgroundColor, border: getComputedStyle(b).borderColor } : null; })() }; })()`;

const toggle = (expectChecked) => `(() => { const b = document.querySelector('button[role=switch][aria-label="Lights on"]'); if (!b) return "no-toggle";
  const p = b.getAttribute("aria-checked"); if (p === ${JSON.stringify(String(expectChecked))}) { b.click(); return "clicked"; } return "state:" + p; })()`;
const PLACE = `(() => { const l = document.querySelector('[data-testid="estate-place-sky"]'); if (!l) return "no-place"; l.click(); return "clicked"; })()`;
const CREATURES = `(() => [...document.querySelectorAll('#scene-root button, #scene-root [role=button], #scene-root a')].map((e) => ({ tag: e.tagName, label: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40), testid: e.getAttribute("data-testid"), r: (() => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; })() })).slice(0, 40))()`;

const shot = async (cdp, name) => { const { data } = await cdp.send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(outDir, `${date}-${name}.png`), Buffer.from(data, "base64")); };

async function load(cdp, path) {
  await cdp.send("Page.navigate", { url: "http://localhost:3000" + path });
  await sleep(9000);
  await cdp.evaluate(`(() => { [...document.querySelectorAll("button")].find((b) => /skip/i.test(b.textContent))?.click(); })()`);
  await sleep(1500);
}

try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/json/version`)).ok) break; } catch {} await sleep(250); }
  const cdp = await connectToPage(port);
  await cdp.send("Page.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 800, deviceScaleFactor: 1, mobile: false });
  const out = {};
  for (const [name, path] of [["estate", "/estate"], ["be4glebot", "/g/be4glebot"]]) {
    await load(cdp, path);
    const r = { defaultProbe: await cdp.evaluate(PROBE) };
    await shot(cdp, `day-default-${name}-1440x800`);
    // enter the Open Sky place, probe it, open a creature card
    r.place = await cdp.evaluate(PLACE);
    await sleep(6000);
    r.placeProbe = await cdp.evaluate(PROBE);
    await shot(cdp, `day-default-${name}-sky-1440x800`);
    r.clickables = await cdp.evaluate(CREATURES);
    r.cardClick = await cdp.evaluate(`(() => { const t = [...document.querySelectorAll('#scene-root button, #scene-root [role=button]')].find((e) => /ghost|creature|open|repo/i.test(e.getAttribute("aria-label") || "") && !/lights|sound|visit|gate|list/i.test(e.getAttribute("aria-label") || "")); if (!t) return null; t.click(); return t.getAttribute("aria-label"); })()`);
    await sleep(1200);
    r.card = await cdp.evaluate(CARD);
    await shot(cdp, `day-default-${name}-card-1440x800`);
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await sleep(500);
    if (name === "be4glebot") {
      // Lights Off cutscene frames
      r.toggle = await cdp.evaluate(toggle(true));
      await sleep(0);
      const t0 = Date.now();
      r.frames = {};
      for (const target of [500, 1700, 2200, 3200]) {
        const wait = target - (Date.now() - t0); if (wait > 0) await sleep(wait);
        const at = Date.now() - t0;
        r.frames[target] = { actualMs: at, theme: await cdp.evaluate(`document.querySelector("#scene-root")?.getAttribute("data-theme")`),
          layers: await cdp.evaluate(`[...document.querySelectorAll('[data-testid^="tt-"]')].map((e) => e.getAttribute("data-testid") + ":" + getComputedStyle(e).opacity)`) };
        await shot(cdp, `lights-off-${name}-${target}ms-1440x800`);
      }
      await sleep(1500);
      r.afterNight = (({ theme, spriteCount, header }) => ({ theme, spriteCount, header: header?.leaf?.slice(0, 3) }))(await cdp.evaluate(PROBE));
      // reduced motion
      await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
      r.toggleBack = await cdp.evaluate(toggle(false));
      await sleep(100);
      r.reduced = { mid: await cdp.evaluate(`[...document.querySelectorAll('[data-testid^="tt-"]')].map((e) => e.getAttribute("data-testid") + ":" + getComputedStyle(e).opacity)`),
        reducedAttr: await cdp.evaluate(`document.querySelector('[data-testid="theme-transition"]')?.getAttribute("data-reduced")`) };
      await shot(cdp, `reduced-motion-be4glebot-100ms-1440x800`);
      await sleep(600);
      r.reduced.after = { theme: await cdp.evaluate(`document.querySelector("#scene-root")?.getAttribute("data-theme")`), transitionPresent: await cdp.evaluate(`!!document.querySelector('[data-testid="theme-transition"]')`) };
      await cdp.send("Emulation.setEmulatedMedia", { features: [] });
    }
    out[name] = r;
  }
  console.log(JSON.stringify(out, null, 2));
  cdp.close();
} finally { proc.kill(); }
