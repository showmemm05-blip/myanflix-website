"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BookCard } from "@/components/cards/BookCard";
import { PersonDisc } from "@/components/cards/PersonDisc";
import { ErrorState } from "@/components/empty/ErrorState";
import { SignInEmptyState } from "@/components/empty/SignInEmptyState";
import { MovieCard, SeriesCard } from "@/components/media/MovieCard";
import type { CategoryKind } from "@/components/media/media-data";
import { Button } from "@/components/ui/button";
import { useActor } from "@/hooks/use-actors";
import { useBookAuthor, useBooksInfinite } from "@/hooks/use-books";
import { useMoviesInfinite } from "@/hooks/use-movies";
import { useSeriesInfinite } from "@/hooks/use-series";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { searchText } from "@/lib/i18n/sections/search";
import { personBackHref, personHref } from "./people-links";

export function SearchPersonDetails({ kind, id }: { kind: CategoryKind; id: string }) {
  const { t } = useLanguage();
  const { isAuthenticated, isLoading } = useAuth();
  const m = useSection(mediaText);
  const sx = useSection(searchText);
  const params = useSearchParams();
  const canReadAuthors = kind === "books" && isAuthenticated;
  const actor = useActor(id, { enabled: kind !== "books" });
  const author = useBookAuthor(id, { enabled: canReadAuthors });
  const person = kind === "books" ? author : actor;
  const movies = useMoviesInfinite({ actorIds: [id], sort: "newest", limit: 24 }, { enabled: kind === "movies" });
  const series = useSeriesInfinite({ actorIds: [id], sort: "newest", limit: 24 }, { enabled: kind === "series" });
  const books = useBooksInfinite({ authorId: id, limit: 24 }, { enabled: canReadAuthors });
  const titles = kind === "books" ? books : kind === "series" ? series : movies;
  const total = titles.data?.pages[0]?.total;
  const count = kind === "books" ? t.media.bookCount(total ?? author.data?.bookCount ?? 0)
    : kind === "series" ? m.seriesCount(total ?? actor.data?.seriesCount ?? 0)
    : m.movieCount(total ?? actor.data?.movieCount ?? 0);
  const more = kind === "books" ? sx.loadMoreBooks : kind === "series" ? m.loadMoreSeries : m.loadMoreMovies;
  if (kind === "books" && !isAuthenticated) {
    return isLoading ? <div className="mq-skeleton h-56" /> : (
      <SignInEmptyState title={t.browse.booksSignInTitle} description={t.browse.booksSignInBody}
        returnTo={personHref(kind, id)} />
    );
  }

  return (
    <div className="app-hub mq-rise mx-auto w-full max-w-[var(--mq-shell-width)] px-gutter max-desk:[--mq-gutter:16px]">
      <header className="mb-6 flex items-center gap-3">
        <Link href={personBackHref(kind, params)} aria-label={t.common.back} className="app-search-pill grid size-11 shrink-0 place-items-center">
          <ChevronLeft size={22} aria-hidden />
        </Link>
        <h1 className="text-title">{t.search[kind]}</h1>
      </header>
      {person.data && (
        <PersonDisc name={person.data.name} imageUrl={person.data.imageUrl} className="mx-auto mb-6 w-full" role={count} />
      )}
      {person.isError && !person.data && <ErrorState onRetry={() => void person.refetch()} />}
      {titles.isError && !titles.data ? <ErrorState title={t.browse.loadFailed} onRetry={() => void titles.refetch()} />
        : !titles.data ? <div className="mq-skeleton h-56 rounded-[18px]" />
        : !total ? <p role="status" className="text-sm text-fg-muted">{sx.noResults}</p>
        : (
          <ul className="grid grid-cols-3 gap-2.5 desk:grid-cols-5 desk:gap-4 xl:grid-cols-7">
            {kind === "series" && series.data?.pages.map((page) => page.items.map((show) => (
              <li key={show.id} className="min-w-0"><SeriesCard series={show} /></li>
            )))}
            {kind === "movies" && movies.data?.pages.map((page) => page.items.map((movie) => (
              <li key={movie.id} className="min-w-0"><MovieCard movie={movie} /></li>
            )))}
            {kind === "books" && books.data?.pages.map((page) => page.items.map((book) => (
              <li key={book.id} className="min-w-0">
                <BookCard title={book.title} coverUrl={book.coverUrl} author={book.author} href={`/books/${book.id}`} />
              </li>
            )))}
          </ul>
        )}
      {titles.hasNextPage && (
        <Button variant="tonal" className="mx-auto mt-4 flex" busy={titles.isFetchingNextPage}
          onClick={() => void titles.fetchNextPage({ cancelRefetch: false })}>
          {titles.isFetchNextPageError ? t.common.retry : more}
        </Button>
      )}
    </div>
  );
}
