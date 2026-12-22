"use client";

import Link from "next/link";

import { useCallback, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { GridComfortableIcon, GridCompactIcon } from "@/components/system/icons";
import { SEARCH_MIN_LENGTH } from "@/hooks/use-search-term";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { searchText } from "@/lib/i18n/sections/search";
import { shellText } from "@/lib/i18n/sections/shell";
import { cn } from "@/lib/utils";
import { MediaSearchField } from "./MediaSearchField";
import type { GridDensity } from "./PosterGrid";
import { SearchSuggestions, suggestKey, type SearchSuggestionsHandle } from "./SearchSuggestions";

export type BrowseTab = "movies" | "series" | "books" | "music";
export const BROWSE_TABS: BrowseTab[] = ["movies", "series", "books"];

/** The round, focus-ringed look every small control on this page shares. */
const FOCUS = "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link";

/** Scoped media search shares the suggestion panel and keyboard controls. */
export function BrowseBar({
  tab,
  onTabChange,
  tabs: allowedTabs = BROWSE_TABS,
  search,
  onSearchChange,
  onBack,
  allHref,
  tabCounts,
  tabsLabel,
  controlsId,
  isSearching = false,
  isTooShort = false,
  onCommitSearch,
  onSeeAllResults,
  settledTerm,
}: {
  tab: BrowseTab;
  onTabChange: (tab: BrowseTab) => void;
  /** Which scopes this surface offers — the /media catalog carries movies|series only. */
  tabs?: BrowseTab[];
  search: string;
  onSearchChange: (value: string) => void;
  /** Shows the round Back button before the field (results view). */
  onBack?: () => void;
  /** Links from a scoped search back to cross-catalogue results. */
  allHref?: string;
  /** Result counts shown inside the tab chips (only the ones that are known). */
  tabCounts?: Partial<Record<BrowseTab, number>>;
  /** Accessible name of the tab row. */
  tabsLabel: string;
  /** The id of the region the tabs control. */
  controlsId?: string;
  /**
   * The term the results grid already shows (the settled search). Focusing
   * the field on exactly that term does not open the suggestion panel unless
   * its suggestions are already loaded: the grid is showing those results,
   * so asking the server again would only repeat them.
   */
  settledTerm?: string;
  /**
   * A search is on its way — INCLUDING the debounce window, which is most of
   * the wait and the part the user would otherwise experience as the page
   * quietly ignoring them.
   */
  isSearching?: boolean;
  /** The term is 1 character: nothing was sent, and the helper line says why. */
  isTooShort?: boolean;
  /** The user committed a term (Enter, a suggestion, See all) — file it as a recent search. */
  onCommitSearch?: (term: string) => void;
  /** The suggestion panel's "See all results" was pressed. */
  onSeeAllResults?: () => void;
}) {
  const { t } = useLanguage();
  const { isAuthenticated } = useAuth();
  const sx = useSection(searchText);
  const s = useSection(shellText);
  const hintId = useId();

  // Books included: the books grid honours the search term. Music has nothing
  // to search yet, but the field stays (the board keeps it; typing there is
  // harmless — the term carries over to the other tabs).
  const placeholder =
    tab === "series" ? t.browse.searchSeries : tab === "books" ? sx.searchBooks : `${sx.searchMovies}…`;

  // The suggestion panel under the field. The bar says WHEN it
  // may show — on focus and on typing — and forwards the input's keys to it;
  // the panel itself owns the results and the highlighted row.
  const queryClient = useQueryClient();
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeOptionId, setActiveOptionId] = useState<string | null>(null);
  const closeSuggest = useCallback(() => setSuggestOpen(false), []);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const suggestRef = useRef<SearchSuggestionsHandle>(null);
  const listboxId = useId();
  const suggestable = tab === "movies" || tab === "series" || (tab === "books" && isAuthenticated);
  const suggestExpanded = suggestable && suggestOpen && search.trim().length >= SEARCH_MIN_LENGTH;

  const commit = () => onCommitSearch?.(search);

  const tabLabels: Record<BrowseTab, string> = {
    movies: t.search.movies,
    series: t.search.series,
    books: t.search.books,
    music: t.search.music,
  };

  return (
    <section aria-label={s.search} className="relative z-10 px-gutter">
      <div role="search">
        <MediaSearchField
          anchorRef={searchWrapRef}
          value={search}
          onBack={onBack}
          onClear={() => onSearchChange("")}
          onChange={(e) => {
            onSearchChange(e.target.value);
            setSuggestOpen(true);
          }}
          onFocus={() => {
            const current = search.trim();
            const alreadyShown =
              Boolean(settledTerm) &&
              current === settledTerm &&
              queryClient.getQueryData(suggestKey(tab, current)) === undefined;
            if (!alreadyShown) setSuggestOpen(true);
          }}
          onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
            if (e.key === "Enter") commit();
            // Arrows/Enter/Escape go to the panel first; Escape only
            // clears the field once the panel is already gone.
            if (suggestRef.current?.handleKeyDown(e)) return;
            if (e.key === "Escape" && search.length > 0) {
              e.preventDefault();
              onSearchChange("");
            }
          }}
          onBlur={(e) => {
            // Leaving the field for anything but the panel itself counts as
            // having searched for what's in it.
            if (!searchWrapRef.current?.contains(e.relatedTarget as Node | null)) commit();
          }}
          placeholder={placeholder}
          aria-busy={isSearching}
          aria-describedby={isTooShort ? hintId : undefined}
          role={suggestable ? "combobox" : undefined}
          aria-autocomplete={suggestable ? "list" : undefined}
          aria-expanded={suggestable ? suggestExpanded : undefined}
          aria-controls={suggestable ? listboxId : undefined}
          aria-activedescendant={suggestable ? (activeOptionId ?? undefined) : undefined}
        >
          {suggestable && (
            <SearchSuggestions
              key={tab}
              ref={suggestRef}
              term={search}
              tab={tab}
              open={suggestOpen}
              onClose={closeSuggest}
              anchorRef={searchWrapRef}
              listboxId={listboxId}
              onActiveChange={setActiveOptionId}
              onPick={commit}
              onSeeAll={() => {
                commit();
                onSeeAllResults?.();
              }}
            />
          )}
        </MediaSearchField>
      </div>

      {isTooShort && (
        <p
          id={hintId}
          role="status"
          className="mt-2.5 text-[13px] leading-[18px] text-gold"
        >
          {t.browse.searchMinLength(SEARCH_MIN_LENGTH)}
        </p>
      )}

      {allowedTabs.length > 1 && (
        <div className="mq-rail mt-4 flex items-center gap-2 overflow-x-auto pb-1">
          {allHref && <Link href={allHref} className="app-scope-chip app-search-pill flex h-9 shrink-0 items-center px-4 text-sm font-bold">
            {t.search.all}
          </Link>}
          <ScopeTabs
            tabs={allowedTabs}
            tab={tab}
            labels={tabLabels}
            counts={tabCounts}
            onChange={onTabChange}
            label={tabsLabel}
            controlsId={controlsId}
          />
        </div>
      )}
    </section>
  );
}

/**
 * The scope chips as a real tab row: one tab stop, arrows/Home/End move and
 * select, each tab names its count ("Movies, 31 results") or "coming soon".
 */
function ScopeTabs({
  tabs,
  tab,
  labels,
  counts,
  onChange,
  label,
  controlsId,
}: {
  tabs: BrowseTab[];
  tab: BrowseTab;
  labels: Record<BrowseTab, string>;
  counts?: Partial<Record<BrowseTab, number>>;
  onChange: (tab: BrowseTab) => void;
  label: string;
  controlsId?: string;
}) {
  const sx = useSection(searchText);
  const s = useSection(shellText);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = tabs.length - 1;
    let next = -1;
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    if (next < 0) return;
    event.preventDefault();
    onChange(tabs[next]);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex shrink-0 items-center gap-2"
    >
      {tabs.map((value, index) => {
        const on = value === tab;
        const soon = value === "music";
        const count = counts?.[value];
        const hasCount = count !== undefined && !soon;
        return (
          <button
            key={value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={controlsId}
            tabIndex={on ? 0 : -1}
            aria-label={
              hasCount ? sx.tabWithCount(labels[value], count) : soon ? sx.tabComingSoon(labels[value]) : undefined
            }
            onClick={() => onChange(value)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={cn(
              "app-scope-chip inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full pl-4 text-sm whitespace-nowrap transition-colors duration-150",
              hasCount || soon ? "pr-2" : "pr-4",
              on ? "bg-play font-extrabold text-ink" : "app-search-pill font-bold",
              FOCUS,
            )}
          >
            {labels[value]}
            {hasCount && (
              <span
                aria-hidden
                className={cn(
                  "h-6 min-w-6 rounded-full px-2 text-center text-xs leading-6 font-extrabold nums",
                  on ? "bg-ink/10" : "bg-white/10",
                )}
              >
                {count}
              </span>
            )}
            {soon && (
              <span
                aria-hidden
                className={cn(
                  "h-[18px] rounded-[9px] px-1.5 text-[10px] leading-[18px] font-extrabold tracking-[0.06em]",
                  on ? "bg-ink/12" : "bg-white/12",
                )}
              >
                {s.soon}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Grid density: a two-button segmented pill (comfortable / compact) beside
 * the sort control. Desktop only — phones always get three posters a row.
 */
export function DensityToggle({
  density,
  onChange,
}: {
  density: GridDensity;
  onChange: (density: GridDensity) => void;
}) {
  const sx = useSection(searchText);
  const options: { value: GridDensity; label: string; icon: ReactNode }[] = [
    { value: "comfortable", label: sx.comfortableGrid, icon: <GridComfortableIcon size={18} /> },
    { value: "compact", label: sx.compactGrid, icon: <GridCompactIcon size={18} /> },
  ];
  return (
    <div role="group" aria-label={sx.gridDensity} className="flex gap-0.5 rounded-full bg-raised p-[3px] max-desk:hidden">
      {options.map((option) => {
        const on = density === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-label={option.label}
            title={option.label}
            aria-pressed={on}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex h-8 w-9 cursor-pointer items-center justify-center rounded-full border-0 transition-colors duration-150",
              on ? "bg-play text-ink" : "bg-transparent text-fg-muted hover:text-fg",
              FOCUS,
            )}
          >
            {option.icon}
          </button>
        );
      })}
    </div>
  );
}
