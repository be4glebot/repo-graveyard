import Image from "next/image";
import Link from "next/link";

import { SEANCE_COPY } from "@/lib/landing-copy";

/** A real séance from the sample estate (data/estate.json, lantern-notes). */
const SAMPLE = {
  repo: "lantern-notes",
  voice:
    "The last thing you did was tidy my sidebar toggle, and I still hear it click. Three small voices wait inside me, and I am still here to answer them.",
  cause: "A half-tidied toggle and three open questions keep me here.",
  exhibits: [
    { kind: "commit", text: "tidy up the sidebar toggle" },
    { kind: "issues", text: "3 open" },
  ],
  reason: "Almost everything is already here, so finish the toggle first and answer the open issues after.",
};

export default function SeanceShowcase() {
  return (
    <section aria-labelledby="seance-title" className="landing-section landing-split">
      <div className="landing-split-text">
        <p className="ui-eyebrow">{SEANCE_COPY.eyebrow}</p>
        <h2 id="seance-title" className="landing-h2">
          {SEANCE_COPY.title}
        </h2>
        <p className="landing-lede">{SEANCE_COPY.body}</p>
        <ul className="landing-points">
          {SEANCE_COPY.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <Link href="/estate" className="ui-btn ui-btn-lg mt-2 self-start">
          Hold one in the sample estate →
        </Link>
      </div>

      <figure aria-label="An example séance" className="landing-seance-card">
        <div aria-hidden="true" className="landing-seance-glow" />
        <div className="relative flex items-center gap-3">
          <div className="landing-seance-portrait">
            <Image src="/art/ghost-1.webp" alt="" width={96} height={96} sizes="56px" />
          </div>
          <div>
            <p className="font-fact text-sm text-bone">{SAMPLE.repo}</p>
            <p className="font-ui text-xs text-ash">Ghost · quiet for 41 days</p>
          </div>
        </div>
        <blockquote className="landing-seance-voice">“{SAMPLE.voice}”</blockquote>
        <div className="relative">
          <p className="ui-eyebrow mb-1.5">Cause of death</p>
          <p className="font-ui text-sm text-bone">{SAMPLE.cause}</p>
        </div>
        <div className="relative">
          <p className="ui-eyebrow mb-2">Exhibits</p>
          <ul className="flex flex-wrap gap-2">
            {SAMPLE.exhibits.map((e) => (
              <li key={e.kind} className="landing-exhibit">
                <span className="text-dust">{e.kind}</span> {e.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="landing-seance-verdict">
          <span className="landing-verdict-word">Revive</span>
          <span className="font-ui text-sm text-ash">{SAMPLE.reason}</span>
        </div>
      </figure>
    </section>
  );
}
