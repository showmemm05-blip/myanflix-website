import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { invalidateAfterSearch, recommendationsKey } from "./recommendations";
import { seriesService } from "@/services/api/seriesService";
import { SEARCH_STALE_TIME_MS } from "@/hooks/use-search-term";
import type { SeriesQuery } from "@/types/series";

export const seriesInfiniteKey = (query: SeriesQuery) => ["series", "infinite", query] as const;

export function useRecommendedSeries(userId: string | undefined) {
  return useInfiniteQuery({
    queryKey: [...recommendationsKey("series"), userId],
    queryFn: ({ pageParam, signal }) => seriesService.getRecommendations(pageParam, 24, { signal }),
    enabled: Boolean(userId),
    initialPageParam: 1,
    getNextPageParam: ({ items, page, limit, total }) =>
      items.length > 0 && page * limit < total ? page + 1 : undefined,
  });
}

/**
 * Infinite-scroll series catalog — server-side search/filter/sort now (the
 * old client-side title filtering over one big page is gone). Same contract
 * as `useMoviesInfinite`: `pages[0].total` is the honest match count.
 */
export function useSeriesInfinite(
  query: SeriesQuery = {},
  { enabled = true }: { enabled?: boolean } = {},
) {
  const client = useQueryClient();
  return useInfiniteQuery({
    enabled,
    queryKey: seriesInfiniteKey(query),
    queryFn: async ({ pageParam, signal }) => {
      const result = await seriesService.getSeries({ ...query, page: pageParam }, { signal });
      if (pageParam === 1 && query.search?.trim() && !query.searchContext) invalidateAfterSearch(client);
      return result;
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0);
      return loaded < lastPage.total ? lastPage.page + 1 : undefined;
    },
    placeholderData: keepPreviousData,
    staleTime: SEARCH_STALE_TIME_MS,
  });
}

/** Series filter options (genres/languages/years) — the series tab's counterpart of useMovieFacets. */
export function useSeriesFacets({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["series", "facets"],
    queryFn: ({ signal }) => seriesService.getSeriesFacets({ signal }),
    staleTime: 5 * 60_000,
    enabled,
  });
}
