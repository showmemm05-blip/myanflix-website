import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { actorService } from "@/services/api/actorService";
import { SEARCH_STALE_TIME_MS } from "./use-search-term";

/** Search shows the first page. See all reuses it and loads subsequent pages on demand. */
export function useActors(credits: "movies" | "series", term: string, { enabled = true } = {}) {
  const search = term.trim() || undefined;
  return useInfiniteQuery({
    queryKey: ["actors", "infinite", credits, search],
    queryFn: ({ pageParam, signal }) =>
      actorService.searchActors({ credits, search, page: pageParam, limit: 12 }, { signal }),
    initialPageParam: 1,
    getNextPageParam: ({ items, page, limit, total }) =>
      items.length > 0 && page * limit < total ? page + 1 : undefined,
    enabled,
    staleTime: SEARCH_STALE_TIME_MS,
  });
}

export function useActor(id: string, { enabled = true } = {}) {
  return useQuery({
    enabled,
    queryKey: ["actor", id],
    queryFn: ({ signal }) => actorService.fetchActor(id, { signal }),
    staleTime: SEARCH_STALE_TIME_MS,
  });
}

/**
 * The cast filter's search — live against GET /actors from the first
 * character (a cast list is short enough that one letter is already a useful
 * narrowing, unlike the 2-char catalog search minimum).
 */
export function useActorSearch(term: string) {
  const trimmed = term.trim();
  return useQuery({
    queryKey: ["actors", "search", trimmed],
    queryFn: ({ signal }) =>
      actorService.searchActors({ search: trimmed, limit: 20 }, { signal }),
    enabled: trimmed.length >= 1,
    staleTime: 60_000,
  });
}
