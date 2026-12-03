// Probe the top-right controls row (input, Visit, Lights, Sound, View as list) in day. Run `npm run dev` first.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connectToPage } from "./cdp.mjs";
import { browserCandidates } from "./capture.mjs";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = browserCandidates().find((p) => existsSync(p));
const port = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(browser, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "day-ctl-"))}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/json/version`)).ok) break; } catch {} await sleep(250); }
  const cdp = await connectToPage(port);
  await cdp.send("Page.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 800, deviceScaleFactor: 1, mobile: false });
  await cdp.send("Page.navigate", { url: "http://localhost:3000/g/be4glebot" });
  await sleep(12000);
  await cdp.evaluate(`(() => { [...document.querySelectorAll("button")].find((b) => /skip/i.test(b.textContent))?.click(); })()`);
  await sleep(2000);
  console.log(JSON.stringify(await cdp.evaluate(`(() => [...document.querySelectorAll("header input, header button, header [role=switch]")].map((e) => {
    const cs = getComputedStyle(e); let op = 1; for (let p = e; p; p = p.parentElement) op *= parseFloat(getComputedStyle(p).opacity);
    return { t: (e.getAttribute("aria-label") || e.textContent || e.placeholder || "").trim().slice(0, 24), color: cs.color, bg: cs.backgroundColor, effOpacity: +op.toFixed(2), disabled: e.disabled }; }))()`), null, 1));
  cdp.close();
} finally { proc.kill(); }
