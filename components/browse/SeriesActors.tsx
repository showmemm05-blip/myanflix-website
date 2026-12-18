"use client";

import { useSearchParams } from "next/navigation";
import { PersonDisc } from "@/components/cards/PersonDisc";
import { ErrorState } from "@/components/empty/ErrorState";
import { InfiniteSentinel } from "@/components/media/CatalogParts";
import { Button } from "@/components/ui/button";
import { useSeriesActors } from "@/hooks/use-actors";
import { SEARCH_MIN_LENGTH, useSearchTerm } from "@/hooks/use-search-term";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { searchText } from "@/lib/i18n/sections/search";
import { MediaSearchField } from "./MediaSearchField";
import { seriesActorHref } from "./series-actor-links";

export function SeriesActors() {
  const { t } = useLanguage();
  const sx = useSection(searchText);
  const m = useSection(mediaText);
  const params = useSearchParams();
  const search = useSearchTerm(params.get("q")?.slice(0, 200));
  const actors = useSeriesActors(search.effectiveTerm);
  const pages = actors.data?.pages;

  return (
    <div className="app-hub mq-rise mx-auto w-full max-w-[var(--mq-shell-width)] px-gutter max-desk:[--mq-gutter:16px]">
      <div role="search" className="mb-6">
        <MediaSearchField
          backHref="/search?tab=series"
          value={search.term}
          onChange={(event) => search.setTerm(event.target.value)}
          onClear={search.clear}
          maxLength={200}
          placeholder={t.filters.actorSearchPlaceholder}
          aria-busy={search.isDebouncing || actors.isLoading}
        />
        {search.isTooShort && <p className="mt-3 text-sm text-gold">{t.browse.searchMinLength(SEARCH_MIN_LENGTH)}</p>}
      </div>
      <header className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-title">{sx.actors}</h1>
        {pages && !search.isDebouncing && (
          <span role="status" className="text-sm text-fg-muted">{t.movieDetail.castCount(pages[0].total)}</span>
        )}
      </header>
      {actors.isError && !pages ? <ErrorState onRetry={() => void actors.refetch()} />
        : !pages ? <div className="mq-skeleton h-56 rounded-[18px]" />
        : pages[0].total === 0 ? <p role="status" className="text-sm text-fg-muted">{sx.noResults}</p>
        : (
          <ul className="grid grid-cols-3 justify-items-center gap-x-1 gap-y-6 sm:grid-cols-5 desk:grid-cols-[repeat(5,84px)] desk:justify-between min-[56rem]:grid-cols-[repeat(7,84px)] xl:grid-cols-[repeat(9,84px)]"
            aria-busy={search.isDebouncing || actors.isFetching}>
            {pages.map((page) => page.items.map((actor) => (
              <li key={actor.id} className="min-w-0">
                <PersonDisc name={actor.name} imageUrl={actor.imageUrl} size={84} role={m.seriesCount(actor.seriesCount)}
                  className="max-w-full" href={seriesActorHref(actor.id, { fromList: true, term: search.effectiveTerm })} />
              </li>
            )))}
          </ul>
        )}
      {actors.isFetchNextPageError ? (
        <Button variant="tonal" className="mx-auto mt-4 flex" onClick={() => void actors.fetchNextPage()}>{t.common.retry}</Button>
      ) : (
        <InfiniteSentinel hasNextPage={actors.hasNextPage && !search.isDebouncing} isFetchingNextPage={actors.isFetching}
          onLoadMore={() => void actors.fetchNextPage()} />
      )}
    </div>
  );
}
