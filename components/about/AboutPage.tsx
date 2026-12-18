"use client";

import { Brand } from "@/components/shared/Brand";
import { TMDB_CREDIT_SENTENCE } from "@/lib/credits/tmdb";
import { aboutText } from "@/lib/i18n/sections/about";
import { useSection } from "@/lib/i18n/sections/define";

/** MyanFlix and the movie information credit shown in the app. */
export function AboutPage({ tmdbLogoSrc }: { tmdbLogoSrc: string | null }) {
  const a = useSection(aboutText);

  return (
    <div className="app-content-width pt-[clamp(40px,5vw,72px)]">
      <div className="max-w-[1120px]">
        <div className="max-w-[720px]">
          <header className="mq-rise">
            <h1>
              {/* The page's name for screen readers; the lockup is the same name drawn. */}
              <span className="sr-only">{a.title}</span>
              <span aria-hidden className="block">
                <Brand size="lg" href={null} />
              </span>
            </h1>
          </header>

          <section
            aria-labelledby="about-movie-info"
            className="mt-10 pt-10 shadow-[inset_0_1px_0_var(--mq-hairline)]"
          >
            <h2 id="about-movie-info" className="text-section-title text-fg">
              {a.movieInfo}
            </h2>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3.5">
              {tmdbLogoSrc && (
                // Plain <img> on purpose: an SVG from this site's own public
                // folder, whose size is only known once the file is there.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={tmdbLogoSrc}
                  alt="TMDB"
                  decoding="async"
                  draggable={false}
                  className="h-auto max-h-8 w-24 shrink-0 object-contain object-left"
                />
              )}
              <p lang="en" className="text-body min-w-[240px] max-w-[68ch] flex-1 text-fg-body">
                {TMDB_CREDIT_SENTENCE}
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
