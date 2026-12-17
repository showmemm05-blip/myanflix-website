import { useCallback } from "react";
import { useQueries, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useLibrary } from "@/lib/context/library-context";
import { movieService } from "@/services/api/movieService";
import { seriesService } from "@/services/api/seriesService";
import { watchlistTarget } from "@/services/api/watchlistService";
import type { Series } from "@/types/series";
import type { Movie } from "@/types/movie";

export type SavedTitle = (Movie | Series) & { entry: string; kind: "movie" | "series" };

/** Folds the per-title results into the list (module-level, so it is stable and memoised by React Query). */
function combineTitles(results: UseQueryResult<SavedTitle | null>[]) {
  return {
    titles: results
      .map((result) => result.data)
      .filter((title): title is SavedTitle => title != null),
    isLoading: results.some((result) => result.isLoading),
    isError: results.some((result) => result.isError),
  };
}

/**
 * The saved titles of My List, one query per title on the SAME key as the
 * detail page (same call and freshness rules), so:
 *  - a title already opened (or already listed) is never fetched again;
 *  - removing a title is just a filter — nothing is re-asked;
 *  - saving a title asks for that one title only.
 * (Before, the list was one query keyed on the count, so every add or
 * remove re-fetched every saved title.)
 *
 * The order is the saved order. Titles that no longer load (deleted,
 * unpublished) are left out, as before.
 */
export function useWatchlistTitles() {
  const { watchlistIds } = useLibrary();
  const queryClient = useQueryClient();
  const list = useQueries({
    queries: watchlistIds.map((entry) => {
      const queryKey = watchlistTarget(entry);
      const [kind, id] = queryKey;
      return {
        queryKey,
        queryFn: (): Promise<Movie | Series | null> => kind === "series"
          ? seriesService.getSeriesById(id)
          : movieService.getMovieById(id),
        select: (title: Movie | Series | null): SavedTitle | null => title && { ...title, kind, entry },
      };
    }),
    combine: combineTitles,
  });
  const refetch = useCallback(() => {
    for (const id of watchlistIds) void queryClient.refetchQueries({ queryKey: watchlistTarget(id), exact: true });
  }, [queryClient, watchlistIds]);
  return { ...list, refetch };
}
