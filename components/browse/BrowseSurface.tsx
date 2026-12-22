"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { usePathname, useSearchParams } from "next/navigation";

import { BookCard } from "@/components/cards/BookCard";
import { PersonDisc } from "@/components/cards/PersonDisc";
import { EmptyState } from "@/components/empty/EmptyState";
import { ErrorState } from "@/components/empty/ErrorState";
import { SignInEmptyState } from "@/components/empty/SignInEmptyState";
import type { FilterSheetFacets } from "@/components/filters/FilterSheet";
import {
  DEFAULT_FILTERS,
  type FilterState,
  type SeriesFilterState,
} from "@/components/filters/filter-types";
import { MEDIA_CHIP_HREF } from "@/components/layout/MediaChipStrip";
import { InfiniteSentinel } from "@/components/media/CatalogParts";
import type { CategoryPick } from "@/components/media/CategoriesOverlay";
import { genreViewHref, type CategoryKind } from "@/components/media/media-data";
import { CardGrid, GridLoadingMore, Row, SeeAllAction } from "@/components/system/Row";
import { ChevronDownIcon, FilterIcon, SearchIcon } from "@/components/system/icons";
import { Button } from "@/components/ui/button";
import { useSearchPeople } from "@/hooks/use-search-people";
import { useBooksInfinite } from "@/hooks/use-books";
import { useCatalogFilters } from "@/hooks/use-catalog-filters";
import { useMovieFacets, useMoviesInfinite } from "@/hooks/use-movies";
import { useSeriesFacets, useSeriesInfinite } from "@/hooks/use-series";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { formatDuration } from "@/lib/format";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { searchText } from "@/lib/i18n/sections/search";
import { cn } from "@/lib/utils";
import type { Book } from "@/types/book";
import type { SeriesSortOption } from "@/types/series";
import { BrowseBar, type BrowseTab } from "./BrowseBar";
import { ActiveFilterPills } from "./ActiveFilterPills";
import { PosterGrid } from "./PosterGrid";
import { BrowseCategoriesEntry, RecentSearches } from "./SearchIdle";
import { movieToBrowseItem, seriesToBrowseItem, type BrowseItem } from "./browse-item";
import { useRecentSearches } from "./recent-searches";
import { peopleHref, personHref } from "./people-links";

const SCROLL_STORAGE_KEY = "myanflix-movies-scroll";

// "Sort & filter" is closed until asked for, so its code is fetched on first
// open instead of with the page.
const FilterSheet = dynamic(() => import("@/components/filters/FilterSheet").then((mod) => mod.FilterSheet), {
  ssr: false,
});

const CategoriesOverlay = dynamic(() => import("@/components/media/CategoriesOverlay").then((mod) => mod.CategoriesOverlay), {
  ssr: false,
});

const FOCUS = "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link";

/** Search a media category with the catalogue's shared filters and pagination. */
export function BrowseSurface() {
  const { t } = useLanguage();
  const sx = useSection(searchText);
  const m = useSection(mediaText);
  const { isAuthenticated, isLoading: isAuthLoading, user } = useAuth();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  // Where a guest lands again after signing in: this exact tab, term and filters.
  const signInReturnTo = queryString ? `${pathname}?${queryString}` : pathname;
  const resultsId = useId();
  const headingId = useId();
  const sortId = useId();

  const {
    tab,
    setTab,
    allowedTabs,
    search,
    setSearch,
    effectiveTerm,
    isDebouncing,
    isTooShort,
    clearSearch,
    filters,
    seriesFilters,
    updateFilters,
    updateSeriesFilters,
    clearAll,
    activeCount,
    pills,
    movieQuery,
    seriesQuery,
    movieSortOptions,
    seriesSortOptions,
    hydrated,
  } = useCatalogFilters("search");

  // The address can change the tab after mount — the Media chip strip's
  // "Series" chip links to `?tab=series` while this page is already open.
  // Follow the URL when IT changes (never when our own tab click is still on
  // its way into the address bar).
  const urlTab = searchParams.get("tab");
  const [seenUrlTab, setSeenUrlTab] = useState(urlTab);
  if (urlTab !== seenUrlTab) {
    setSeenUrlTab(urlTab);
    if (urlTab && urlTab !== tab && allowedTabs.includes(urlTab as BrowseTab)) setTab(urlTab as BrowseTab);
  }

  const recent = useRecentSearches(user?.id ?? null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // The lazy sheet stays mounted from its first open on (so it can animate closed).
  const [filtersMounted, setFiltersMounted] = useState(false);
  if (filtersOpen && !filtersMounted) setFiltersMounted(true);

  const isMoviesTab = tab === "movies";
  const isCatalogTab = tab === "movies" || tab === "series";
  const kind: CategoryKind = tab === "music" ? "movies" : tab;
  const resultsView = Boolean(effectiveTerm) || (isCatalogTab && (activeCount > 0 || pills.length > 0));
  const canBrowse = hydrated && tab !== "music" && (kind !== "books" || isAuthenticated);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categories, setCategories] = useState<Partial<Record<CategoryKind, { pick: CategoryPick; label: string }>>>({});
  // Discovery picks belong to one tab. A search or advanced filter uses its own query.
  const selection = resultsView ? undefined : categories[kind];
  const pick = selection?.pick ?? "all";
  const categoryId = pick.startsWith("category:") ? pick.slice("category:".length) : undefined;
  const categoryQuery = {
    ...(categoryId && { categoryId }),
    ...(pick.startsWith("genre:") && { genres: [pick.slice("genre:".length)] }),
    ...(pick.startsWith("language:") && { languages: [pick.slice("language:".length)] }),
    ...(pick.startsWith("type:") && { countries: [pick.slice("type:".length)] }),
  };

  const movieFacets = useMovieFacets({ enabled: isMoviesTab && filtersOpen });
  const seriesFacets = useSeriesFacets({ enabled: tab === "series" && filtersOpen });
  const moviesInfinite = useMoviesInfinite(
    { ...movieQuery, ...(isMoviesTab && categoryQuery) },
    { enabled: hydrated && isMoviesTab },
  );
  const seriesInfinite = useSeriesInfinite(
    { ...seriesQuery, ...(tab === "series" && categoryQuery) },
    { enabled: hydrated && tab === "series" },
  );
  const booksQuery = useBooksInfinite(
    { limit: 30, search: effectiveTerm || undefined, categoryId: tab === "books" ? categoryId : undefined },
    { enabled: canBrowse && tab === "books" },
  );
  const showPeople = canBrowse && (!isCatalogTab || !pills.length);
  const peopleQuery = useSearchPeople(kind, effectiveTerm, showPeople);
  const personPage = showPeople ? peopleQuery.data?.pages[0] : undefined;
  const resultsInfinite = kind === "books" ? booksQuery : kind === "series" ? seriesInfinite : moviesInfinite;
  const isSearching = isDebouncing || resultsInfinite.isFetching || (showPeople && peopleQuery.isLoading);
  const countIsStale = resultsInfinite.isPlaceholderData;
  const totalForTab = resultsInfinite.data?.pages[0]?.total;
  const countReady = totalForTab !== undefined && !countIsStale && !isDebouncing;
  const displayTotal = totalForTab ?? 0;

  const books = useMemo(() => booksQuery.data?.pages.flatMap((p) => p.items) ?? [], [booksQuery.data]);
  const movieItems = useMemo(
    () => moviesInfinite.data?.pages.flatMap((page) =>
      page.items.map((movie) => movieToBrowseItem(movie, formatDuration(movie.duration)))) ?? [],
    [moviesInfinite.data],
  );
  const seriesItems = useMemo(
    () => seriesInfinite.data?.pages.flatMap((page) =>
      page.items.map((item) => seriesToBrowseItem(item, t.browse.episodeCount(item.episodeCount)))) ?? [],
    [seriesInfinite.data, t],
  );

  // Keep name-only matches visible without a contradictory "no results" message.
  const peopleOnly = showPeople && !!effectiveTerm && totalForTab === 0 && !countIsStale &&
    !resultsInfinite.isError && (peopleQuery.isLoading || !!personPage?.total);
  const contentLoading = !hydrated || resultsInfinite.isLoading || (showPeople && peopleQuery.isLoading) ||
    (tab === "books" && isAuthLoading);
  const scrollRestored = useRef(false);
  useEffect(() => {
    if (scrollRestored.current || contentLoading) return;
    try {
      const saved = sessionStorage.getItem(SCROLL_STORAGE_KEY);
      if (saved) window.scrollTo({ top: Number(saved) });
    } catch {
      // Storage blocked — start at the top.
    }
    scrollRestored.current = true;
  }, [contentLoading]);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        try {
          sessionStorage.setItem(SCROLL_STORAGE_KEY, String(window.scrollY));
        } catch {
          // Storage blocked — nothing to restore later, which is fine.
        }
        ticking = false;
      });
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // The drawer edits one shape for both tabs; series get the subset view and
  // movie-only fields are stripped from their patches below.
  const sheetValues: FilterState = isMoviesTab
    ? filters
    : {
        ...DEFAULT_FILTERS,
        sort: seriesFilters.sort,
        genres: seriesFilters.genres,
        languages: seriesFilters.languages,
        yearFrom: seriesFilters.yearFrom,
        yearTo: seriesFilters.yearTo,
        accessType: seriesFilters.accessType,
      };

  const sheetFacets: FilterSheetFacets | undefined = isMoviesTab
    ? movieFacets.data
    : seriesFacets.data
      ? {
          genres: seriesFacets.data.genres,
          languages: seriesFacets.data.languages,
          years: seriesFacets.data.years,
        }
      : undefined;

  const handleSheetChange = (next: Partial<FilterState>) => {
    if (isMoviesTab) {
      updateFilters(next);
      return;
    }
    // Series carry no cast/director/country/age-rating/duration filters —
    // apply only the fields their state has, rather than storing values the
    // query would silently ignore.
    const patch: Partial<SeriesFilterState> = {};
    if (next.sort !== undefined) patch.sort = next.sort as SeriesSortOption;
    if (next.genres !== undefined) patch.genres = next.genres;
    if (next.languages !== undefined) patch.languages = next.languages;
    if ("yearFrom" in next) patch.yearFrom = next.yearFrom;
    if ("yearTo" in next) patch.yearTo = next.yearTo;
    if ("accessType" in next) patch.accessType = next.accessType;
    updateSeriesFilters(patch);
  };

  const sortValue = isMoviesTab ? filters.sort : seriesFilters.sort;
  const sortOptions = isMoviesTab ? movieSortOptions : seriesSortOptions;
  const onSortChange = (sort: string) =>
    isMoviesTab
      ? updateFilters({ sort: sort as FilterState["sort"] })
      : updateSeriesFilters({ sort: sort as SeriesSortOption });

  /**
   * Back to the Search page: the term and this tab's filters go. Books have no
   * filters of their own — only the term goes, so the Series filters (which
   * the shared clearAll resets on any non-Movies tab) are left alone.
   */
  const backToSearch = () => {
    clearSearch();
    if (isCatalogTab) clearAll();
  };

  const replayRecent = (term: string) => {
    setSearch(term);
    recent.remember(term);
  };

  // ── The scope tabs' counts (results view only; only what is known) ──
  const tabCounts: Partial<Record<BrowseTab, number>> | undefined =
    resultsView && canBrowse && countReady && !peopleOnly ? { [tab]: displayTotal } : undefined;

  const tabLabel = { movies: t.search.movies, series: t.search.series, books: t.search.books, music: t.search.music }[tab];

  // ── Heading for the results section ──
  const resultsHeading = effectiveTerm
    ? t.browse.resultsFor(effectiveTerm)
    : selection?.label ?? (isMoviesTab ? m.allMovies : kind === "series" ? m.allSeries : m.allBooks);
  const HeadingTag = resultsView ? "h1" : "h2";

  const countLine = (label: string | null, pending: boolean) =>
    label !== null ? (
      <span role="status" className="text-sm leading-5 text-fg-faint nums">
        {label}
      </span>
    ) : pending ? (
      <span aria-hidden className="mq-skeleton inline-block h-3.5 w-[88px] rounded-[5px]" />
    ) : null;

  const catalogCount = countLine(
    !countReady ? null : resultsView ? t.filters.matchCount(displayTotal)
      : kind === "books" ? t.media.bookCount(displayTotal) : t.browse.titleCount(displayTotal),
    !resultsInfinite.isError,
  );

  const tools = (
    <div className={cn("flex flex-wrap items-center gap-2.5", resultsView && "max-desk:w-full max-desk:justify-between")}>
      <div className={cn("relative", !resultsView && "max-desk:hidden")}>
        <label htmlFor={sortId} className="sr-only">
          {t.filters.sortBy}
        </label>
        <select
          id={sortId}
          value={sortValue}
          onChange={(e) => onSortChange(e.target.value)}
          className={cn(
            "h-10 cursor-pointer appearance-none rounded-full border-0 bg-raised pr-[38px] pl-4 text-sm font-bold text-fg [color-scheme:dark] transition-colors duration-150 hover:bg-raised-hover",
            FOCUS,
          )}
        >
          {sortOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon size={16} aria-hidden className="pointer-events-none absolute top-3 right-3.5 text-fg-muted" />
      </div>

      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={filtersOpen}
        aria-label={activeCount > 0 ? sx.sortAndFilterCount(activeCount) : sx.sortAndFilter}
        onClick={() => setFiltersOpen(true)}
        className={cn(
          "mq-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[12px] border-0 pr-3 pl-3.5 text-sm font-extrabold text-fg",
          !resultsView && "max-desk:w-10 max-desk:justify-center max-desk:px-0",
          activeCount > 0 ? "bg-crimson/18" : "bg-tonal hover:bg-tonal-hover",
          filtersOpen && "shadow-[inset_0_0_0_1.5px_var(--mq-link)]",
          FOCUS,
        )}
      >
        <FilterIcon size={18} />
        <span className={cn(!resultsView && "max-desk:hidden")}>{sx.sortAndFilter}</span>
        {activeCount > 0 && (
          <span aria-hidden className="h-5 min-w-5 rounded-full bg-crimson px-1.5 text-center text-[11px] leading-5 font-extrabold nums">
            {activeCount}
          </span>
        )}
      </button>
    </div>
  );

  const emptyActions = (onClearSearch: boolean) => (
    <>
      {isCatalogTab && (activeCount > 0 || pills.length > 0) && (
        <Button variant="play" size="cta" onClick={clearAll}>
          {sx.clearFilters}
        </Button>
      )}
      {onClearSearch && (
        <button
          type="button"
          onClick={clearSearch}
          className={cn("mq-link cursor-pointer rounded-[6px] border-0 bg-transparent text-[15px] leading-5", FOCUS)}
        >
          {t.browse.clearSearch}
        </button>
      )}
    </>
  );

  return (
    <div className="relative flex flex-col pb-[clamp(56px,6vw,96px)]">
      <BrowseBar
        tab={tab}
        onTabChange={setTab}
        tabs={allowedTabs}
        search={search}
        onSearchChange={setSearch}
        onBack={resultsView ? backToSearch : undefined}
        allHref={effectiveTerm ? `/search?q=${encodeURIComponent(effectiveTerm)}` : "/search"}
        tabCounts={tabCounts}
        tabsLabel={resultsView ? sx.resultsIn : sx.searchIn}
        controlsId={resultsId}
        isSearching={isSearching}
        isTooShort={isTooShort}
        onCommitSearch={recent.remember}
        settledTerm={effectiveTerm}
      />

      <div id={resultsId} role={allowedTabs.length > 1 ? "tabpanel" : undefined} aria-label={tabLabel}>
        {kind === "books" && !isAuthenticated && !isAuthLoading ? (
          <SignInEmptyState
            title={t.browse.booksSignInTitle}
            description={t.browse.booksSignInBody}
            returnTo={signInReturnTo}
          />
        ) : tab !== "music" && (
          <div className="mt-[clamp(28px,2.8vw,40px)] flex flex-col gap-7 max-desk:mt-6">
            {!resultsView && <RecentSearches terms={recent.terms} onReplay={replayRecent} onClear={recent.clear} />}
            {showPeople && (personPage?.items.length || peopleQuery.isLoading ? (
              <Row
                key={`${kind}:${effectiveTerm}`}
                title={kind === "books" ? m.authors : sx.actors}
                subtitle={peopleOnly && personPage
                  ? kind === "books" ? sx.authorCount(personPage.total) : t.movieDetail.castCount(personPage.total)
                  : undefined}
                seeAllHref={!effectiveTerm ? peopleHref(kind) : undefined}
                seeAllTone="text"
                railClassName={cn(
                  "desk:mx-gutter desk:scroll-pl-0 desk:px-0 desk:[&>span:last-child]:hidden",
                  personPage?.items.length === personPage?.limit && "desk:justify-between",
                )}
              >
                {personPage ? personPage.items.map((person) => (
                  <PersonDisc key={person.id} name={person.name} imageUrl={person.imageUrl} size={84}
                    className="min-h-[130px] desk:w-[84px]" href={personHref(kind, person.id, { term: effectiveTerm })} />
                )) : Array.from({ length: 12 }, (_, i) => (
                  <div key={i} aria-hidden className="flex min-h-[130px] w-[104px] shrink-0 flex-col items-center gap-2.5 desk:w-[84px]">
                    <span className="mq-skeleton size-[84px] rounded-full" />
                    <span className="mq-skeleton h-4 w-16 rounded" />
                  </div>
                ))}
              </Row>
            ) : peopleQuery.isError ? (
              <ErrorState className="px-gutter" title={sx.suggestErrorTitle} onRetry={() => void peopleQuery.refetch()} />
            ) : null)}
            {!resultsView && canBrowse && <BrowseCategoriesEntry kind={kind} onOpen={() => setCategoryOpen(true)} />}

            {!peopleOnly && (
              <section aria-labelledby={headingId} className="px-gutter">
                <div className={cn("flex items-center justify-between gap-x-3 gap-y-4 desk:flex-wrap", resultsView && "flex-wrap")}>
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-3.5 gap-y-1">
                    <HeadingTag
                      id={headingId}
                      className={cn("min-w-0 break-words text-fg", resultsView ? "text-title" : "text-section-title")}
                    >
                      {resultsHeading}
                    </HeadingTag>
                    {canBrowse && catalogCount}
                  </div>
                  {resultsView ? isCatalogTab && tools : (
                    <div className="flex shrink-0 items-center gap-2 desk:gap-5">
                      {isCatalogTab && tools}
                      {selection ? (
                        <button type="button" className={cn("mq-link cursor-pointer text-sm font-bold", FOCUS)}
                          onClick={() => setCategories((prev) => ({ ...prev, [kind]: undefined }))}>
                          {sx.resetCategory}
                        </button>
                      ) : (
                        <SeeAllAction href={kind === "books" ? MEDIA_CHIP_HREF.books : genreViewHref(kind, {})} tone="text" />
                      )}
                    </div>
                  )}
                </div>

                {isCatalogTab && <ActiveFilterPills pills={pills} onClearAll={clearAll} className="mt-[18px]" />}
                <div className="mt-6">
                  <CatalogResults
                    kind={kind}
                    items={isMoviesTab ? movieItems : seriesItems}
                    books={books}
                    query={resultsInfinite}
                    isLoading={!canBrowse || resultsInfinite.isLoading || (countIsStale && !effectiveTerm)}
                    isStale={countIsStale}
                    emptyTitle={kind === "books" ? t.media.noBooksTitle : isMoviesTab ? t.browse.noMoviesTitle : t.browse.noSeriesTitle}
                    emptyBody={kind === "books" ? m.noBooksBody : isMoviesTab ? t.browse.noMoviesBody : t.browse.noSeriesBody}
                    emptyActions={emptyActions(Boolean(effectiveTerm))}
                    loadingMoreLabel={kind === "books" ? sx.loadingMoreBooks : isMoviesTab ? sx.loadingMoreMovies : sx.loadingMoreSeries}
                    searchingLabel={sx.searching}
                    errorBody={t.browse.loadFailed}
                  />
                </div>
              </section>
            )}
          </div>
        )}

        {/* ── Music ── */}
        {tab === "music" && (
          <div className="px-gutter pt-8">
            <EmptyState
              icon={MusicNoteIcon}
              headingLevel="h2"
              title={sx.musicTitle}
              description={sx.musicBody}
              action={
                <Button variant="tonal" size="cta" onClick={() => setTab("movies")}>
                  {sx.searchMovies}
                </Button>
              }
            />
          </div>
        )}
      </div>

      {categoryOpen && canBrowse && (
        <CategoriesOverlay
          open
          initialKind={kind}
          current={pick}
          onClose={() => setCategoryOpen(false)}
          onPick={(section, next, label, event) => {
            event.preventDefault();
            setCategories((prev) => ({ ...prev, [section]: next === "all" ? undefined : { pick: next, label } }));
            setCategoryOpen(false);
          }}
        />
      )}

      {isCatalogTab && filtersMounted && (
        <FilterSheet
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          values={sheetValues}
          onChange={handleSheetChange}
          onClear={clearAll}
          sortOptions={sortOptions}
          isSeries={!isMoviesTab}
          facets={sheetFacets}
          activeCount={activeCount}
          resultTotal={totalForTab}
          isCounting={isSearching}
          type={isMoviesTab ? "movies" : "series"}
          onTypeChange={(next) => setTab(next)}
        />
      )}
    </div>
  );
}

/** The music note the Music tab's "coming soon" disc shows (board icon). */
function MusicNoteIcon({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

interface InfiniteLike {
  isFetching: boolean;
  isFetchNextPageError: boolean;
  isError: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: (options?: { cancelRefetch?: boolean }) => unknown;
  refetch: () => unknown;
}

/**
 * One catalogue grid with all of its states: skeleton grid while the first
 * page loads, the error state (when nothing is on screen), the empty state
 * with Clear filters / Clear search, and endless scrolling with a row of
 * skeleton posters in the same columns — never a "Load more" button.
 */
function CatalogResults({
  kind,
  items,
  books,
  query,
  isLoading,
  isStale,
  emptyTitle,
  emptyBody,
  emptyActions,
  loadingMoreLabel,
  searchingLabel,
  errorBody,
}: {
  kind: CategoryKind;
  items: BrowseItem[];
  books: Book[];
  query: InfiniteLike;
  isLoading: boolean;
  isStale: boolean;
  emptyTitle: string;
  emptyBody: string;
  emptyActions: ReactNode;
  loadingMoreLabel: string;
  searchingLabel: string;
  errorBody: string;
}) {
  // fetchNextPage is stable across renders; the query object itself is not.
  const fetchNextPage = query.fetchNextPage;
  const loadMore = useCallback(() => void fetchNextPage({ cancelRefetch: false }), [fetchNextPage]);
  const empty = kind === "books" ? !books.length : !items.length;
  const footer = query.isFetchingNextPage ? <GridLoadingMore kind="poster" count={7} label={loadingMoreLabel} /> : null;

  if (!isLoading && query.isError && empty) {
    return <ErrorState description={errorBody} onRetry={() => void query.refetch()} />;
  }
  if (!isLoading && !isStale && empty) {
    return (
      <EmptyState
        icon={SearchIcon}
        headingLevel="h2"
        title={emptyTitle}
        description={emptyBody}
        action={emptyActions}
        className="pt-10"
      />
    );
  }
  return (
    <>
      {kind === "books" && !isLoading ? (
        <CardGrid kind="posters" aria-busy={isStale} className={cn("transition-opacity duration-200", isStale && "opacity-40")}>
          {books.map((book, index) => (
            <BookCard
              key={book.id}
              poster
              title={book.title}
              author={book.author}
              href={`/books/${book.id}`}
              coverUrl={book.coverUrl}
              meta={book.categories[0]?.name ? `${book.author} · ${book.categories[0].name}` : book.author}
              priority={index < 7}
            />
          ))}
          {footer}
        </CardGrid>
      ) : (
        <PosterGrid key={kind} items={items} isLoading={isLoading} isStale={!isLoading && isStale} footer={footer} />
      )}
      {isLoading && <p role="status" className="sr-only">{searchingLabel}</p>}
      {query.isFetchNextPageError && <ErrorState description={errorBody} onRetry={loadMore} />}
      <InfiniteSentinel
        hasNextPage={query.hasNextPage && !isLoading && !isStale && !query.isFetchNextPageError}
        isFetchingNextPage={query.isFetching}
        onLoadMore={loadMore}
      />
    </>
  );
}

/** Match the shared search field and tabs while the search route loads. */
export function BrowseSurfaceSkeleton() {
  return (
    <div aria-busy="true" className="px-gutter">
      <div className="flex max-w-[800px] gap-2">
        <span className="mq-skeleton size-11 shrink-0 rounded-full" />
        <span className="mq-skeleton h-11 flex-1 rounded-full" />
      </div>
      <div className="mt-4 flex gap-2">
        {[88, 80, 76, 92].map((w, i) => (
          <span key={i} className="mq-skeleton block h-9 rounded-full" style={{ width: w }} />
        ))}
      </div>
    </div>
  );
}
