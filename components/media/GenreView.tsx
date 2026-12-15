"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronLeft, Film, LayoutGrid, Tv, X } from "lucide-react";

import type { ActivePill } from "@/components/browse/ActiveFilterPills";
import { FilterSheet, type FilterSheetFacets } from "@/components/filters/FilterSheet";
import {
  AGE_RATING_LABELS,
  DEFAULT_FILTERS,
  DEFAULT_MOVIE_SORT,
  DEFAULT_SERIES_SORT,
  countActiveFilters,
  type FilterState,
} from "@/components/filters/filter-types";
import { Artwork, CardGrid, GridLoadingMore, SegmentedControl } from "@/components/system";
import { EmptyState } from "@/components/empty/EmptyState";
import { ErrorState } from "@/components/empty/ErrorState";
import { Button, buttonVariants } from "@/components/ui/button";
import { useMovieFacets, useMoviesInfinite } from "@/hooks/use-movies";
import { useSeriesFacets, useSeriesInfinite } from "@/hooks/use-series";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { mediaTypeName, mediaTypeText } from "@/lib/i18n/sections/mediaType";
import { shellText } from "@/lib/i18n/sections/shell";
import { cn } from "@/lib/utils";
import { movieService } from "@/services/api/movieService";
import type { Movie, MovieQuery, MovieSortOption } from "@/types/movie";
import type { SeriesListItem, SeriesQuery, SeriesSortOption } from "@/types/series";
import { AppliedFilters, FilterButton, InfiniteSentinel } from "./CatalogParts";
import { CategoriesOverlay, type CategoryPick } from "./CategoriesOverlay";
import { categoryKindFromParam, hubHref, useCatalogCategories, type MediaKind } from "./media-data";
import { MovieCard, SeriesCard } from "./MovieCard";

const MOVIE_SORTS: MovieSortOption[] = ["recentlyAdded", "newest", "oldest", "rating", "title", "mostViewed", "mostPurchased"];
const SERIES_SORTS: SeriesSortOption[] = ["recentlyAdded", "newest", "oldest", "title"];

/** A shareable result set for one Categories selection. */
export function GenreView() {
  const params = useSearchParams();
  const kind: MediaKind = params.get("type") === "series" ? "series" : "movies";
  const genre = params.get("genre")?.trim() || null;
  const categoryId = params.get("category")?.trim() || null;
  const nameParam = params.get("name")?.trim() || null;
  const movieType = kind === "movies" ? params.get("movieType")?.trim() || null : null;
  const languagePick = params.get("language")?.trim() || null;
  const fromBrowse = params.get("from") === "browse" && Boolean(categoryId);
  // Remount on a new pick or kind, so sort and filters start clean.
  return (
    <GenreViewInner
      key={`${kind}|${genre ?? ""}|${categoryId ?? ""}|${movieType ?? ""}|${languagePick ?? ""}`}
      kind={kind}
      genre={genre}
      categoryId={categoryId}
      nameParam={nameParam}
      movieType={movieType}
      languagePick={languagePick}
      fromBrowse={fromBrowse}
    />
  );
}

function GenreViewInner({
  kind,
  genre,
  categoryId,
  nameParam,
  movieType,
  languagePick,
  fromBrowse,
}: {
  kind: MediaKind;
  genre: string | null;
  categoryId: string | null;
  nameParam: string | null;
  movieType: string | null;
  languagePick: string | null;
  fromBrowse: boolean;
}) {
  const { t } = useLanguage();
  const m = useSection(mediaText);
  const s = useSection(shellText);
  const mt = useSection(mediaTypeText);
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const [filters, setFilters] = useState<FilterState>({
    ...DEFAULT_FILTERS,
    sort: kind === "series" ? (DEFAULT_SERIES_SORT as MovieSortOption) : DEFAULT_MOVIE_SORT,
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);
  // Keep legacy URLs that open the sheet directly working.
  const overlayParam = params.get("categories");
  const closeOverlay = () => {
    setOverlayOpen(false);
    if (overlayParam === null) return;
    const qs = new URLSearchParams(params.toString());
    qs.delete("categories");
    router.replace(qs.size ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const categories = useCatalogCategories(isAuthenticated && Boolean(categoryId));
  const categoryName = categoryId ? categories.data?.find((c) => c.id === categoryId)?.name ?? nameParam : null;
  const typeName = movieType ? mt.movies(mediaTypeName(mt, movieType)) : null;
  const allName = kind === "series" ? m.allSeries : m.allMovies;
  const pickName = genre ?? categoryName ?? typeName ?? languagePick ?? allName;
  const current: CategoryPick = genre ? `genre:${genre}` : categoryId ? `category:${categoryId}`
    : movieType ? `type:${movieType}` : languagePick ? `language:${languagePick}` : "all";

  const sortLabels: Record<MovieSortOption, string> = {
    relevance: t.filters.sortRelevance,
    recentlyAdded: t.filters.sortRecentlyAdded,
    newest: t.filters.sortNewest,
    oldest: t.filters.sortOldest,
    rating: t.filters.sortRating,
    title: t.filters.sortTitle,
    mostViewed: t.filters.sortMostViewed,
    mostPurchased: t.filters.sortMostPurchased,
  };
  const sortOptions = (kind === "series" ? SERIES_SORTS : MOVIE_SORTS).map((value) => ({ value, label: sortLabels[value] }));
  const defaultSort = kind === "series" ? DEFAULT_SERIES_SORT : DEFAULT_MOVIE_SORT;

  // ── Queries ────────────────────────────────────────────────────────
  const movieQuery: MovieQuery = useMemo(
    () => ({
      genres: genre ? [genre] : filters.genres.length > 0 ? filters.genres : undefined,
      categoryId: categoryId ?? undefined,
      languages: languagePick ? [languagePick] : filters.languages.length > 0 ? filters.languages : undefined,
      actorIds: filters.actors.length > 0 ? filters.actors.map((a) => a.id) : undefined,
      directors: filters.directors.length > 0 ? filters.directors : undefined,
      countries: movieType ? [movieType] : filters.countries.length > 0 ? filters.countries : undefined,
      ageRatings: filters.ageRatings.length > 0 ? filters.ageRatings : undefined,
      yearFrom: filters.yearFrom,
      yearTo: filters.yearTo,
      ratingMin: filters.ratingMin,
      ratingMax: filters.ratingMax,
      durationMin: filters.durationMin,
      durationMax: filters.durationMax,
      accessType: filters.accessType,
      sort: filters.sort !== DEFAULT_MOVIE_SORT ? filters.sort : undefined,
      limit: 30,
    }),
    [genre, categoryId, languagePick, movieType, filters],
  );
  const seriesQuery: SeriesQuery = useMemo(
    () => ({
      genres: genre ? [genre] : filters.genres.length > 0 ? filters.genres : undefined,
      categoryId: categoryId ?? undefined,
      languages: languagePick ? [languagePick] : filters.languages.length > 0 ? filters.languages : undefined,
      yearFrom: filters.yearFrom,
      yearTo: filters.yearTo,
      accessType: filters.accessType,
      sort: filters.sort !== DEFAULT_SERIES_SORT ? (filters.sort as SeriesSortOption) : undefined,
      limit: 30,
    }),
    [genre, categoryId, languagePick, filters],
  );

  const categoryArt = useQuery({
    queryKey: ["media", "category-art", "movies", { categoryId }],
    queryFn: async ({ signal }) => {
      const page = await movieService.getMovies({ categoryId: categoryId ?? undefined, limit: 1 }, { signal });
      return { total: page.total, picture: page.items[0]?.coverUrl ?? page.items[0]?.posterUrl };
    },
    enabled: fromBrowse,
    staleTime: 60_000,
  });

  // ── Filters: count, pills ──────────────────────────────────────────
  const visibleFilters: FilterState =
    kind === "series"
      ? { ...DEFAULT_FILTERS, sort: filters.sort, genres: filters.genres, languages: filters.languages, yearFrom: filters.yearFrom, yearTo: filters.yearTo, accessType: filters.accessType }
      : filters;
  const activeCount = countActiveFilters({
    ...visibleFilters,
    genres: genre ? [] : visibleFilters.genres,
    languages: languagePick ? [] : visibleFilters.languages,
    countries: movieType ? [] : visibleFilters.countries,
  });
  const update = useCallback((next: Partial<FilterState>) => setFilters((prev) => ({ ...prev, ...next })), []);
  const clearFilters = useCallback(
    () => setFilters({ ...DEFAULT_FILTERS, sort: defaultSort as MovieSortOption }),
    [defaultSort],
  );

  const pills: ActivePill[] = [];
  const pushList = (
    key: string,
    values: string[],
    field: "genres" | "languages" | "directors" | "countries",
    labelOf: (value: string) => string = (value) => value,
  ) => {
    for (const value of values) {
      pills.push({ key: `${key}:${value}`, label: labelOf(value), onRemove: () => update({ [field]: filters[field].filter((v) => v !== value) }) });
    }
  };
  if (!genre) pushList("genre", visibleFilters.genres, "genres");
  if (!languagePick) pushList("language", visibleFilters.languages, "languages");
  pushList("director", visibleFilters.directors, "directors");
  // The movie TYPE ("Korean movies"), kept in the API's `country` field.
  if (!movieType) pushList("country", visibleFilters.countries, "countries", (value) => mt.movies(mediaTypeName(mt, value)));
  for (const actor of visibleFilters.actors) {
    pills.push({ key: `actor:${actor.id}`, label: actor.name, onRemove: () => update({ actors: filters.actors.filter((a) => a.id !== actor.id) }) });
  }
  for (const rating of visibleFilters.ageRatings) {
    pills.push({ key: `age:${rating}`, label: AGE_RATING_LABELS[rating], onRemove: () => update({ ageRatings: filters.ageRatings.filter((r) => r !== rating) }) });
  }
  const range = (from?: number, to?: number) =>
    from !== undefined && to !== undefined ? (from === to ? String(from) : `${from}–${to}`) : from !== undefined ? `≥ ${from}` : `≤ ${to}`;
  if (visibleFilters.yearFrom !== undefined || visibleFilters.yearTo !== undefined) {
    pills.push({ key: "years", label: range(visibleFilters.yearFrom, visibleFilters.yearTo), onRemove: () => update({ yearFrom: undefined, yearTo: undefined }) });
  }
  if (visibleFilters.ratingMin !== undefined || visibleFilters.ratingMax !== undefined) {
    pills.push({
      key: "rating",
      label: `${t.filters.rating} ${range(visibleFilters.ratingMin, visibleFilters.ratingMax)}`,
      onRemove: () => update({ ratingMin: undefined, ratingMax: undefined }),
    });
  }
  if (visibleFilters.durationMin !== undefined || visibleFilters.durationMax !== undefined) {
    pills.push({
      key: "duration",
      label: `${t.filters.duration} ${range(visibleFilters.durationMin, visibleFilters.durationMax)}`,
      onRemove: () => update({ durationMin: undefined, durationMax: undefined }),
    });
  }
  if (visibleFilters.accessType) {
    pills.push({
      key: "access",
      label: visibleFilters.accessType === "FREE" ? t.search.accessFree : t.search.accessSubscription,
      onRemove: () => update({ accessType: undefined }),
    });
  }
  if (visibleFilters.sort !== defaultSort) {
    pills.push({ key: "sort", label: sortLabels[visibleFilters.sort], onRemove: () => update({ sort: defaultSort as MovieSortOption }) });
  }
  const narrowed = pills.length > 0;

  // ── Navigation ────────────────────────────────────────────────────
  const setKind = (next: MediaKind) => {
    const qs = new URLSearchParams(params.toString());
    qs.set("type", next);
    router.replace(`${pathname}?${qs.toString()}`, { scroll: false });
  };
  const backHref = fromBrowse ? "/media/categories" : kind === "series" ? hubHref(kind) : "/media/movies";
  const browseAll = kind === "series" ? m.browseAllSeries : m.browseAllMovies;
  const EmptyIcon = kind === "series" ? Tv : Film;
  const noun = kind === "series" ? m.seriesCount : m.movieCount;

  // Everything below depends on the list of the kind on screen.
  const renderPage = (feed: GenreFeed) => {
    const { movies, series, total } = feed;
    const infinite = feed;
    const itemCount = kind === "series" ? series.length : movies.length;

    const countReady = total !== undefined && !infinite.isPlaceholderData;
    const countLabel = !countReady ? null : narrowed ? t.filters.matchCount(total ?? 0) : noun(total ?? 0);

    // ── Sheet ─────────────────────────────────────────────────────────
    const facetData = feed.facets;
    const sheetFacets: FilterSheetFacets | undefined = facetData
      ? {
          ...facetData,
          // The genre is the page itself when a genre is open.
          genres: genre ? [] : facetData.genres,
          languages: languagePick ? [] : facetData.languages,
          countries: movieType ? [] : facetData.countries,
        }
      : undefined;
    const handleSheetChange = (next: Partial<FilterState>) => {
      if (kind === "movies") {
        update(next);
        return;
      }
      const patch: Partial<FilterState> = {};
      if (next.sort !== undefined) patch.sort = next.sort;
      if (next.genres !== undefined) patch.genres = next.genres;
      if (next.languages !== undefined) patch.languages = next.languages;
      if ("yearFrom" in next) patch.yearFrom = next.yearFrom;
      if ("yearTo" in next) patch.yearTo = next.yearTo;
      if ("accessType" in next) patch.accessType = next.accessType;
      update(patch);
    };

    return (
      <div className="app-content-width mq-rise">
        <section aria-labelledby="h-pick" className="pt-5">
          {fromBrowse && (
            <div className="relative isolate flex min-h-56 items-end overflow-hidden rounded-2xl px-5 py-5 desk:min-h-72">
              <Artwork src={categoryArt.data?.picture} seed={pickName} variant="landscape" sizes="95vw" zoomOnHover={false} />
              <div aria-hidden className="absolute inset-0 bg-linear-to-t from-black/95 via-black/40 to-transparent" />
              <h1 id="h-pick" className="relative text-title">{pickName}</h1>
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Link href={backHref} aria-label={t.common.back} className="app-search-pill grid size-11 shrink-0 place-items-center rounded-full">
                {fromBrowse ? <ChevronLeft size={21} aria-hidden /> : <X size={20} aria-hidden />}
              </Link>
              {!fromBrowse && (
                <>
                  <h1 id="h-pick" className="sr-only">{pickName}</h1>
                  <button type="button" aria-haspopup="dialog"
                    aria-label={current === "all" ? m.categories : m.changeCategory(pickName)}
                    onClick={() => setOverlayOpen(true)}
                    className={`app-search-pill flex min-w-0 cursor-pointer items-center justify-center gap-2 px-3 text-sm font-bold ${current === "all" ? "size-11 rounded-full" : "border-link/45 text-link"}`}>
                    {current === "all" ? <LayoutGrid size={20} aria-hidden /> : <>{pickName}<ChevronDown size={16} className="shrink-0" aria-hidden /></>}
                  </button>
                </>
              )}
            </div>
            {fromBrowse && (
              <SegmentedControl
                fit label={m.show} value={kind} onChange={setKind}
                options={[{ value: "movies", label: m.movies }, { value: "series", label: m.series }]}
              />
            )}
            <FilterButton count={activeCount} onClick={() => setFiltersOpen(true)} />
          </div>

          <p role="status" className="mt-3.5 text-sm leading-5 text-fg-faint tabular-nums">
            {countLabel ?? <span aria-hidden>—</span>}
          </p>
          <AppliedFilters pills={pills} onClearAll={clearFilters} className="mt-3.5" />

          {infinite.isError && itemCount === 0 ? (
            <ErrorState className="pt-6" description={s.errorBody} onRetry={feed.refetch} />
          ) : !infinite.isLoading && itemCount === 0 && !infinite.hasNextPage ? (
            <EmptyState
              icon={EmptyIcon}
              headingLevel="h2"
              title={
                narrowed
                  ? kind === "series"
                    ? m.noSeriesFiltered
                    : m.noMoviesFiltered
                  : kind === "series"
                    ? m.noSeriesIn(pickName)
                    : m.noMoviesIn(pickName)
              }
              description={narrowed ? m.emptyFilteredBody : m.emptyPickBody}
              action={
                narrowed ? (
                  <Button variant="play" size="cta" onClick={clearFilters}>
                    {m.clearFilters}
                  </Button>
                ) : (
                  <>
                    <Link href={backHref} className={buttonVariants({ variant: "play", size: "cta" })}>
                      {browseAll}
                    </Link>
                    <Button variant="tonal" size="cta" aria-haspopup="dialog" onClick={() => setOverlayOpen(true)}>
                      {m.otherCategories}
                    </Button>
                  </>
                )
              }
            />
          ) : (
            <>
              <CardGrid
                kind="posters"
                aria-busy={infinite.isLoading || infinite.isFetchingNextPage || undefined}
                className={cn("mt-[22px] transition-opacity duration-200", infinite.isPlaceholderData && "opacity-60")}
              >
                {kind === "series"
                  ? series.map((item, i) => <SeriesCard key={item.id} series={item} priority={i < 7} />)
                  : movies.map((movie, i) => <MovieCard key={movie.id} movie={movie} priority={i < 7} />)}
                {infinite.isLoading && (
                  <GridLoadingMore kind="poster" count={14} label={s.loading} />
                )}
                {infinite.isFetchingNextPage && (
                  <GridLoadingMore kind="poster" count={7} label={kind === "series" ? m.loadingMoreSeries : m.loadingMoreMovies} />
                )}
              </CardGrid>
              <InfiniteSentinel
                hasNextPage={infinite.hasNextPage}
                isFetchingNextPage={infinite.isFetchingNextPage}
                onLoadMore={feed.loadMore}
              />
            </>
          )}
        </section>

        <FilterSheet
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          values={visibleFilters}
          onChange={handleSheetChange}
          onClear={clearFilters}
          sortOptions={sortOptions}
          isSeries={kind === "series"}
          facets={sheetFacets}
          activeCount={activeCount}
          resultTotal={total}
          isCounting={infinite.isFetching}
        />
        <CategoriesOverlay
          open={overlayOpen || overlayParam !== null}
          onClose={closeOverlay}
          onNavigate={() => setOverlayOpen(false)}
          initialKind={overlayParam === null ? kind : categoryKindFromParam(overlayParam, kind)}
          current={current}
          currentKind={kind}
        />
      </div>
    );
  };

  return kind === "series" ? (
    <SeriesFeed query={seriesQuery}>
      {renderPage}
    </SeriesFeed>
  ) : (
    <MoviesFeed query={movieQuery}>{renderPage}</MoviesFeed>
  );
}

/* ═══════════════════════════════ THE FEEDS ═══════════════════════════════ */

/** The list of the kind on screen, its filter options and its loading state. */
interface GenreFeed {
  movies: Movie[];
  series: SeriesListItem[];
  total: number | undefined;
  facets: FilterSheetFacets | undefined;
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isPlaceholderData: boolean;
  hasNextPage: boolean;
  refetch: () => void;
  loadMore: () => void;
}

/** Movies of the pick — matched by the server (genre / categoryId). */
function MoviesFeed({ query, children }: { query: MovieQuery; children: (feed: GenreFeed) => ReactNode }) {
  const facets = useMovieFacets();
  const infinite = useMoviesInfinite(query);
  const movies = useMemo(() => infinite.data?.pages.flatMap((p) => p.items) ?? [], [infinite.data]);
  const { fetchNextPage, refetch } = infinite;
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);
  const retry = useCallback(() => void refetch(), [refetch]);
  return children({
    movies,
    series: [],
    total: infinite.data?.pages[0]?.total,
    facets: facets.data,
    isLoading: infinite.isLoading,
    isError: infinite.isError,
    isFetching: infinite.isFetching,
    isFetchingNextPage: infinite.isFetchingNextPage,
    isPlaceholderData: infinite.isPlaceholderData,
    hasNextPage: infinite.hasNextPage,
    refetch: retry,
    loadMore,
  });
}

/** Series of the pick — matched by the server (genre / categoryId), same as movies. */
function SeriesFeed({ query, children }: { query: SeriesQuery; children: (feed: GenreFeed) => ReactNode }) {
  const facets = useSeriesFacets();
  const infinite = useSeriesInfinite(query);
  const series = useMemo(() => infinite.data?.pages.flatMap((p) => p.items) ?? [], [infinite.data]);
  const { fetchNextPage, refetch } = infinite;
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);
  const retry = useCallback(() => void refetch(), [refetch]);
  return children({
    movies: [],
    series,
    total: infinite.data?.pages[0]?.total,
    facets: facets.data,
    isLoading: infinite.isLoading,
    isError: infinite.isError,
    isFetching: infinite.isFetching,
    isFetchingNextPage: infinite.isFetchingNextPage,
    isPlaceholderData: infinite.isPlaceholderData,
    hasNextPage: infinite.hasNextPage,
    refetch: retry,
    loadMore,
  });
}
