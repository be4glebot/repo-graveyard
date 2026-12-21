import { buildBadge } from "@/lib/badge";
import { BADGE_COPY } from "@/lib/landing-copy";

const EXAMPLES = [
  { message: "ghost · fading", tone: "ghost" },
  { message: "zombie · rotting", tone: "zombie" },
  { message: "risen", tone: "risen" },
  { message: "at rest", tone: "tombstone" },
  { message: "sealed", tone: "coffin" },
];

function dataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export default function BadgeShowcase() {
  return (
    <section aria-labelledby="badge-title" className="landing-section">
      <div className="landing-section-head">
        <p className="ui-eyebrow">{BADGE_COPY.eyebrow}</p>
        <h2 id="badge-title" className="landing-h2">
          {BADGE_COPY.title}
        </h2>
        <p className="landing-lede">{BADGE_COPY.body}</p>
      </div>
      <div className="landing-badges">
        <ul className="flex flex-wrap items-center justify-center gap-3">
          {EXAMPLES.map((ex) => (
            <li key={ex.tone}>
              {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL */}
              <img
                src={dataUrl(buildBadge({ label: "repo graveyard", message: ex.message, tone: ex.tone, style: "haunted" }))}
                alt={`Badge: ${ex.message}`}
                height={20}
              />
            </li>
          ))}
        </ul>
        <pre className="landing-code">
          <code>
            [![Repo Graveyard](https://repo-graveyard-coral.vercel.app/api/badge/<span className="text-candle">you</span>/<span className="text-candle">your-repo</span>)](https://repo-graveyard-coral.vercel.app/g/<span className="text-candle">you</span>/<span className="text-candle">your-repo</span>)
          </code>
        </pre>
      </div>
    </section>
  );
}
