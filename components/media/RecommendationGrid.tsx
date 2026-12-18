"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { ErrorState } from "@/components/empty/ErrorState";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { loginHref } from "@/lib/auth/return-to";
import { mediaText } from "@/lib/i18n/sections/media";
import { useSection } from "@/lib/i18n/sections/define";
import type { PaginatedResponse } from "@/types/api";

interface Props<T> {
  kind: "movies" | "series";
  feed: UseInfiniteQueryResult<InfiniteData<PaginatedResponse<T>>>;
  renderItem: (item: T) => ReactNode;
}

export function RecommendationGrid<T extends { id: string }>({ kind, feed, renderItem }: Props<T>) {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const m = useSection(mediaText);
  const isSeries = kind === "series";
  const items = useMemo(() => {
    const unique = new Map<string, T>();
    for (const page of feed.data?.pages ?? []) {
      for (const item of page.items) unique.set(item.id, item);
    }
    return [...unique.values()];
  }, [feed.data]);

  return (
    <div className="app-content-width app-hub mq-rise">
      <header className="mb-4 flex items-center gap-3">
        <Link href={isSeries ? "/media/movies?tab=series" : "/media/movies"} className="app-search-pill grid size-11 shrink-0 place-items-center" aria-label={t.common.back}>
          <ChevronLeft size={22} aria-hidden />
        </Link>
        <h1 className="text-title">{isSeries ? m.youMayLikeSeries : m.youMayLike}</h1>
      </header>
      {isLoading ? <div className="mq-skeleton h-56 rounded-[18px]" />
        : !user ? <Link className="app-search-pill inline-flex items-center px-4 text-sm font-bold" href={loginHref(`/media/${kind}/recommended`)}>{t.nav.signIn}</Link>
        : feed.isError && !feed.data ? <ErrorState title={isSeries ? m.loadSeriesFailed : m.loadMoviesFailed} onRetry={() => void feed.refetch()} />
        : feed.isPending ? <div className="mq-skeleton h-56 rounded-[18px]" />
        : !items.length ? <p className="text-sm text-fg-muted">{isSeries ? m.noSeriesMatch : m.noMoviesMatch}</p>
        : (
          <ul className="grid grid-cols-3 gap-2.5 desk:grid-cols-5 desk:gap-4 xl:grid-cols-7">
            {items.map((item) => (
              <li key={item.id} className="min-w-0">{renderItem(item)}</li>
            ))}
          </ul>
        )}
      {feed.hasNextPage && (
        <Button variant="tonal" className="mx-auto mt-4 flex" busy={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>
          {feed.isFetchNextPageError ? t.common.retry : isSeries ? m.loadMoreSeries : m.loadMoreMovies}
        </Button>
      )}
    </div>
  );
}
