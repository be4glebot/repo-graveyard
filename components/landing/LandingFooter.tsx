import { LANDING_COPY } from "@/lib/landing-copy";

export const REPO_URL = "https://github.com/be4glebot/repo-graveyard";

export default function LandingFooter() {
  return (
    <footer
      data-testid="landing-footer"
      className="border-t border-hairline px-6 py-8 font-ui text-sm text-ash"
    >
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 sm:flex-row">
        <p>
          <span className="font-wordmark text-lg text-bone">Repo Graveyard</span>
          <span className="mx-2 text-dust">·</span>
          {LANDING_COPY.footerBy}
        </p>
        <nav className="flex items-center gap-5">
          <a href="/estate" className="ui-focus hover:text-bone">
            Sample estate
          </a>
          <a href={REPO_URL} rel="noopener noreferrer" className="ui-focus hover:text-bone">
            {LANDING_COPY.footerLink}
          </a>
        </nav>
      </div>
    </footer>
  );
}
