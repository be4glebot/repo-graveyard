import Image from "next/image";
import Link from "next/link";

import UsernameForm from "@/components/landing/UsernameForm";
import { FAMOUS_GRAVEYARDS, LANDING_COPY } from "@/lib/landing-copy";

/**
 * Full-viewport night hero: the painted sky and castle, the moon, the gate
 * with its ravens at the foot of the frame, and the search in the middle.
 * The art layers are decorative (empty alt).
 */
export default function LandingHero() {
  return (
    <section data-testid="landing-hero" className="landing-hero">
      <div aria-hidden="true" className="landing-hero-art">
        <Image src="/art/bg-far.webp" alt="" fill priority sizes="100vw" className="landing-layer-sky" />
        <div className="landing-moon">
          <Image src="/art/moon.webp" alt="" width={512} height={512} priority sizes="260px" />
        </div>
        <Image
          src="/art/mg-fence.webp"
          alt=""
          width={1536}
          height={595}
          priority
          sizes="100vw"
          className="landing-layer-gate"
        />
        <div className="landing-hero-shade" />
      </div>

      <div className="landing-hero-content">
        <p className="ui-eyebrow landing-rise" style={{ animationDelay: "60ms" }}>
          {LANDING_COPY.eyebrow}
        </p>
        <h1 className="landing-wordmark landing-rise" style={{ animationDelay: "120ms" }}>
          {LANDING_COPY.title}
        </h1>
        <p className="landing-tagline landing-rise" style={{ animationDelay: "200ms" }}>
          {LANDING_COPY.tagline}
        </p>
        <div className="landing-rise w-full" style={{ animationDelay: "280ms" }}>
          <UsernameForm />
        </div>
        <nav
          aria-label={LANDING_COPY.tryLabel}
          data-testid="famous-graveyards"
          className="landing-try landing-rise"
          style={{ animationDelay: "340ms" }}
        >
          <span className="text-ash">{LANDING_COPY.tryLabel}</span>
          {FAMOUS_GRAVEYARDS.map((name) => (
            <Link key={name} href={`/g/${encodeURIComponent(name)}`} className="landing-try-link ui-focus">
              {name}
            </Link>
          ))}
          <span aria-hidden="true" className="text-ash">
            ·
          </span>
          <Link href="/estate" className="landing-try-link ui-focus">
            {LANDING_COPY.tour} →
          </Link>
        </nav>
      </div>
    </section>
  );
}
