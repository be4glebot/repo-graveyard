# Day art list: Lights On viewer

Purpose: every day (Lights On) image the app can draw, with exact sizes and alignment so painted files drop in without code changes. Sizes were read with a one-off read-only `sharp` metadata call on files under `public/art/` and `public/art/day/`. Nothing here is generated or edited.

Check status any time with `node scripts/check-day-art.mjs` (read-only). A missing new file prints `pending` and exits 0; a present file with the wrong size or alpha exits 1.

## 0. How day renders (read this first)

Lights On is a **read-only viewer**: one sprite per creature category, no séance, no Kiro export, no badges, no overrides. Clicking a sprite opens a simple info card.

- **Sprites:** every ghost uses `spirit`, every zombie `statue`, every risen `waking`, every coffin `keepsake`, regardless of decay stage. Size and opacity do not vary with decay. Tombstones keep `tomb-arch-fresh`. Mapping lives in `lib/day-sprites.ts`; the night path is unchanged.
- **Backgrounds:** day backgrounds are **painted plates** (`bg-far`, `place-sky`, `place-gate`, `place-crypt`) routed through `themeArt` and the `DAY_ART` table. The **`DayPalette` gradient is only the fallback** when a plate is missing, and the sun falls back to a CSS disc.
- **Fallbacks:** a missing day sprite falls back to the night art through `onError`. A missing plate falls back to `DayPalette`.
- Night art, tokens and tests do not change.

## 1. Status

Checked against `public/art/day/` (8 files on disk: `bird-fly`, `bird-perch`, `fg-frame`, `mausoleum`, `mg-fence-tile`, `mg-fence`, `place-ground`, `tomb-arch-fresh`).

| File | Size | Alpha | Status |
|---|---|---|---|
| `place-ground`, `mg-fence`, `mg-fence-tile`, `mausoleum`, `tomb-arch-fresh`, `fg-frame`, `bird-perch` | see section 3 | per file | done |
| `bg-far`, `place-sky`, `place-gate`, `place-crypt`, `sun`, `spirit`, `statue`, `waking`, `keepsake` | see section 2 | per file | **pending** (none on disk yet) |

## 2. The nine viewer files (to be supplied)

Format: file, exact size, alpha, night version, alignment, shared assets.

### 2.1 Painted plates (opaque)

| File | Size | Alpha | Night version | Alignment | Shared by |
|---|---|---|---|---|---|
| `day/bg-far.webp` | 1536x1024 | opaque | `bg-far.webp`: sky, castle on a cliff, hills | `<FadeArt>` `object-cover object-top` in a `-inset-[3%]` box; keep the horizon at about 52% to 62% of the height so the place links (centres at 20%, 48% to 50%, 78%) land on ground; leave `right-[24%] top-[8%]` clear for the sun | estate hub `Backdrop` |
| `day/place-sky.webp` | 1536x1024 | opaque | `place-sky.webp`: cloudy night sky with a painted moon | cut into three crops through `CropLayer` (`WORLD_ART.sky`): `high-air` focal 0.75, 0.14 (sun here); `mid-sky` focal 0.30, 0.50 flipped horizontally (no text or one-sided landmarks); `cloud-bank` focal 0.35, 0.86 offset x +0.30 (soft cloud). Max upscale 1.75 at 1920 px | Open Sky, empty sky, loading shell, travel preload |
| `day/place-gate.webp` | 1536x1024 | opaque | `place-gate.webp`: muddy path to an iron gate under a red dusk sky | `object-cover` with 4% bleed, so the central 80% holds everything important; gate near the centre; lower 40% open for creature rows and plaques | Garden Gate, loading shell, travel preload |
| `day/place-crypt.webp` | 1536x1024 | opaque | `place-crypt.webp`: vaulted stone hall with chains, candles, red banner | the same plate is cropped per chamber with flips and offsets of 25 to 30% (`WORLD_ART.crypt`); use a uniform interior with no single landmark; lower half is where coffin rows stand | Keepsake Vault, empty vault, loading shell, travel preload |

### 2.1b Landing plate (opaque, done)

| File | Size | Alpha | Alignment | Used by |
|---|---|---|---|---|
| `day/landing.webp` | 1536x1024 | opaque | `object-cover`, centred. Open sky in the upper-middle third (title), empty sky upper right (sun), castle through the open gate in the centre, open sunlit path in the lower 35% (input and buttons). Layout constants: `lib/landing-day.ts` | landing page `/` (always day; no night counterpart) |

### 2.2 Sun (transparent)

| File | Size | Alpha | Night version | Alignment | Shared by |
|---|---|---|---|---|---|
| `day/sun.webp` | 512x512 | transparent | `moon.webp` (512x512) | square, disc centred at about 70% to 80% of the canvas, soft halo fading to full transparency before the edge; `object-contain` in a round box; hub `right-[24%] top-[8%]` at 130 px, Open Sky at the painted-moon placement (about 125 to 175 px) | hub, Open Sky, empty sky (`Sun.tsx`, swapped in by `Moon.tsx`) |

### 2.3 Sprites (transparent, one per category)

Sizes match the night sprite for the least-decayed stage of each category.

| File | Size | Alpha | Night version | Alignment | Shared by |
|---|---|---|---|---|---|
| `day/spirit.webp` | 592x600 | transparent | `ghost-0.webp` (ghost-1..3 are 600x586, 600x583, 600x600) | drawn in a `140 x scale` px box (about 98 to 161 px wide); bottom-aligned; no baked ground shadow (`CreatureShadow` draws it); no baked text or one-sided lighting because the Open Sky mirrors about a third of ghosts | every ghost in hub, Open Sky, graveyard scenes |
| `day/statue.webp` | 600x600 | transparent | `zombie-0.webp` (zombie-1..4: 600x594, 600x597, 573x600, 600x598) | same box rules; a stone-statue reading of an abandoned project, no decay variants | every zombie in hub, Garden Gate, graveyard scenes |
| `day/waking.webp` | 590x600 | transparent | `risen.webp` | same box rules; a statue stirring, faint glow | every risen in hub, Garden Gate |
| `day/keepsake.webp` | 600x318 | transparent | `coffin.webp` | shown at its own aspect inside the box (decorative size 90 px in the hub); no baked ground shadow | every coffin in hub, Keepsake Vault |

## 3. Existing day files (done)

| File | Size | Alpha | Night version | Alignment | Shared by |
|---|---|---|---|---|---|
| `day/place-ground.webp` | 1536x1024 | opaque | `place-ground.webp` | Memorial Garden backdrop | Memorial Garden, loading shell |
| `day/mg-fence.webp` | 1536x595 | transparent | `mg-fence.webp` | gate centrepiece, `no-repeat`, `center bottom` | Memorial Garden, hub `Backdrop` |
| `day/mg-fence-tile.webp` | 266x595 | transparent | `mg-fence-tile.webp` | `repeat-x`, `auto 100%`, `0 bottom` | Memorial Garden, hub `Backdrop` |
| `day/mausoleum.webp` | 440x600 | transparent | `mausoleum.webp` | Memorial Garden centrepiece | Memorial Garden |
| `day/tomb-arch-fresh.webp` | 398x600 | transparent | `tomb-arch-fresh.webp` | arched tombstone, the one creature that keeps its own day art | Memorial Garden, hub (Ground place) |
| `day/fg-frame.webp` | 1536x1024 | transparent, centre 40% fully clear | `fg-frame.webp` | `100% 100%`, `-inset-[4%]`, foreground parallax | Memorial Garden, hub `Backdrop` |
| `day/bird-perch.webp` | 160x160 | transparent | none | perched bird accent | Memorial Garden |

`day/bird-fly.webp` is also on disk; it is not checked by the script.

## 4. Assets with no day art

| Asset | Why |
|---|---|
| `ghost-0..3`, `zombie-0..4`, `risen`, `coffin` | night only now; day uses the four single sprites above |
| `moon`, `fog-wisps`, `fog-wisps-thin` | not drawn in day (sun replaces the moon; no fog) |

## 5. Creature box facts (apply to all four sprites)

- Box size: `CREATURE_BASE_SIZE = 140` px, drawn at `140 x scale`, scale 0.7 to 1.15 (`SCATTER_SCALE_MIN/MAX`).
- Feet anchor: feet at `cy + size / 2`; plaques sit above (`plaqueLiftPx`).
- Hub representatives: 135 px for ghost, zombie and risen, 90 px for coffin and tombstone, up to 3 per place.
- Day shows sprites unfiltered (no depth brightness), so plates must be mid-tone enough for the pale sprites to read.

Verification run: metadata read from `public/art/*.webp` and `public/art/day/`; no file was written.
