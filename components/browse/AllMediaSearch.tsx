"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Search, X } from "lucide-react";
import { BookCard } from "@/components/cards/BookCard";
import { PersonDisc } from "@/components/cards/PersonDisc";
import { ErrorState } from "@/components/empty/ErrorState";
import { MovieCard, SeriesCard } from "@/components/media/MovieCard";
import { Row } from "@/components/system/Row";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { useSearchTerm } from "@/hooks/use-search-term";
import { useBooksInfinite } from "@/hooks/use-books";
import { useMoviesInfinite } from "@/hooks/use-movies";
import { useSeriesInfinite } from "@/hooks/use-series";
import { useSection } from "@/lib/i18n/sections/define";
import { searchText } from "@/lib/i18n/sections/search";
import { actorService } from "@/services/api/actorService";
import { BrowseSurface } from "./BrowseSurface";
import { BrowseCategoriesEntry, RecentSearches, TrendingSearches } from "./SearchIdle";
import { useRecentSearches } from "./recent-searches";

function searchHref(tab: "all" | "movies" | "series" | "books", term: string) {
  const query = new URLSearchParams();
  if (tab !== "all") query.set("tab", tab);
  if (term.trim()) query.set("q", term.trim());
  return query.size ? `/search?${query.toString()}` : "/search";
}

export function SearchRoute() {
  const params = useSearchParams();
  // The scoped browser still owns existing search and filter links.
  const scoped = [...params.keys()].some((key) => key !== "q");
  return scoped ? <BrowseSurface /> : <AllMediaSearch initial={params.get("q") ?? ""} />;
}

function AllMediaSearch({ initial }: { initial: string }) {
  const { t } = useLanguage();
  const s = useSection(searchText);
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const search = useSearchTerm(initial.slice(0, 100));
  const term = search.effectiveTerm;
  const recent = useRecentSearches(user?.id ?? null);
  const movies = useMoviesInfinite({ search: term, limit: 6 }, { enabled: Boolean(term) });
  const shows = useSeriesInfinite({ search: term, limit: 6 }, { enabled: Boolean(term) });
  const books = useBooksInfinite({ search: term, limit: 6 }, { enabled: Boolean(term) && isAuthenticated });
  const trending = useMoviesInfinite({ sort: "mostViewed", limit: 10 }, { enabled: !term });
  const actors = useQuery({
    queryKey: ["actors", "discover", term],
    queryFn: ({ signal }) => actorService.searchActors({ search: term || undefined, limit: 20 }, { signal }),
    staleTime: 60_000,
  });
  const movieResults = movies.data?.pages[0]?.items ?? [];
  const seriesResults = shows.data?.pages[0]?.items ?? [];
  const bookResults = books.data?.pages[0]?.items ?? [];
  const people = (actors.data?.items ?? []).filter((actor) => actor.movieCount > 0);
  const empty = term && !search.isDebouncing && movies.isSuccess && shows.isSuccess &&
    (!isAuthenticated || books.isSuccess) && !(movieResults.length || seriesResults.length || bookResults.length || people.length);
  const groups = [
    { key: "movies", label: t.search.movies },
    { key: "series", label: t.search.series },
    { key: "books", label: t.search.books },
  ] as const;
  const hasErrors = Boolean(term) && (movies.isError || shows.isError || (isAuthenticated && books.isError));

  return (
    <div className="app-content-width app-hub mq-rise">
      <h1 className="sr-only">{t.nav.search}</h1>
      <form className="flex w-full max-w-[800px] items-center gap-2" role="search"
        onSubmit={(event) => {
          event.preventDefault();
          recent.remember(search.term);
          router.replace(searchHref("all", search.term), { scroll: false });
        }}>
        <Link href="/media" aria-label={t.common.back} className="app-search-pill grid size-11 shrink-0 place-items-center"><ChevronLeft size={22} /></Link>
        <div className="app-search-pill flex min-w-0 flex-1 items-center gap-3 px-4 focus-within:border-link">
          <Search size={21} aria-hidden />
          <input value={search.term} onChange={(event) => search.setTerm(event.target.value)} type="search" maxLength={100}
            enterKeyHint="search" autoComplete="off" aria-label={t.nav.search} placeholder={t.nav.search}
            className="h-11 min-w-0 flex-1 appearance-none bg-transparent text-base text-fg outline-none [&::-webkit-search-cancel-button]:hidden" />
          {search.term && <button type="button" onClick={search.clear} aria-label={t.browse.clearSearch}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full"><X size={18} /></button>}
        </div>
      </form>
      <nav aria-label={s.searchIn} className="mq-rail mt-4 flex gap-2 overflow-x-auto pb-1">
        <Link href={searchHref("all", search.term)} aria-current="page"
          className="app-scope-chip flex h-9 shrink-0 items-center rounded-full bg-play px-4 text-sm font-extrabold text-ink hover:text-ink">{t.search.all}</Link>
        {groups.map(({ key, label }) => (
          <Link key={key} href={searchHref(key, search.term)} className="app-search-pill flex h-9 min-h-0 shrink-0 items-center px-4 text-sm font-bold">{label}</Link>
        ))}
      </nav>
      {search.isTooShort && <p className="mt-3 text-sm text-gold">{t.browse.searchMinLength(2)}</p>}
      <div className="-mx-gutter mt-6 space-y-7" aria-busy={search.isDebouncing}>
        {!term && <>
          <RecentSearches terms={recent.terms} onReplay={search.setTerm} onClear={recent.clear} />
          <TrendingSearches movies={trending.data?.pages[0]?.items} isLoading={trending.isLoading} />
          <BrowseCategoriesEntry />
        </>}
        {movieResults.length > 0 && <Row title={t.search.movies} seeAllHref={searchHref("movies", term)}>
          {movieResults.map((movie) => <MovieCard key={movie.id} movie={movie} layout="rail" />)}
        </Row>}
        {seriesResults.length > 0 && <Row title={t.search.series} seeAllHref={searchHref("series", term)}>
          {seriesResults.map((show) => <SeriesCard key={show.id} series={show} layout="rail" />)}
        </Row>}
        {bookResults.length > 0 && <Row title={t.search.books} seeAllHref={searchHref("books", term)}>
          {bookResults.map((book) => <BookCard key={book.id} title={book.title} href={`/books/${book.id}`} coverUrl={book.coverUrl} author={book.author} layout="rail" />)}
        </Row>}
        {people.length > 0 && <Row title={t.movieDetail.cast}>
          {people.map((actor) => <PersonDisc key={actor.id} name={actor.name} imageUrl={actor.imageUrl} size={64}
            href={`/search?tab=movies&actorIds=${encodeURIComponent(actor.id)}`} />)}
        </Row>}
        {empty && <p className="px-gutter text-sm text-fg-muted">{s.noResults}</p>}
        {hasErrors && <div className="px-gutter"><ErrorState title={t.common.somethingWentWrong} onRetry={() => {
          void movies.refetch();
          void shows.refetch();
          if (isAuthenticated) void books.refetch();
        }} /></div>}
      </div>
    </div>
  );
}
