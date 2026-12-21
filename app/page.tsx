import BadgeShowcase from "@/components/landing/BadgeShowcase";
import Fates from "@/components/landing/Fates";
import LandingFooter from "@/components/landing/LandingFooter";
import LandingHero from "@/components/landing/LandingHero";
import SeanceShowcase from "@/components/landing/SeanceShowcase";

/** Landing page: night hero with the search, then what the product does. */
export default function Home() {
  return (
    <div data-theme="night" className="landing-page">
      <LandingHero />
      <main>
        <Fates />
        <SeanceShowcase />
        <BadgeShowcase />
      </main>
      <LandingFooter />
    </div>
  );
}
