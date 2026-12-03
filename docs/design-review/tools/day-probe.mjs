// Day/night DOM probe at 1440x800: card title/link colours, gate card, whisper, header overlap.
// Run `npm run dev` first. Usage: node docs/design-review/tools/day-probe.mjs [--date YYYY-MM-DD]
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
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "day-probe-"))}`, "--no-first-run", "about:blank"], { stdio: "ignore" });

const PROBE = `(() => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
  const header = document.querySelector("header");
  const hb = header ? header.getBoundingClientRect() : null;
  const leaf = [...document.querySelectorAll("*")].filter((e) => e.children.length === 0 && /^(look up|rise to them|stroll the garden|walk the ground|visit the vault|descend to the crypt|open the garden gate|open the gate|the open sky|the restless sky|the memorial garden|hallowed ground|the garden gate|beyond the gate|the keepsake vault|the crypt)/i.test(e.textContent.trim()));
  const cards = leaf.map((e) => { const cs = getComputedStyle(e); const card = e.closest("a,button,[role=link]") ?? e.parentElement;
    return { text: e.textContent.trim().slice(0, 40), tag: e.tagName, color: cs.color, deco: cs.textDecorationLine, cardBg: getComputedStyle(card).backgroundColor, cardBorder: getComputedStyle(card).borderColor, cardShadow: getComputedStyle(card).boxShadow.slice(0, 60) }; });
  const whisper = document.querySelector('[role="status"]');
  const overlaps = hb ? [...document.querySelectorAll("a,button")].filter((el) => !header.contains(el)).map((el) => ({ el, b: el.getBoundingClientRect() }))
    .filter(({ b }) => b.width > 0 && b.height > 0 && b.top < hb.bottom && b.bottom > hb.top)
    .map(({ el, b }) => ({ text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40), top: Math.round(b.top), bottom: Math.round(b.bottom) })) : [];
  return { theme: document.querySelector("#scene-root")?.getAttribute("data-theme"), headerBottom: hb && Math.round(hb.bottom), cards,
    whisper: whisper ? { text: whisper.textContent.trim(), color: getComputedStyle(whisper).color, bg: getComputedStyle(whisper).backgroundColor, rect: r(whisper) } : null,
    legendHeadings: [...document.querySelectorAll("footer h2,footer h3,footer [class*=uppercase]")].slice(0, 4).map((e) => ({ t: e.textContent.trim().slice(0, 30), c: getComputedStyle(e).color })),
    belowHeaderOverlaps: overlaps };
})()`;

const click = (re, flags = "i") => `(() => { const b = [...document.querySelectorAll("button,[role=switch]")].find((b) => new RegExp(${JSON.stringify(re)}, "${flags}").test(b.textContent + (b.getAttribute("aria-label") ?? ""))); if (!b) return false; if (b.getAttribute("aria-pressed") !== "true") b.click(); return true; })()`;

try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/json/version`)).ok) break; } catch {} await sleep(250); }
  const cdp = await connectToPage(port);
  await cdp.send("Page.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 800, deviceScaleFactor: 1, mobile: false });
  const out = {};
  for (const [name, path, day] of [["be4glebot-night", "/g/be4glebot", false], ["be4glebot-day", "/g/be4glebot", true], ["estate-day", "/estate", true]]) {
    await cdp.send("Page.navigate", { url: "http://localhost:3000" + path });
    await sleep(9000);
    await cdp.evaluate(`(() => { [...document.querySelectorAll("button")].find((b) => /skip/i.test(b.textContent))?.click(); })()`);
    await sleep(1500);
    if (day) { await cdp.evaluate(click("lights on")); await sleep(2500); }
    // wait for a whisper (up to ~25 s)
    for (let i = 0; i < 25; i++) { if (await cdp.evaluate(`!!document.querySelector('[role="status"]')?.textContent.trim()`)) break; await sleep(1000); }
    out[name] = await cdp.evaluate(PROBE);
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(outDir, `${date}-probe-${name}-1440x800.png`), Buffer.from(data, "base64"));
  }
  console.log(JSON.stringify(out, null, 2));
  cdp.close();
} finally { proc.kill(); }
