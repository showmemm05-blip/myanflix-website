"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";

import { ErrorState } from "@/components/empty/ErrorState";
import { CloseIcon } from "@/components/system";
import { buttonVariants } from "@/components/ui/button";
import { useBooksInfinite } from "@/hooks/use-books";
import { useMovieFacets, useMoviesInfinite } from "@/hooks/use-movies";
import { useSeriesFacets, useSeriesInfinite } from "@/hooks/use-series";
import { loginHref } from "@/lib/auth/return-to";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { mediaTypeLabel, mediaTypeText } from "@/lib/i18n/sections/mediaType";
import type { FacetValue } from "@/types/movie";
import { CategoryTile, CategoryTileGrid, type CategoryTileItem } from "./CategoryTile";
import {
  booksCategoryHref,
  categoryKindFromParam,
  genreViewHref,
  useBookCategories,
  useCatalogCategories,
  type CatalogCategory,
  type CategoryKind,
  type MediaKind,
} from "./media-data";

export type CategoryPick = "all" | `genre:${string}` | `category:${string}` | `type:${string}` | `language:${string}`;

function nameKey(name: string) {
  return name.normalize("NFC").toLowerCase().replace(/\s+/g, "");
}

function mergeFacets(facets: readonly FacetValue[] = []) {
  const groups = new Map<string, FacetValue[]>();
  for (const facet of facets) {
    if (facet.count <= 0 || !facet.value.trim()) continue;
    const key = nameKey(facet.value);
    const group = groups.get(key);
    if (group) group.push(facet);
    else groups.set(key, [facet]);
  }
  return Array.from(groups.values(), (group) => {
    const main = group.reduce((best, facet) => facet.count > best.count ? facet : best);
    const spelling = main.value.toLowerCase();
    // The catalogue matches case-insensitively, but a different spacing can be a different pick.
    return {
      value: main.value,
      count: group.reduce((sum, facet) => sum + (facet.value.toLowerCase() === spelling ? facet.count : 0), 0),
      aliases: group.filter((facet) => facet !== main).map((facet) => facet.value),
    };
  });
}

const byCountThenName = (a: CategoryTileItem, b: CategoryTileItem) =>
  (b.count ?? 0) - (a.count ?? 0) || a.label.localeCompare(b.label);

function genreTiles(kind: MediaKind, genres: FacetValue[] | undefined, categories: CatalogCategory[] | undefined) {
  const items = new Map<string, CategoryTileItem>();
  for (const { value, count, aliases } of mergeFacets(genres)) {
    const pick = { genre: value };
    items.set(nameKey(value), {
      key: `genre:${value}`, label: value, count, aliases: aliases.map((alias) => `genre:${alias}`),
      href: genreViewHref(kind, pick), art: pick,
    });
  }
  const usedCategories = new Set<string>();
  const ordered = [...(categories ?? [])].sort((a, b) =>
    (kind === "movies" ? (b.movieCount ?? 0) - (a.movieCount ?? 0) : 0) || a.name.localeCompare(b.name),
  );
  for (const category of ordered) {
    if (kind === "movies" && !category.movieCount) continue;
    const name = nameKey(category.name);
    const prior = items.get(name);
    const key = `category:${category.id}`;
    if (prior && usedCategories.has(name)) {
      prior.aliases?.push(key);
      continue;
    }
    usedCategories.add(name);
    const pick = { categoryId: category.id, name: category.name };
    items.set(name, {
      key, label: category.name,
      count: kind === "movies" ? category.movieCount : undefined,
      aliases: prior ? [prior.key, ...(prior.aliases ?? [])] : [],
      href: genreViewHref(kind, pick), art: { categoryId: category.id },
      emptyFallback: kind === "series" ? prior : undefined,
    });
  }
  return [...items.values()].sort(byCountThenName);
}

function facetTiles(kind: MediaKind, facets: FacetValue[] | undefined, type: "type" | "language", labelFor: (value: string) => string | null) {
  return mergeFacets(facets).flatMap(({ value, count, aliases }) => {
    const label = labelFor(value);
    if (!label) return [];
    const pick = type === "type" ? { movieType: value } : { language: value };
    return [{ key: `${type}:${value}`, label, count, href: genreViewHref(kind, pick), aliases: aliases.map((alias) => `${type}:${alias}`) }];
  }).sort(byCountThenName);
}

export function CategoriesOverlay({
  open, onClose, onNavigate, onPick, initialKind = "movies", current = "all", currentKind = initialKind,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate?: () => void;
  /** Search can handle a pick in place. The Media hubs follow the tile link. */
  onPick?: (kind: CategoryKind, pick: CategoryPick, label: string, event: { preventDefault(): void }) => void;
  initialKind?: CategoryKind;
  current?: CategoryPick | null;
  currentKind?: CategoryKind;
}) {
  const m = useSection(mediaText);
  const title = initialKind === "books" ? m.bookCategories : initialKind === "series" ? m.seriesCategories : m.movieCategories;
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Popup
          className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-ground/94 outline-none backdrop-blur-xl transition-[opacity,transform] duration-300 ease-out data-starting-style:translate-y-5 data-starting-style:opacity-0 data-ending-style:translate-y-5 data-ending-style:opacity-0 motion-reduce:transition-none"
        >
          <header className="mx-auto flex w-full max-w-[980px] shrink-0 items-center justify-between gap-4 px-5 pt-[max(16px,env(safe-area-inset-top))] pb-2">
            <DialogPrimitive.Title className="text-2xl leading-tight font-black text-fg desk:text-title">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label={m.closeCategories} className="app-search-pill grid size-11 shrink-0 cursor-pointer place-items-center rounded-full">
              <CloseIcon size={22} />
            </DialogPrimitive.Close>
          </header>
          <OverlayBody
            key={initialKind}
            kind={initialKind}
            current={currentKind === initialKind ? current : null}
            onPick={(pick, label, event) => {
              onPick?.(initialKind, pick as CategoryPick, label, event);
              onNavigate?.();
            }}
          />
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function OverlayBody({ kind, current, onPick }: {
  kind: CategoryKind;
  current: CategoryPick | null;
  onPick: (key: string, label: string, event: { preventDefault(): void }) => void;
}) {
  const { t } = useLanguage();
  const m = useSection(mediaText);
  const mt = useSection(mediaTypeText);
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const pathname = usePathname();
  const params = useSearchParams();
  const movie = useMovieFacets({ enabled: kind === "movies" });
  const series = useSeriesFacets({ enabled: kind === "series" });
  const facets = kind === "series" ? series : movie;
  const categories = useCatalogCategories(isAuthenticated && kind !== "books");
  const books = useBookCategories(isAuthenticated && kind === "books");
  // Reuse the hub's loaded totals. The All tile doesn't need a separate request.
  const moviesPage = useMoviesInfinite({ limit: 30 }, { enabled: false });
  const seriesPage = useSeriesInfinite({ limit: 30 }, { enabled: false });
  const booksPage = useBooksInfinite({ limit: 30 }, { enabled: false });
  const allPage = kind === "movies" ? moviesPage : kind === "series" ? seriesPage : booksPage;

  const scroller = useRef<HTMLDivElement>(null);
  const positioned = useRef(false);
  const loading = isAuthLoading || (kind === "books" ? isAuthenticated && books.isLoading : facets.isLoading || categories.isLoading);
  useEffect(() => {
    if (loading || positioned.current || current === "all") return;
    positioned.current = true;
    scroller.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, [loading, current]);

  const allLabel = kind === "books" ? m.allBooks : kind === "series" ? m.allSeries : m.allMovies;
  const allTile = { key: "all", label: allLabel, href: kind === "books" ? "/media/books" : genreViewHref(kind, {}), count: allPage.data?.pages[0]?.total };
  const groups = kind === "books"
    ? [{
        title: m.categories, short: false,
        items: [...(books.data ?? [])].filter((category) => (category.bookCount ?? 0) > 0)
          .sort((a, b) => (b.bookCount ?? 0) - (a.bookCount ?? 0) || a.name.localeCompare(b.name))
          .map((category) => ({
            key: `category:${category.id}`, label: category.name, href: booksCategoryHref(category.id),
            art: { categoryId: category.id },
          })),
      }]
    : [
        { title: m.genres, short: false, items: genreTiles(kind, facets.data?.genres, categories.data) },
        ...(kind === "movies" ? [{
          title: mt.filterLabel, short: true,
          items: facetTiles(kind, movie.data?.countries, "type", (value) => mediaTypeLabel(mt, value, "movie")),
        }] : []),
        { title: m.language, short: true, items: facetTiles(kind, facets.data?.languages, "language", (value) => value.trim()) },
      ];
  const empty = groups.every((group) => !group.items.length);
  const failed = kind === "books" ? books.isError : facets.isError || categories.isError;
  const retry = () => {
    if (kind === "books") void books.refetch();
    else {
      void facets.refetch();
      if (isAuthenticated) void categories.refetch();
    }
  };

  const returnTo = new URLSearchParams(params.toString());
  returnTo.set("categories", "books");

  return (
    <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto w-full max-w-[980px] px-5 pt-3 pb-[max(24px,env(safe-area-inset-bottom))]">
        {kind === "books" && !isAuthLoading && !isAuthenticated ? (
          <div className="grid justify-items-center gap-4 py-16 text-center">
            <p className="text-fg-muted">{m.signInForBookCategories}</p>
            <Link href={loginHref(`${pathname}?${returnTo}`)} className={buttonVariants({ variant: "play", size: "cta" })}>{t.browse.signIn}</Link>
          </div>
        ) : (
          <>
            <ul className="m-0 list-none p-0">
              <CategoryTile item={allTile} kind={kind} layout="all" selectedKey={current} onPick={onPick} />
            </ul>
            {loading ? (
              <div className="mt-5" role="status" aria-label={m.loadingCategories}>
                <CategoryTileGrid wide>
                  {Array.from({ length: 6 }, (_, index) => <li key={index} className="mq-skeleton h-21 rounded-2xl" />)}
                </CategoryTileGrid>
              </div>
            ) : empty && failed ? (
              <ErrorState title={m.loadCategoriesFailed} onRetry={retry} />
            ) : empty ? (
              <p className="py-10 text-center text-sm text-fg-muted">{m.noCategoriesYet}</p>
            ) : (
              groups.map(({ title, items, short }) => items.length > 0 && (
                <section key={title} className="mt-6">
                  <h3 className="mb-2.5 text-[17px] font-extrabold">{title}</h3>
                  <CategoryTileGrid wide>
                    {items.map((item) => (
                      <CategoryTile key={item.key} item={item} kind={kind} layout={short ? "short" : "tall"}
                        selectedKey={current} onPick={onPick} hideEmpty />
                    ))}
                  </CategoryTileGrid>
                </section>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Deep links open the same scoped sheet as the Categories action. */
export function CategoriesOverlayFromUrl({ pageKind = "movies", current = "all", onPick }: {
  pageKind?: CategoryKind;
  current?: CategoryPick | null;
  onPick?: (kind: CategoryKind, pick: CategoryPick) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const param = params.get("categories");

  return (
    <CategoriesOverlay
      open={param !== null}
      onClose={() => {
        const next = new URLSearchParams(params.toString());
        next.delete("categories");
        router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
      }}
      onPick={onPick}
      initialKind={categoryKindFromParam(param, pageKind)}
      current={current}
      currentKind={pageKind}
    />
  );
}
