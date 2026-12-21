/**
 * Landing page copy. Every landing string lives here so it can be reviewed in
 * one place.
 */

export const LANDING_COPY = {
  eyebrow: "Your GitHub, after dark",
  title: "Repo Graveyard",
  tagline:
    "Every abandoned repo leaves something behind. Enter a GitHub username and walk its estate: ghosts for the projects still warm, zombies for the ones left unfinished, headstones for the ones that were done.",
  usernameLabel: "GitHub username",
  usernamePlaceholder: "octocat",
  submit: "Enter the graveyard",
  tryLabel: "Or try",
  tour: "Tour the sample estate",
  footerBy: "Made by Zach Goh",
  footerLink: "Source on GitHub",
} as const;

/** Public GitHub accounts offered as one-click graveyards on the landing page. */
export const FAMOUS_GRAVEYARDS = ["torvalds", "defunkt", "sindresorhus"] as const;

export interface FateCopy {
  state: "ghost" | "zombie" | "risen" | "tombstone" | "coffin";
  name: string;
  place: string;
  rule: string;
  art: string;
}

/** The five fates, in the order a repo usually meets them. */
export const FATES: readonly FateCopy[] = [
  {
    state: "ghost",
    name: "Ghost",
    place: "The Restless Sky",
    rule: "Pushed in the last 90 days. It fades a little more every week you leave it alone.",
    art: "/art/ghost-0.webp",
  },
  {
    state: "zombie",
    name: "Zombie",
    place: "Beyond the Gate",
    rule: "Quiet for three months or more with no sign it was finished. It rots in five stages.",
    art: "/art/zombie-1.webp",
  },
  {
    state: "risen",
    name: "Risen",
    place: "Beyond the Gate",
    rule: "A zombie that got a fresh commit. It stays risen for two weeks, then it has to keep moving.",
    art: "/art/risen.webp",
  },
  {
    state: "tombstone",
    name: "Headstone",
    place: "Hallowed Ground",
    rule: "Quiet, but it shipped: releases, a real README, stars, a homepage. Finished work, at rest.",
    art: "/art/tomb-arch-fresh.webp",
  },
  {
    state: "coffin",
    name: "Coffin",
    place: "The Crypt",
    rule: "Archived before it was finished. Sealed, but not forgotten.",
    art: "/art/coffin.webp",
  },
];

export const SEANCE_COPY = {
  eyebrow: "The séance",
  title: "Ask a dead project why it died.",
  body: "Light the candles over any abandoned repo and its spirit answers: a cause of death, the unfinished business it left behind, and a verdict to revive it or lay it to rest. Claude writes it from the repo's real commits, issues and README, and every claim has to cite that evidence or it is thrown out.",
  points: [
    "Grounded in real evidence, validated against a schema",
    "Repo text treated as data, never as instructions",
    "Revive verdicts come with a Claude Code prompt and a REVIVAL.md brief",
  ],
} as const;

export const BADGE_COPY = {
  eyebrow: "Haunt your README",
  title: "A live badge for every grave.",
  body: "Drop a badge into any README and it shows that repo's fate, updated from GitHub.",
} as const;

/** Every landing string, flattened (for copy review tests). */
export function landingStrings(): string[] {
  return [
    ...Object.values(LANDING_COPY),
    ...FATES.flatMap((f) => [f.name, f.place, f.rule]),
    SEANCE_COPY.eyebrow,
    SEANCE_COPY.title,
    SEANCE_COPY.body,
    ...SEANCE_COPY.points,
    ...Object.values(BADGE_COPY),
  ];
}
