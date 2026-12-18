"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { PersonDisc } from "@/components/cards/PersonDisc";
import { ErrorState } from "@/components/empty/ErrorState";
import { SeriesCard } from "@/components/media/MovieCard";
import { Button } from "@/components/ui/button";
import { useActor } from "@/hooks/use-actors";
import { useSeriesInfinite } from "@/hooks/use-series";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { seriesActorBackHref } from "./series-actor-links";

export function SeriesActorDetails({ id }: { id: string }) {
  const { t } = useLanguage();
  const m = useSection(mediaText);
  const params = useSearchParams();
  const actor = useActor(id);
  const shows = useSeriesInfinite({ actorIds: [id], sort: "newest", limit: 24 });
  const pages = shows.data?.pages;

  return (
    <div className="app-hub mq-rise mx-auto w-full max-w-[var(--mq-shell-width)] px-gutter max-desk:[--mq-gutter:16px]">
      <header className="mb-6 flex items-center gap-3">
        <Link href={seriesActorBackHref(params)} aria-label={t.common.back} className="app-search-pill grid size-11 shrink-0 place-items-center">
          <ChevronLeft size={22} aria-hidden />
        </Link>
        <h1 className="text-title">{t.search.series}</h1>
      </header>
      {actor.data && (
        <PersonDisc name={actor.data.name} imageUrl={actor.data.imageUrl} className="mx-auto mb-6 w-full"
          role={m.seriesCount(pages?.[0].total ?? actor.data.seriesCount)} />
      )}
      {actor.isError && !actor.data && <ErrorState onRetry={() => void actor.refetch()} />}
      {shows.isError && !pages ? <ErrorState title={m.loadSeriesFailed} onRetry={() => void shows.refetch()} />
        : !pages ? <div className="mq-skeleton h-56 rounded-[18px]" />
        : !pages[0].total ? <p className="text-sm text-fg-muted">{m.noSeriesMatch}</p>
        : (
          <ul className="grid grid-cols-3 gap-2.5 desk:grid-cols-5 desk:gap-4 xl:grid-cols-7">
            {pages.map((page) => page.items.map((series) => (
              <li key={series.id} className="min-w-0"><SeriesCard series={series} /></li>
            )))}
          </ul>
        )}
      {shows.hasNextPage && (
        <Button variant="tonal" className="mx-auto mt-4 flex" busy={shows.isFetchingNextPage} onClick={() => void shows.fetchNextPage()}>
          {shows.isFetchNextPageError ? t.common.retry : m.loadMoreSeries}
        </Button>
      )}
    </div>
  );
}
