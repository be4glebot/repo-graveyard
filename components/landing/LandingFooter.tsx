/**
 * Landing footer: "Built with Kiro", the repository link and the AI-art
 * disclosure, in dark ink on a solid cream panel. The GitHub link is the last
 * tab stop on the page.
 *
 * Requirements: 2.9, 2.10, 2.11, 5.6, 6.1
 */
import { LANDING_COPY } from "@/lib/landing-copy";

export const REPO_URL = "https://github.com/be4glebot/repo-graveyard";
export const ART_DISCLOSURE = LANDING_COPY.artDisclosure;

export default function LandingFooter() {
  return (
    <footer
      data-testid="landing-footer"
      className="day-landing-panel mx-auto mb-6 flex w-[calc(100%-3rem)] max-w-3xl flex-col items-center gap-2 px-4 py-4 text-center font-ui text-sm text-day-ink"
    >
      <p>
        {LANDING_COPY.footerBuilt} ·{" "}
        <a
          href={REPO_URL}
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-day-candle-ring focus-visible:ring-offset-2 focus-visible:ring-offset-day-parchment"
        >
          {LANDING_COPY.footerLink}
        </a>
      </p>
      <p>{ART_DISCLOSURE}</p>
    </footer>
  );
}
