import { AboutPage } from "@/components/about/AboutPage";
import { tmdbLogoSrc } from "@/lib/credits/tmdb-logo";

export default function About() {
  return <AboutPage tmdbLogoSrc={tmdbLogoSrc()} />;
}
