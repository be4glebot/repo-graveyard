---
inclusion: fileMatch
fileMatchPattern: ["components/**/*.tsx", "app/**/*.tsx", "app/**/*.css", "data/estate.json"]
---

# Design System: Repo Graveyard

## The one rule
**Every spooky effect must encode real data.** Nothing is decoration only. If a judge asks "why does that ghost flicker?" the answer is always a fact about the repo. This is what the Costume Contest asks for: design elements that enhance function.

| Visual | Encodes |
|---|---|
| Ghost glow brightness | recency of the last push |
| Ghost translucency, tattered edges, flicker rate | days quiet (ghost decay level 0–3) |
| Risen: faint glow, standing, walking toward the sky | revived but not yet pushed to; countdown shown |
| Zombie decay (skin tone, limp, missing parts) | time abandoned (zombie decay level 0–4) |
| Zombie distance from the gate | freshness: newest zombies stand nearest the gate (easiest to revive) |
| Tombstone size | stars, gently scaled and capped (so one popular repo doesn't dwarf the rest) |
| Moss and cracks on tombstones | days quiet |
| Chained coffin | scrapped on purpose |
| Moon brightness | overall health: share of ghosts vs zombies |
| Fog density | number of zombies (more limbo, more fog) |

## Visual reference
The approved mockups are HTML files in `docs/design-canvas/` (open them with #File or in a browser). Match them for layout zones, palette, typography, copy tone, states and decay steps. Creature *art* comes from `public/art/` images (see Creature art below); the vector creatures on the boards are placeholders.

| Board | File | Used by |
|---|---|---|
| Graveyard scene | `Main.dc.html` | Spec 2 |
| Creature sheet (every decay level) | `Creatures.dc.html` | Spec 2 |
| Landing (castle gate, sound choice) | `Landing.dc.html` | Spec 2 |
| Lights-out opening (6 steps, timings) | `LightsOut.dc.html` | Spec 2 |
| Empty, loading and error states | `States.dc.html` | Spec 2, 3, 4 |
| Mobile | `Mobile.dc.html` | Spec 2, 3, 6 |
| Detail panel + séance | `Seance.dc.html` | Spec 3, 4 |
| Verdicts: revive, seal, rest | `Verdicts.dc.html` | Spec 3, 10 |
| Revive in Kiro | `ReviveInKiro.dc.html` | Spec 6 |
| Badges, profile card, share card | `Badges.dc.html` | Spec 7 |
| Owner mode | `OwnerMode.dc.html` | Spec 10 |

## Mood
**Gothic Dracula-castle suspense. No jumpscares, ever.** Anticipation and atmosphere beat shocks. Think an old Hammer-horror matte painting: a castle on a cliff with one blood-red window, storm clouds, a moon that reddens, wrought-iron gates with spear tips, stone pillars, ravens with red eyes, cobwebs in the corners, blackletter on the gate. Menacing and grand, never gory, never cartoon-goofy. Suspense comes from slowness, darkness and things that watch (eyes, ravens, a flickering window). Restraint is still the polish: effects are tuned so the facts stay readable.

## Palette (define as Tailwind v4 `@theme` tokens in app/globals.css; never hardcode hex in components)
- `night-950` #070910 (page background), `night-900` #0d1220, `night-800` #161d31 (panels)
- `moon-100` #ecead9 (primary text, moonlight), `moon-300` #b9b6a3 (secondary text)
- `ghost-300` #9fe7ff (ghost glow, cool and alive)
- `zombie-400` #8fb359 (sickly green, used sparingly)
- `iron-500` #6b7280 (coffin chains, metal)
- `candle-400` #f4b860 (warm accent: focus rings, primary buttons, highlights)
- `blood-500` #b23a48 (errors and danger)
- `crimson-700` #6e0f1f, `crimson-500` #9b1c31 (primary buttons, turning-soon notice, active states), `crimson-400` #c22a3e (the castle's red window, raven eyes, wordmark glow), `crimson-200` #ff8a98 (crimson text on dark)
- `stone-800` #1d1b24, `stone-700` #26242f, `iron-900` #151a26 (pillars, gate, fences)
- `bloodmoon-100` #eccbbd (moon when health < 0.5)
Check contrast: body text on `night-900` must meet WCAG AA.

## Typography
- **Wordmark only:** "UnifrakturMaguntia" (blackletter) for "Repo Graveyard", with a soft crimson glow. Nowhere else; blackletter is unreadable at length.
- **Headings, labels, buttons, badges:** "Cinzel" (engraved Roman capitals, letter-spaced, uppercase).
- **Narrative / epitaphs / whispers / séance:** "IM Fell English" (italic for spoken lines). Never Creepster-style novelty fonts.
- **UI text:** a clean sans (e.g. "Inter").
- **Facts and numbers:** a monospace (e.g. "JetBrains Mono"), so data reads as data.
- Load via `next/font`.

## The signature moment: the lights-out opening
Every graveyard opens the same way (skippable with a "Skip" button, any key, or a click; ~6 s total). It is built for suspense: hold the darkness longer than feels comfortable.

| Time | Visual | Sound |
|---|---|---|
| 0.0 s | The **daytime estate** (the same world in warm light, as in Lights-on mode). Doubles as the loading state: "Counting the graves… N%". | fluorescent hum |
| 1.0 s | Lights fail: the daylight flickers 4 times, the warm wash drains, and the oldest graves bleed to crimson | buzz, three pops |
| 2.2 s | Total black. A pair of red eyes opens center, blinks once; two smaller pairs appear in the corners. "YOU LEFT THEM HERE…" fades in (Cinzel, crimson) | silence, a held breath |
| 3.8 s | Lightning: a white flash and bolt reveal the castle on the cliff, screen shakes ~0.5 s | thunder crack, rain begins |
| 4.7 s | Blood moon rises behind the clouds (red only if the undead outnumber the living), castle windows light, candles light one by one, wordmark burns in | match strikes, distant bell |
| 6.2 s | The estate appears: tombstones and coffins first, zombies rise, ghosts materialize last; summary line fades in | ambient bed (rain, wind, ravens, low organ drone) |

- **Lights on** (header button) plays it in reverse: candles snuff, lights buzz back on, the daytime estate returns. Same scene, same data, same camera and selection; only the light changes. The plain register table lives on as "View as list" (see below).
- Reduced motion: skip straight to a 300 ms crossfade, no flicker, no shake, no lightning.
- Return visits within a session: offer "Skip intro" by default after the first view.

### Lights on is the daytime world
Lights on shows the same world in warm light, not a different page. The day theme swaps tokens (warm haze, soft light, no fog, no lantern cursor) and keeps the camera, selection, filters and data exactly as they were. Lights On is a read-only viewer: there is no séance, no Kiro export, no badges and no overrides (no revive, seal, ritual or drag-to-move). Each creature category has one painted sprite, the same at every decay stage (spirit for ghosts, statue for zombies, waking for risen, keepsake for coffins, the fresh arch for tombstones), at a fixed size and opacity. Clicking a creature opens a simple info card (name, description, language, "last tended" wording, stars, "Open on GitHub") with the hint "Turn the lights off to hold a séance." Backgrounds (far backdrop, sky, gate, crypt, ground, fence, frame, sun, perched and flying birds) use painted day plates, and a world falls back to the warm `DayPalette` wherever a day file is missing. "View as list" stays available in day as a read-only accessibility view. Day copy stays kind and warm: the loading, opening and dialog strings never turn dark. It must look finished and inviting, never washed out or like a debug view.

### Day by default, and the theme cutscenes
The scene (`/g/[user]`, `/estate`) opens in day by default. Lights Off is opt-in through the Lights toggle and the choice is session-only (never saved). The landing page is handled separately.
- **Lights Off cutscene (~3 s):** the sun sets and the sky turns dusk orange then purple; the screen darkens with two flickers like failing lights; one lightning flash; fog rolls in from the bottom and the moon rises; the night scene fades in under the fog, then the fog thins to normal.
- **Lights On sunrise (~1.2 s):** a gentle sunrise back to the day scene.
- Click or Esc skips straight to the final state. `prefers-reduced-motion` uses a 200 ms crossfade instead. The Lights toggle is disabled while a cutscene plays, and the theme can never get stuck mid-transition.
- No thunder sound exists yet: the project has no sound helper, so the lightning flash is silent for now.
- **Day readability rule:** in day, text is dark warm ink on solid or near-solid cream panels (background opacity at least 0.9), and every text element meets WCAG AA contrast (4.5:1 for body text, 3:1 for large text) against what is actually behind it. No veil, wash or filter sits above creatures or chrome.

### Whispers
Occasional italic whispers (IM Fell, dark translucent box, center of the scene) narrate real data, one at a time, at most one every ~20 s, auto-fading: "habit-tracker is still waiting for you…", "api-server grows cold…" (turning soon), "Something stirs near the crypt…" (a coffin was just sealed). Announced politely to screen readers (`role="status"`), never blocking clicks, and switchable off with motion.

## Atmosphere layers (back to front)
Sky (gradient toward a bruised crimson at the horizon) → stars (twinkle) → moon (brightness = health; turns blood-red `bloodmoon-100` when zombies + risen outnumber ghosts + tombstones) → storm clouds drifting across the moon (set dressing) → bats → castle silhouette on the cliff (set dressing: amber windows, one flickering, one red window that never goes out) → hills → dead tree framing the left edge → ground → cemetery, crypt, wrought-iron fence with spear tips, stone pillars, gothic arch gate → ravens on the gate pillars (red eyes, set dressing) → creatures → fog (density = zombie count) → lightning flash (frequency = number of ancient zombies; none if zero) → vignette (inset shadow with a faint crimson tint) → cobwebs in the top corners → film grain (SVG noise, ~7% opacity). Set dressing (castle, clouds, bats, ravens, tree, cobwebs, grain, vignette) must stay dark and low-contrast and never compete with creatures.

## Motion
- Library: Framer Motion for UI and creature motion; SVG filters (`feTurbulence` + `feDisplacementMap`) for wispy, tattered ghost edges.
- Idle motion is slow and calm (ghosts bob on 3–6 s loops, staggered so they never sync). Decay adds irregular flicker, not faster bobbing.
- Every creature reacts on hover/focus (ghost turns toward the cursor, zombie lurches, chains rattle, candle on a tombstone flares).
- Signature moments, each under 1.5 s:
  - **Lights out**: the opening sequence (see The signature moment).
  - **Revive**: zombie stands up, a burst of light, becomes Risen (and later a ghost on the first push).
  - **Seal**: chains wrap the coffin and lock with a thud.
  - **Rest**: zombie walks through the gate and becomes a tombstone (when marked finished).
- `prefers-reduced-motion`: no bobbing, flicker or fog drift; decay is shown with static styling (opacity, tattered outline) instead.

## Turning soon
A crimson notice near the top of the scene for ghosts within 30 days of turning: dark crimson fill (`crimson-700` at ~35%), `crimson-400` border with a soft red glow, the ghost's name and a countdown ("api-server turns in 9 days. It can still be saved." / "Go to it →"). Clicking it opens that ghost's panel. It's the "I need to get work done" moment: impossible to miss, full of dread, but never a jumpscare.

## Scene layout
- Layered 2D parallax: sky + moon → distant hills → cemetery fence → ground → foreground fog. Subtle parallax on mouse move.
- Ghosts in the sky band, risen climbing between ground and sky, tombstones inside the fence, coffins in a separate crypt plot at the edge, zombies outside the fence.
- Labels: every creature shows its repo name on hover/focus (and always in the day theme); the 5 most important (turning soon, newest zombies) show names by default.
- **100+ repos:** never let the scene break. Cap visible creatures per zone; extras collapse into a group ("+14 more zombies") that expands into a list.
- Mobile: the scene becomes a vertical scroll of zones (sky, cemetery, crypt, outside the fence).

## Detail panel (clicking a creature)
- The camera eases toward the creature and a panel slides in, styled as an old record (parchment-dark paper, serif heading, mono facts).
- Order: name + state → key facts → AI diagnosis → direction (Revive plan / Seal eulogy / epitaph) → copy buttons.
- Facts are visually separated from AI prose so users can tell data from interpretation.

## The heartbeat
A thin EKG line across the top of the detail panel, drawn from 52 weekly commit counts. Each week is a beat whose height is that week's commits; weeks with no commits are flat. Draw it on with a stroke-dash animation when the panel opens. Ghosts' lines end in a soft glowing dot that pulses; zombies' lines run flat into a single long tone (a held sine note, only if sound is on). Same `ghost-300` / `zombie-400` colors as the creature.

## The séance
The signature screen. When the user clicks "Summon the ghost":
- The scene dims to near-black except the ghost, which drifts to the center; candles flare around the panel edge.
- The ghost's words appear one phrase at a time (typewriter, ~30 ms/char, skippable on click/keypress) in the display serif, larger than body text.
- Evidence (commit SHAs, file names, branches) renders inline as small mono chips; hover shows the commit message, click opens it on GitHub.
- Follow-up questions are an input styled as writing on a Ouija-style board edge, with 3 suggested questions as chips. Show "2 questions left".
- If data is missing, the ghost says so in character ("my memory of that branch has faded"). Never fake it.
- Reduced motion: no drift or typewriter; text appears at once.

## The Haunted Estate
Same scene, populated from fixtures, with a small brass plaque in the corner: "Sample estate. Enter your own name at the gate." It should show every state and decay level, plus at least one perfect séance, so it doubles as the demo-video set.

## Empty, loading and error states (these get judged too)
- Loading: the daytime estate's "Counting the graves… N%" state (warm day copy when Lights on is active), then the lights-out opening; never a spinner.
- User with no repos: an empty, peaceful cemetery under a full moon: "Nothing buried here yet."
- User with only ghosts: "All your projects are alive. Rare. Respect."
- Unknown username: the gate stays locked: "No one by that name rests here."
- Rate limited: "The spirits are tired. Try again in a few minutes." with the Haunted Estate link.

## Creature art
Performance: SVG filters are costly; use them on hovered, on-screen hero creatures, not all 100 (see tech.md performance budget).

**Painted art, data-driven motion.** The look is rough and dreary (scratchy ink, charcoal, grime), never smooth vector, cute or realistic.
- Creature and backdrop images live in `public/art/` as WebP, named: `ghost-0`…`ghost-3`, `zombie-0`…`zombie-4`, `risen`, `tomb-arch-fresh` (more tombstone variants may be added as `tomb-{arch|cross|gothic}-{fresh|old}`; until then old stones reuse `tomb-arch-fresh` darker and tilted), `coffin`, `mausoleum`, and three parallax plates: `bg-far` (sky + castle + hills, opaque), `mg-fence` (gate centerpiece) with `mg-fence-tile` repeated horizontally to fill the width, and `fg-frame` (tree + thorns, transparent); plus `place-sky`, `place-gate`, `place-ground`, `place-crypt`, `fog-wisps`, `fog-wisps-thin` (see below). Reference composition: `docs/design-canvas/ArtPreview.dc.html`.
- Creature components choose the image from state + decay level (the data), then add motion in code: ghosts bob and sway, flicker by decay, glow by recency; zombies shamble with speed by decay; risen pulses cyan. Use `next/image` with explicit sizes.
- Depth: `bg-far` moves least, `mg-fence` more, `fg-frame` most, following the pointer (and a slow idle drift); off with reduced motion. Darken plates with filters so creatures stay the brightest thing on screen. Film grain stays code-drawn.
- **Behavior encodes decay too** (all transform/opacity, so it stays cheap; see `docs/design-canvas/ArtPreview.dc.html`):
  - ghost 0 healthy: slow drifting path across its patch of sky, breathing scale, a soft animated ripple (SVG turbulence) on the shroud
  - ghost 1 fading: drifts the other way, opacity slowly pulses
  - ghost 2 flickering: blinks out and reappears a short distance away, with a stutter as it returns
  - ghost 3 about to turn: sinks toward the ground and glitches with a brief red/cyan split every few seconds
  - zombies 0–2: lurch in place (rotate from the feet, a step forward, pull back), slower as decay rises
  - zombies 3–4: mostly still, with a sudden twitch every few seconds
  - Hover/focus: the creature turns slightly toward the pointer and its glow brightens; never a lunge or jumpscare.
  - Ambient events (at most one every ~20 s, data-driven like whispers): a healthy ghost glides across the sky, a zombie stops and turns its head, a candle gutters on an old tombstone.
  - Stagger every loop with per-creature delays so nothing moves in sync. Reduced motion: all of it stops; decay still shows through the image and opacity.
  - Optional upgrade if time allows: cut the hero zombie into layers (head, reaching arm, body) for a head loll and arm reach, or rig it in Rive. Time-box to 2 days.
- Moon (color = health), fog (density = zombies) and lightning (frequency = ancient zombies) stay drawn in code because they show data.
- Until an image exists, fall back to the placeholder vector creatures in `docs/design-canvas/` so nothing is blocked on art.

### Place backgrounds and fog (Spec 2C)
- Each place has its own painted backdrop, used `background-size: cover` and darkened with a filter so creatures stay the brightest thing: `place-sky` (ghosts, brightness ≈0.8), `place-gate` (zombies + risen, ≈0.85), `place-ground` (tombstones, ≈0.55, it is the greenest and brightest plate), `place-crypt` (coffins, ≈0.7). Add a top and bottom dark gradient for header and pager legibility.
- `place-sky` has a painted moon at image coordinates x 75%, y 14%, diameter ≈6.5% of image width. The data-encoding moon is drawn exactly over it (compute its position with the same cover math as the backdrop) so its colour still shows overall health.
- Fog uses two transparent strips repeated horizontally and drifting: `fog-wisps` (dense, far, behind the creatures, ~90 s per loop, one direction) and `fog-wisps-thin` (near, in front of the creatures' feet, ~55 s, the other direction, low opacity). Opacity still encodes zombie count (0 iff 0 zombies). Paused under reduced motion.
- Creatures are never in a grid: positions come from a seeded hash of the repo name inside depth rows (back, middle, front). Nearer means larger (scale ≈0.7 → 1.15) and brighter; about a third are mirrored. Name plaques sit in a layer above all creatures so they never get covered. Fresh zombies wander a few pixels left and right. Reference: `docs/design-canvas/PolishGate.dc.html` and `PolishPlaces.dc.html`.
- Lights-off cursor: a lantern. A warm radial light follows the pointer (≈300 px radius, slight flicker) and the rest of the scene falls to near-black; keyboard focus moves the light to the focused creature; reduced motion keeps the light but drops the flicker.

## Design QA loop
Run `/design-review` (a manual steering file) at milestones: it uses a Playwright MCP server to screenshot every key screen at desktop and mobile widths and critiques them against this file. Run `/a11y-review` for accessibility. Keep before/after screenshots in `docs/design-review/` for the write-up.

## "Lights on" mode
A toggle (like turning on a lantern) that shows the same scene as a daytime world: warm light, no fog or lantern cursor, painted day art where it exists, and the same data and state. The register table remains available as the "View as list" accessibility view (a dialog opened from the header and the mobile menu). It's for accessibility, fast scanning, and judges who want to verify the data.

## Sound
- **Opt-in at the landing page:** "Enter with sound" / "In silence". That click is the user gesture that unlocks audio for the whole session (browsers block autoplay; last year's Séance solved it the same way). A speaker toggle stays in the scene header. Remember the choice in localStorage.
- **One audio manager** (`lib/audio.ts`, client-only): Web Audio API, a master gain with mute, per-category volumes, and de-duplication so rapid hovers never stack sounds. Respect the mute toggle instantly. Never play sound before the opt-in.
- **Sources: a mix.** Synthesized in code with Web Audio (no licensing risk): ambient drone, wind (filtered noise), heartbeat, bell, flatline tone, buzz/pops. CC0 recordings (e.g. Freesound's CC0 filter) for: zombie groan, chain rattle and lock click, thunder, match strike, owl, crickets, whisper. Every file is listed with its source and license in `public/sounds/CREDITS.md`. Keep each file small (mono, ≤ 100 KB, compressed).
- **Sound map:**

| Event | Sound |
|---|---|
| Scene ambient bed | low drone + wind + crickets, owl every ~40 s |
| Ghost about to turn | one distant bell toll per such ghost when the scene opens |
| Hover ghost / zombie / tombstone / coffin | soft whisper / low groan / candle crackle / chain rattle (quiet, max one at a time) |
| Open detail panel | page rustle |
| Heartbeat line draws | one soft thump per active week drawn; a held flatline tone over the quiet weeks (zombies) |
| Séance text appears | faint whisper under the typewriter, planchette scrape on each evidence chip |
| Revive | thunder crack + rising choir swell (~1.5 s) |
| Seal | chains whip, lock click, coffin thud |
| Mark finished | gate creak, stone settling |
| Lights on / off | electrical buzz + pops (reverse for on) |

- **Accessibility:** sound never carries information alone; every sound event has a visible counterpart.

## Trademarks and assets
- Don't use GitHub's logo or Octocat artwork anywhere in the UI or the demo video. Refer to GitHub by name in plain text only.
- All art is original (hand-built SVG or Rive made for this project). Don't use stock or AI-generated images whose ownership is unclear; the rules require the submission to be solely ours.
- Fonts: open-licensed (Google Fonts / OFL). Audio: CC0 or self-made, credited in `public/sounds/CREDITS.md`.

## Accessibility
- Every creature is a focusable button with an accessible name: "weather-app, zombie, abandoned 8 months".
- Visible `candle-400` focus ring on the dark background.
- Never rely on color or motion alone to convey state; every state also has a text label.
