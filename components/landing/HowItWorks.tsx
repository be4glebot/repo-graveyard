/**
 * Three-step "how it works" row: an ordered list, one existing creature image
 * per step, on one solid cream panel with dark ink, plus a line that points to
 * the lights-off version inside the app. Images are decorative (empty alt)
 * because the step text names the step.
 *
 * Requirements: 2.7, 2.8, 5.6, 6.1
 */
import Image from "next/image";

import { LANDING_COPY } from "@/lib/landing-copy";
import { themeArt } from "@/lib/theme-art";

const STEPS = [
  { title: LANDING_COPY.steps[0], art: "ghost-0" },
  { title: LANDING_COPY.steps[1], art: "zombie-0" },
  { title: LANDING_COPY.steps[2], art: "risen" },
] as const;

export default function HowItWorks() {
  return (
    <div className="day-landing-panel mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-5">
      <ol
        data-testid="how-it-works"
        className="grid w-full grid-cols-1 gap-6 sm:grid-cols-3"
      >
        {STEPS.map((step) => (
          <li
            key={step.title}
            className="flex flex-col items-center gap-2 text-center"
          >
            <Image
              // The creatures have no day art here; the night sprites sit on the cream panel.
              src={themeArt("night", `/art/${step.art}.webp`)}
              alt=""
              width={96}
              height={96}
              draggable={false}
              className="h-24 w-24 select-none object-contain"
            />
            <span className="font-heading text-base text-day-ink">
              {step.title}
            </span>
          </li>
        ))}
      </ol>
      <p
        data-testid="how-it-works-lights"
        className="text-center font-ui text-sm text-day-ink"
      >
        {LANDING_COPY.lightsLine}
      </p>
    </div>
  );
}
