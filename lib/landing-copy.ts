/**
 * Landing page copy (day, always). Every landing string lives here so the
 * banned-words test (tests/unit/day-copy.test.ts) can review them in one
 * place. Calm and friendly: no scary words, except the two documented
 * exceptions (the product name, and the line that points to the night mode).
 */

/** Product name. Documented exception: it contains "grave". */
export const LANDING_PRODUCT_NAME = "Repo Graveyard";

/** Points to the haunted version inside the app. Documented exception. */
export const LANDING_LIGHTS_LINE =
  "Inside, switch the lights off for the haunted version: séances, revivals and Kiro specs.";

export const LANDING_COPY = {
  title: LANDING_PRODUCT_NAME,
  tagline: "Every abandoned repo leaves something behind.",
  usernameLabel: "GitHub username",
  usernamePlaceholder: "octocat",
  submit: "Open the gate",
  tour: "Tour the Estate",
  steps: ["Look up a username", "Meet each project", "Revive it in Kiro"],
  lightsLine: LANDING_LIGHTS_LINE,
  footerBuilt: "Built with Kiro",
  footerLink: "GitHub",
  artDisclosure: "Art generated with ChatGPT; planning help from Claude",
} as const;

/** Every landing string, flattened (for tests). */
export function landingStrings(): string[] {
  return Object.values(LANDING_COPY).flatMap((v) => (typeof v === "string" ? [v] : [...v]));
}
