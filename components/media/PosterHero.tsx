"use client";

import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

import { Artwork, CheckIcon, PlusIcon } from "@/components/system";
import { Button } from "@/components/ui/button";
import { useLibrary } from "@/lib/context/library-context";
import { useSection } from "@/lib/i18n/sections/define";
import { shellText } from "@/lib/i18n/sections/shell";

// Let the browser choose one image. HeroShell handles single images and missing art.
export function posterHeroArt({ posterUrl, coverUrl, title }: {
  posterUrl: string | null;
  coverUrl: string | null;
  title: string;
}) {
  if (!posterUrl || !coverUrl || posterUrl === coverUrl) return null;
  return (
    <picture className="absolute inset-0">
      <source media="(width < 45rem)" srcSet={posterUrl} />
      <Artwork src={coverUrl} seed={title} variant="hero" sizes="100vw" zoomOnHover={false} />
    </picture>
  );
}

type HeroCollectionProps = { label: string } & (
  | { href: string; onSeeAll?: never }
  | { href?: never; onSeeAll: () => void }
);

/** One link across breakpoints, beside the phone heading or inside the desktop pill. */
export function HeroRecommendationsHeading({ label, href }: { label: string; href: string }) {
  return (
    <div className="app-movie-hero-heading flex flex-wrap items-center justify-between gap-2 max-desk:text-shadow-[0_1px_6px_#08080b] desk:justify-center">
      <span className="text-xs font-bold text-fg desk:hidden">{label}</span>
      <HeroCollectionPill label={label} href={href} />
    </div>
  );
}

/** Link to a collection page or reveal the catalog on this page. */
export function HeroCollectionPill({ label, href, onSeeAll }: HeroCollectionProps) {
  const s = useSection(shellText);
  const className = "app-hero-collection app-search-pill flex items-center text-[13px] font-semibold text-fg desk:gap-[15px] desk:py-[5px] desk:pr-[5px] desk:pl-[15px] desk:text-sm desk:font-bold desk:text-shadow-none";
  const content = (
    <>
      <span className="max-desk:hidden">{label}</span>
      <span className="flex items-center gap-1 desk:min-h-8 desk:gap-1.5 desk:rounded-full desk:bg-play desk:px-3 desk:text-ground">
        {s.seeAll}
        <ChevronRight size={15} className="desk:hidden" aria-hidden />
        <ArrowRight size={15} className="max-desk:hidden" aria-hidden />
      </span>
    </>
  );
  return href !== undefined ? (
    <Link href={href} className={className}>{content}</Link>
  ) : (
    <button type="button" className={className} onClick={onSeeAll}>{content}</button>
  );
}

export function HeroListButton({ entry }: { entry: string }) {
  const { isInWatchlist, toggleWatchlist } = useLibrary();
  const saved = isInWatchlist(entry);
  const s = useSection(shellText);
  return (
    <Button
      variant="tonal"
      size="hero"
      aria-pressed={saved}
      onClick={() => toggleWatchlist(entry)}
      className="px-[22px] text-base font-bold"
    >
      {saved ? <CheckIcon size={20} /> : <PlusIcon size={20} />}
      {s.myList}
    </Button>
  );
}
