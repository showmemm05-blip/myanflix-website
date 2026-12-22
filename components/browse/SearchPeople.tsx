"use client";

import { useSearchParams } from "next/navigation";
import { PersonDisc } from "@/components/cards/PersonDisc";
import { ErrorState } from "@/components/empty/ErrorState";
import { InfiniteSentinel } from "@/components/media/CatalogParts";
import { Button } from "@/components/ui/button";
import type { CategoryKind } from "@/components/media/media-data";
import { useSearchPeople } from "@/hooks/use-search-people";
import { SignInEmptyState } from "@/components/empty/SignInEmptyState";
import { useAuth } from "@/lib/context/auth-context";
import { SEARCH_MIN_LENGTH, useSearchTerm } from "@/hooks/use-search-term";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { searchText } from "@/lib/i18n/sections/search";
import { MediaSearchField } from "./MediaSearchField";
import { peopleHref, personHref } from "./people-links";

export function SearchPeople({ kind }: { kind: CategoryKind }) {
  const { t } = useLanguage();
  const sx = useSection(searchText);
  const m = useSection(mediaText);
  const params = useSearchParams();
  const search = useSearchTerm(params.get("q")?.slice(0, 200));
  const { isAuthenticated, isLoading } = useAuth();
  const people = useSearchPeople(kind, search.effectiveTerm);
  const pages = people.data?.pages;
  const authors = kind === "books";
  if (authors && !isAuthenticated) {
    return isLoading ? <div className="mq-skeleton h-56" /> : (
      <SignInEmptyState title={t.browse.booksSignInTitle} description={t.browse.booksSignInBody}
        returnTo={peopleHref(kind)} />
    );
  }

  return (
    <div className="app-hub mq-rise mx-auto w-full max-w-[var(--mq-shell-width)] px-gutter max-desk:[--mq-gutter:16px]">
      <div role="search" className="mb-6">
        <MediaSearchField
          backHref={`/search?tab=${kind}`}
          value={search.term}
          onChange={(event) => search.setTerm(event.target.value)}
          onClear={search.clear}
          maxLength={200}
          placeholder={authors ? sx.searchAuthors : t.filters.actorSearchPlaceholder}
          aria-busy={search.isDebouncing || people.isLoading}
        />
        {search.isTooShort && <p className="mt-3 text-sm text-gold">{t.browse.searchMinLength(SEARCH_MIN_LENGTH)}</p>}
      </div>
      <header className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-title">{authors ? m.authors : sx.actors}</h1>
        {pages && !search.isDebouncing && (
          <span role="status" className="text-sm text-fg-muted">
            {authors ? sx.authorCount(pages[0].total) : t.movieDetail.castCount(pages[0].total)}
          </span>
        )}
      </header>
      {people.isError && !pages ? <ErrorState onRetry={() => void people.refetch()} />
        : !pages ? <div className="mq-skeleton h-56 rounded-[18px]" />
        : pages[0].total === 0 ? <p role="status" className="text-sm text-fg-muted">{sx.noResults}</p>
        : (
          <ul className="grid grid-cols-3 justify-items-center gap-x-1 gap-y-6 sm:grid-cols-5 desk:grid-cols-[repeat(5,84px)] desk:justify-between min-[56rem]:grid-cols-[repeat(7,84px)] xl:grid-cols-[repeat(9,84px)]"
            aria-busy={search.isDebouncing || people.isFetching}>
            {pages.map((page) => page.items.map((person) => (
              <li key={person.id} className="min-w-0">
                <PersonDisc name={person.name} imageUrl={person.imageUrl} size={84}
                  role={"bookCount" in person ? t.media.bookCount(person.bookCount)
                    : kind === "series" ? m.seriesCount(person.seriesCount) : m.movieCount(person.movieCount)}
                  className="max-w-full" href={personHref(kind, person.id, { fromList: true, term: search.effectiveTerm })} />
              </li>
            )))}
          </ul>
        )}
      {people.isFetchNextPageError ? (
        <Button variant="tonal" className="mx-auto mt-4 flex" onClick={() => void people.fetchNextPage()}>{t.common.retry}</Button>
      ) : (
        <InfiniteSentinel hasNextPage={people.hasNextPage && !search.isDebouncing} isFetchingNextPage={people.isFetching}
          onLoadMore={() => void people.fetchNextPage({ cancelRefetch: false })} />
      )}
    </div>
  );
}
