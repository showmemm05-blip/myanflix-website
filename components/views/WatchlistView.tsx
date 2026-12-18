"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PosterCard } from "@/components/cards";
import { EmptyState } from "@/components/empty/EmptyState";
import { ErrorState } from "@/components/empty/ErrorState";
import { CardGrid, FilterChip } from "@/components/system";
import { BookmarkIcon, ChevronDownIcon, CloseIcon } from "@/components/system/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { LibraryHeader } from "@/components/views/AccountShell";
import { useLanguage } from "@/lib/context/language-context";
import { formatDuration } from "@/lib/format";
import { useSection } from "@/lib/i18n/sections/define";
import { libraryText } from "@/lib/i18n/sections/library";
import { shellText } from "@/lib/i18n/sections/shell";
import type { SavedTitle } from "@/hooks/use-watchlist";
import { mediaText } from "@/lib/i18n/sections/media";

type SortKey = "recent" | "title" | "year" | "rating";
type AccessFilter = "all" | "free" | "premium";

interface WatchlistViewProps {
  titles: SavedTitle[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onRemove: (entry: string) => void;
}

export function WatchlistView({ titles, isLoading, isError, onRetry, onRemove }: WatchlistViewProps) {
  const { t } = useLanguage();
  const lib = useSection(libraryText);
  const shell = useSection(shellText);
  const [sort, setSort] = useState<SortKey>("recent");
  const [access, setAccess] = useState<AccessFilter>("all");

  const shown = useMemo(() => {
    const recentFirst = titles.slice().reverse();
    const filtered = recentFirst.filter((item) =>
      access === "all" || (access === "free" ? item.accessType === "FREE" : item.accessType === "SUBSCRIPTION"),
    );
    if (sort === "title") filtered.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "year") filtered.sort((a, b) => b.releaseYear - a.releaseYear);
    if (sort === "rating") filtered.sort((a, b) => b.rating - a.rating);
    return filtered;
  }, [titles, sort, access]);

  const sortOptions: { value: SortKey; label: string }[] = [
    { value: "recent", label: lib.sortRecent },
    { value: "title", label: lib.sortTitle },
    { value: "year", label: lib.sortYear },
    { value: "rating", label: lib.sortRating },
  ];
  const accessOptions: { value: AccessFilter; label: string }[] = [
    { value: "all", label: lib.accessAll },
    { value: "free", label: t.badges.free },
    { value: "premium", label: t.badges.premium },
  ];
  const total = titles.length;
  const media = useSection(mediaText);

  return (
    <>
      <LibraryHeader title={shell.myList} aside={!isLoading && total > 0 ? lib.titlesSaved(total) : undefined} />
      <div className="app-content-width pt-5">
        {isLoading ? (
          <CardGrid kind="posters" aria-label={lib.loadingLibrary}>
            {Array.from({ length: 7 }, (_, index) => <span key={index} className="mq-skeleton block aspect-2/3 rounded-[10px]" />)}
          </CardGrid>
        ) : isError ? (
          <ErrorState onRetry={onRetry} description={shell.errorBody} />
        ) : !total ? (
          <EmptyState icon={BookmarkIcon} title={lib.noMoviesTitle} description={lib.noMoviesBody} action={
            <Link href="/media" className={buttonVariants({ variant: "play", size: "cta" })}>{lib.browseMovies}</Link>
          } />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={lib.accessLabel}>
              <div className="relative">
                <select value={sort} aria-label={lib.sortLabel} onChange={(event) => setSort(event.target.value as SortKey)}
                  className="h-10 cursor-pointer appearance-none rounded-full bg-raised pr-9 pl-4 text-sm font-bold text-fg">
                  {sortOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
                <ChevronDownIcon size={16} className="pointer-events-none absolute top-3 right-3 text-fg-muted" />
              </div>
              {accessOptions.map(({ value, label }) =>
                <FilterChip key={value} selected={value === access} onClick={() => setAccess(value)}>{label}</FilterChip>,
              )}
            </div>
            {shown.length ? <CardGrid kind="posters" className="mt-5">
              {shown.map((item) => {
                const premium = item.accessType === "SUBSCRIPTION";
                const duration = "duration" in item ? formatDuration(item.duration) : "";
                const label = item.kind === "series" ? media.series : duration;
                return (
                  <div key={item.entry} className="relative min-w-0">
                    <PosterCard layout="grid" title={item.title} href={`/${item.kind}/${item.id}`} imageUrl={item.posterUrl}
                      meta={label ? `${item.releaseYear} · ${label}` : String(item.releaseYear)}
                      rating={item.rating > 0 ? item.rating : null} premium={premium}
                      a11yLabel={lib.posterLabel(item.title, item.releaseYear, premium ? t.badges.premium : t.badges.free)}
                      sizes="(max-width: 719px) 33vw, 200px" />
                    <button type="button" aria-label={shell.removeFromList(item.title)} onClick={() => onRemove(item.entry)}
                      className="absolute top-2 right-2 z-[3] grid size-8 cursor-pointer place-items-center rounded-full bg-art-badge text-white hover:bg-danger-fill">
                      <CloseIcon size={16} strokeWidth={2} />
                    </button>
                  </div>
                );
              })}
            </CardGrid> : <EmptyState icon={BookmarkIcon} title={lib.nothingMatches}
              description={access === "free" ? lib.noFreeMovies : lib.noPremiumMovies}
              action={<Button variant="tonal" onClick={() => setAccess("all")}>{lib.showAll}</Button>} />}
          </>
        )}
      </div>
    </>
  );
}
