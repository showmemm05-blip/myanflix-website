"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ErrorState } from "@/components/empty/ErrorState";
import { Button } from "@/components/ui/button";
import { useRecommendedMovies } from "@/hooks/use-movies";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { loginHref } from "@/lib/auth/return-to";
import { mediaText } from "@/lib/i18n/sections/media";
import { useSection } from "@/lib/i18n/sections/define";
import { MovieCard } from "./MovieCard";

export function MovieRecommendations() {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const m = useSection(mediaText);
  const feed = useRecommendedMovies(user?.id);
  const movies = feed.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="app-content-width app-hub mq-rise">
      <header className="mb-4 flex items-center gap-3">
        <Link href="/media/movies" className="app-search-pill grid size-11 shrink-0 place-items-center" aria-label={t.common.back}>
          <ChevronLeft size={22} aria-hidden />
        </Link>
        <h1 className="text-section-title">{m.youMayLike}</h1>
      </header>
      {isLoading ? <div className="mq-skeleton h-56 rounded-[18px]" />
        : !user ? <Link className="app-search-pill inline-flex items-center px-4 text-sm font-bold" href={loginHref("/media/movies/recommended")}>{t.nav.signIn}</Link>
        : feed.isError && !feed.data ? <ErrorState title={m.loadMoviesFailed} onRetry={() => void feed.refetch()} />
        : feed.isPending ? <div className="mq-skeleton h-56 rounded-[18px]" />
        : !movies.length ? <p className="text-sm text-fg-muted">{m.noMoviesMatch}</p>
        : (
          <ul className="grid grid-cols-3 gap-2.5 desk:grid-cols-5 desk:gap-4 xl:grid-cols-7">
            {movies.map((movie) => <li key={movie.id} className="min-w-0"><MovieCard movie={movie} layout="grid" /></li>)}
          </ul>
        )}
      {feed.hasNextPage && (
        <Button variant="tonal" className="mx-auto mt-4 flex" busy={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>
          {feed.isFetchNextPageError ? t.common.retry : m.loadMoreMovies}
        </Button>
      )}
    </div>
  );
}
