import GateScene from "@/components/landing/GateScene";
import HowItWorks from "@/components/landing/HowItWorks";
import LandingFooter from "@/components/landing/LandingFooter";
import UsernameForm from "@/components/landing/UsernameForm";
import ThemedButton from "@/components/ui/ThemedButton";
import { LANDING_COPY } from "@/lib/landing-copy";
import { landingRowsCss } from "@/lib/landing-day";

/**
 * Landing page (server component), always daytime. The hero is three rows
 * (lib/landing-day): the title in the open sky, an empty row where the
 * painted castle and gate posts show through, and the input and buttons on
 * the sunlit path in the lower 35%. DOM order is the Tab order: username
 * input, "Open the gate", Estate link, footer link.
 *
 * Requirements: 3.1, 5.6
 */
export default function Home() {
  return (
    <GateScene>
      <main
        data-testid="landing-hero"
        className="landing-main grid min-h-dvh w-full px-6"
        style={{ gridTemplateRows: landingRowsCss() }}
      >
        <div
          data-testid="landing-title-block"
          className="flex flex-col items-center justify-center gap-3 text-center"
        >
          {/* The day wordmark rule (Fraunces, dark ink, cream plate) styles this. */}
          <h1 className="site-wordmark text-5xl sm:text-6xl">
            {LANDING_COPY.title}
          </h1>
          <p className="day-landing-panel font-narrative text-lg italic text-day-ink px-4 py-1">
            {LANDING_COPY.tagline}
          </p>
        </div>
        <div aria-hidden="true" data-testid="landing-castle-row" />
        {/* On short screens this row grows downward (the page scrolls) rather
            than overlapping the castle row. */}
        <div
          data-testid="landing-form-block"
          className="mx-auto flex w-full max-w-xl min-w-0 flex-col items-center justify-start pb-4"
        >
          <div className="day-landing-panel flex w-full flex-col items-center gap-4 px-5 py-4 text-center">
            <UsernameForm />
            <ThemedButton href="/estate" variant="iron" className="day-chrome-btn">
              {LANDING_COPY.tour}
            </ThemedButton>
          </div>
        </div>
      </main>
      <div className="px-6 pb-8 pt-10">
        <HowItWorks />
      </div>
      <LandingFooter />
    </GateScene>
  );
}
