// Read-only check of the daytime art in public/art/day/.
// Usage: node scripts/check-day-art.mjs
import { fileURLToPath } from "node:url";
import path from "node:path";

export const EXPECTED = {
  "place-ground": { width: 1536, height: 1024 },
  "mg-fence": { width: 1536, height: 595 },
  "mg-fence-tile": { width: 266, height: 595 },
  mausoleum: { width: 440, height: 600 },
  "tomb-arch-fresh": { width: 398, height: 600 },
  "fg-frame": { width: 1536, height: 1024 },
  "bird-perch": { width: 160, height: 160 },
  // Viewer art (task 16). Sizes come from the night counterparts in public/art/.
  "bg-far": { width: 1536, height: 1024 },
  "place-sky": { width: 1536, height: 1024 },
  "place-gate": { width: 1536, height: 1024 },
  "place-crypt": { width: 1536, height: 1024 },
  sun: { width: 512, height: 512 },
  landing: { width: 1536, height: 1024 },
  spirit: { width: 592, height: 600 },
  statue: { width: 600, height: 600 },
  waking: { width: 590, height: 600 },
  keepsake: { width: 600, height: 318 },
};

/** Files not painted yet. A missing one is "pending", not a failure. */
export const PENDING_OK = [
  "bg-far",
  "place-sky",
  "place-gate",
  "place-crypt",
  "sun",
  "spirit",
  "statue",
  "waking",
  "keepsake",
];

/** Opaque painted plates (night counterparts have no alpha). */
const OPAQUE_PLATES = ["place-ground", "bg-far", "place-sky", "place-gate", "place-crypt", "landing"];

/** Names that are absent and allowed to be absent. */
export function pendingNames(report) {
  return PENDING_OK.filter((name) => !report?.[name]);
}

/**
 * Pure comparison. report: { [name]: null | { width, height, hasAlpha,
 * minAlpha?, centreMaxAlpha? } }. Returns one message per problem.
 * Missing files in PENDING_OK are not problems.
 */
export function compareDayArt(report) {
  const problems = [];
  for (const [name, want] of Object.entries(EXPECTED)) {
    const got = report?.[name];
    if (!got) {
      if (!PENDING_OK.includes(name)) {
        problems.push(`${name}: file is missing or unreadable`);
      }
      continue;
    }
    if (got.width !== want.width || got.height !== want.height) {
      problems.push(
        `${name}: expected ${want.width}x${want.height}, got ${got.width}x${got.height}`,
      );
    }
    if (OPAQUE_PLATES.includes(name)) {
      if (got.hasAlpha && (got.minAlpha ?? 0) < 255) {
        problems.push(`${name}: expected fully opaque, found transparent pixels`);
      }
    }
    if (name === "fg-frame") {
      if (!got.hasAlpha) {
        problems.push(`${name}: expected an alpha channel, found none`);
      } else if ((got.centreMaxAlpha ?? 255) > 0) {
        problems.push(`${name}: centre region is not transparent`);
      }
    }
  }
  return problems;
}

async function inspect(sharp, file, name) {
  const img = sharp(file);
  const meta = await img.metadata();
  const info = { width: meta.width, height: meta.height, hasAlpha: Boolean(meta.hasAlpha) };
  if (OPAQUE_PLATES.includes(name) && info.hasAlpha) {
    const { data } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let min = 255;
    for (let i = 3; i < data.length; i += 4) if (data[i] < min) min = data[i];
    info.minAlpha = min;
  }
  if (name === "fg-frame" && info.hasAlpha) {
    const w = meta.width;
    const h = meta.height;
    const region = {
      left: Math.floor(w * 0.3),
      top: Math.floor(h * 0.3),
      width: Math.floor(w * 0.4),
      height: Math.floor(h * 0.4),
    };
    const { data } = await sharp(file)
      .ensureAlpha()
      .extract(region)
      .raw()
      .toBuffer({ resolveWithObject: true });
    let max = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > max) max = data[i];
    info.centreMaxAlpha = max;
  }
  return info;
}

async function main() {
  const { default: sharp } = await import("sharp");
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "art", "day");
  const report = {};
  for (const name of Object.keys(EXPECTED)) {
    try {
      report[name] = await inspect(sharp, path.join(dir, `${name}.webp`), name);
    } catch {
      report[name] = null;
    }
    const r = report[name];
    const absent = PENDING_OK.includes(name) ? "pending" : "MISSING";
    console.log(
      r ? `${name}: ${r.width}x${r.height} hasAlpha=${r.hasAlpha}` : `${name}: ${absent}`,
    );
  }
  const problems = compareDayArt(report);
  if (problems.length) {
    for (const p of problems) console.error(`MISMATCH ${p}`);
    process.exit(1);
  }
  const pending = pendingNames(report);
  console.log(
    pending.length
      ? `Day art OK (${pending.length} pending: ${pending.join(", ")})`
      : "Day art OK",
  );
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
