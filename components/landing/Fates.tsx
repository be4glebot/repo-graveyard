import Image from "next/image";

import { FATES } from "@/lib/landing-copy";

const ACCENT: Record<string, string> = {
  ghost: "var(--color-spectral)",
  zombie: "var(--color-moss)",
  risen: "var(--color-candle)",
  tombstone: "var(--color-bone)",
  coffin: "var(--color-ash)",
};

/** The five lifecycle states, each with its painted creature and its rule. */
export default function Fates() {
  return (
    <section aria-labelledby="fates-title" className="landing-section">
      <div className="landing-section-head">
        <p className="ui-eyebrow">How it works</p>
        <h2 id="fates-title" className="landing-h2">
          Five fates for every repo.
        </h2>
        <p className="landing-lede">
          Each public repository is classified from its real activity: when it was last pushed,
          whether it was archived, and whether it ever looked finished.
        </p>
      </div>
      <ol data-testid="how-it-works" className="landing-fates">
        {FATES.map((fate) => (
          <li key={fate.state} className="landing-fate" style={{ ["--fate" as string]: ACCENT[fate.state] }}>
            <div className="landing-fate-art">
              <Image src={fate.art} alt="" width={240} height={240} sizes="160px" />
            </div>
            <div className="flex flex-col gap-0.5">
              <h3 className="landing-fate-name">{fate.name}</h3>
              <span className="landing-fate-place">{fate.place}</span>
            </div>
            <p className="landing-fate-rule">{fate.rule}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
