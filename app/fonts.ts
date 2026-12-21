import localFont from "next/font/local";

/**
 * Self-hosted type (SIL OFL files in app/fonts), so builds never depend on a
 * font CDN. Each face exposes a role-named CSS variable used by the theme:
 *
 *   --font-wordmark    UnifrakturMaguntia  wordmark only
 *   --font-heading     Cinzel              display headings and eyebrows
 *   --font-narrative   IM Fell English     the spirits' voices, whispers
 *   --font-ui          Inter               all UI chrome
 *   --font-fact        JetBrains Mono      repo names, numbers, evidence
 *   --font-day-display Fraunces            day-mode display face
 */

export const fontWordmark = localFont({
  variable: "--font-wordmark",
  src: [{ path: "./fonts/unifrakturmaguntia-latin-400-normal.woff2", weight: "400" }],
  display: "swap",
});

export const fontHeading = localFont({
  variable: "--font-heading",
  src: [
    { path: "./fonts/cinzel-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/cinzel-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/cinzel-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/cinzel-latin-700-normal.woff2", weight: "700" },
  ],
  display: "swap",
});

export const fontNarrative = localFont({
  variable: "--font-narrative",
  src: [
    { path: "./fonts/im-fell-english-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/im-fell-english-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  display: "swap",
});

export const fontUi = localFont({
  variable: "--font-ui",
  src: [
    { path: "./fonts/inter-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/inter-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/inter-latin-600-normal.woff2", weight: "600" },
  ],
  display: "swap",
});

export const fontFact = localFont({
  variable: "--font-fact",
  src: [
    { path: "./fonts/jetbrains-mono-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/jetbrains-mono-latin-500-normal.woff2", weight: "500" },
  ],
  display: "swap",
});

export const fontDayDisplay = localFont({
  variable: "--font-day-display",
  src: [
    { path: "./fonts/fraunces-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/fraunces-latin-600-normal.woff2", weight: "600" },
  ],
  display: "swap",
});

/** All font CSS-variable classes, space-joined for the <html> className. */
export const sceneFontVariables = [
  fontDayDisplay.variable,
  fontWordmark.variable,
  fontHeading.variable,
  fontNarrative.variable,
  fontUi.variable,
  fontFact.variable,
].join(" ");
