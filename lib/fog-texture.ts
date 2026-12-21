/**
 * Procedural fog texture, generated once per page on the client.
 *
 * A soft, horizontally seamless fBm (fractal value noise) tile drawn into an
 * offscreen canvas and cached as a data URL. The noise lives in the alpha
 * channel (the colour is a flat cool grey), and a vertical envelope fades it
 * out toward the top of the tile, so a fog band needs no CSS mask: it is a
 * plain `repeat-x` background on a layer that only ever animates `transform`.
 *
 * The grids are periodic in x, so the tile wraps with no seam; only low
 * octaves are used, so the result is already soft when stretched to 1000+ px
 * and needs no `filter: blur()`.
 */

/** Tile size in texture pixels. Displayed at roughly 2.5–3x, so it stays soft. */
export const FOG_TEX_W = 512;
export const FOG_TEX_H = 192;

let cached: string | null | undefined;

/** Deterministic PRNG (mulberry32) so every visit paints the same fog. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return smooth(t);
}

/** One octave of value noise on a `cx` x `cy` lattice, periodic in x. */
function octave(
  out: Float32Array,
  cx: number,
  cy: number,
  amp: number,
  rand: () => number,
): void {
  const lattice = new Float32Array(cx * (cy + 1));
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
  for (let y = 0; y < FOG_TEX_H; y++) {
    const fy = (y / FOG_TEX_H) * cy;
    const y0 = Math.floor(fy);
    const ty = smooth(fy - y0);
    for (let x = 0; x < FOG_TEX_W; x++) {
      const fx = (x / FOG_TEX_W) * cx;
      const x0 = Math.floor(fx) % cx;
      const x1 = (x0 + 1) % cx;
      const tx = smooth(fx - Math.floor(fx));
      const a = lattice[y0 * cx + x0];
      const b = lattice[y0 * cx + x1];
      const c = lattice[(y0 + 1) * cx + x0];
      const d = lattice[(y0 + 1) * cx + x1];
      const top = a + (b - a) * tx;
      const bottom = c + (d - c) * tx;
      out[y * FOG_TEX_W + x] += (top + (bottom - top) * ty) * amp;
    }
  }
}

/**
 * The fog tile's alpha channel (0..255), row-major `FOG_TEX_W` x `FOG_TEX_H`.
 * Pure and deterministic (seeded PRNG); no DOM. Periodic in x, so column 0
 * continues column W-1, and zero along the top row.
 */
export function fogAlphaField(): Uint8ClampedArray {
  const field = new Float32Array(FOG_TEX_W * FOG_TEX_H);
  const rand = prng(0x5eed);
  // Wide, flat lattices: fog banks are longer than they are tall.
  octave(field, 4, 2, 0.5, rand);
  octave(field, 8, 3, 0.28, rand);
  octave(field, 16, 6, 0.14, rand);
  octave(field, 32, 12, 0.08, rand);

  const alpha = new Uint8ClampedArray(FOG_TEX_W * FOG_TEX_H);
  for (let y = 0; y < FOG_TEX_H; y++) {
    // Thin at the top edge, full body through the lower half.
    const envelope = smoothstep(0, 0.7, y / (FOG_TEX_H - 1));
    for (let x = 0; x < FOG_TEX_W; x++) {
      const i = y * FOG_TEX_W + x;
      // Contrast curve: clumps of mist with clear gaps, never a flat sheet.
      alpha[i] = Math.round(smoothstep(0.24, 0.84, field[i]) * envelope * 255);
    }
  }
  return alpha;
}

/**
 * The fog tile as a data URL, or `null` on the server / without canvas.
 * Generated on first call (≈10 ms) and cached for the life of the page.
 */
export function fogTextureUrl(): string | null {
  if (cached !== undefined) return cached;
  if (typeof document === "undefined") return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = FOG_TEX_W;
    canvas.height = FOG_TEX_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      cached = null;
      return cached;
    }
    const alpha = fogAlphaField();
    const img = ctx.createImageData(FOG_TEX_W, FOG_TEX_H);
    const px = img.data;
    for (let i = 0; i < alpha.length; i++) {
      const o = i * 4;
      px[o] = 214;
      px[o + 1] = 218;
      px[o + 2] = 228;
      px[o + 3] = alpha[i];
    }
    ctx.putImageData(img, 0, 0);
    cached = canvas.toDataURL("image/png");
  } catch {
    cached = null;
  }
  return cached;
}

/** `useSyncExternalStore` plumbing: the texture never changes once made. */
export function subscribeFogTexture(): () => void {
  return () => {};
}

export function fogTextureServerSnapshot(): string | null {
  return null;
}
