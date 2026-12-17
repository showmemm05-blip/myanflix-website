"use client";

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
