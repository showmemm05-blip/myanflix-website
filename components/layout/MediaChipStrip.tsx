"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { ChevronLeft, LayoutGrid } from "lucide-react";
import { isActiveHref } from "@/components/system/nav";
import { useLanguage } from "@/lib/context/language-context";

/**
 * THE MEDIA CHIP STRIP (SHELL.md §4) — 52px, inside the sticky top-bar
 * wrapper, on every /media page: Movies · Series · Books · Categories |
 * Music SOON. The selected chip is white (aria-current="page"); the others
 * are translucent so they read over the hero art.
 *
 * Where each chip goes is this one table. Categories opens the Categories
 * overlay through the URL, so the media pages decide what the overlay looks
 * like and Back closes it: on a page that has the overlay (the Movies and
 * Series hubs, the Books hub, a genre / category page) the chip adds
 * `?categories=<that page's type>` to the page itself, so the pop-up opens
 * over it on Movies, Series or Books; anywhere else it is the static
 * `/media?categories=1` (the Movies hub, Movies list).
 */
export type MediaChip = "movies" | "series" | "books" | "categories" | "music";

export const MEDIA_CHIP_HREF: Record<MediaChip, string> = {
  movies: "/media/movies",
  // `tab=series` is the spelling the catalog writes back to the address bar,
  // so the chip stays selected after the catalog's own URL sync.
  series: "/media/movies?tab=series",
  books: "/media/books",
  categories: "/media?categories=1",
  music: "/media/music",
};

/**
 * Where the Categories chip goes from this page: the same page with
 * `categories=<its type>` added (every other parameter kept), or the static
 * href from a page without the overlay.
 */
export function categoriesChipHref(pathname: string, params: URLSearchParams | null): string {
  let kind: "movies" | "series" | "books";
  if (isActiveHref(pathname, "/media/books")) {
    kind = "books";
  } else if (isActiveHref(pathname, "/media/genre")) {
    kind = params?.get("type") === "series" ? "series" : "movies";
  } else if (pathname === "/media" || isActiveHref(pathname, "/media/movies")) {
    const tab = params?.get("tab") ?? null;
    kind = tab === "series" || (tab === null && params?.get("type") === "series") ? "series" : "movies";
  } else {
    return MEDIA_CHIP_HREF.categories;
  }
  const next = new URLSearchParams(params?.toString() ?? "");
  next.set("categories", kind);
  return `${pathname}?${next.toString()}`;
}

/** Which chip a /media URL selects. */
export function activeMediaChip(pathname: string, params: URLSearchParams | null): MediaChip {
  if (isActiveHref(pathname, "/media/music")) return "music";
  // An open Categories pop-up selects its chip on every page, the Books hub
  // included (so the chip shows its up-arrow while the pop-up is open).
  if (
    params?.has("categories") ||
    isActiveHref(pathname, "/media/categories") ||
    isActiveHref(pathname, "/media/genre")
  ) {
    return "categories";
  }
  if (isActiveHref(pathname, "/media/books")) return "books";
  // The catalog rewrites the old `?type=series` to `?tab=series` on mount and
  // whenever its own Movies | Series tabs switch, so `tab` decides; `type`
  // only counts while no `tab` is in the URL yet (old deep links).
  const tab = params?.get("tab") ?? null;
  if (
    tab === "series" ||
    (tab === null && params?.get("type") === "series") ||
    isActiveHref(pathname, "/media/series")
  ) {
    return "series";
  }
  return "movies";
}

export function MediaChipStrip() {
  const pathname = usePathname();
  return (
    // useSearchParams needs a Suspense boundary to keep the routes static;
    // the fallback picks the chip from the path alone.
    <Suspense fallback={<Strip pathname={pathname} params={null} />}>
      <StripFromUrl />
    </Suspense>
  );
}

function StripFromUrl() {
  const pathname = usePathname();
  const params = useSearchParams();
  return <Strip pathname={pathname} params={new URLSearchParams(params?.toString() ?? "")} />;
}

function Strip({ pathname, params }: { pathname: string; params: URLSearchParams | null }) {
  const { t } = useLanguage();
  if (pathname === "/media" && !params?.size) return null;
  const active = activeMediaChip(pathname, params);
  const categoriesHref = categoriesChipHref(pathname, params);

  return (
    <div className="app-media-strip mx-auto flex h-[52px] w-full max-w-[var(--mq-shell-width)] items-center justify-between px-gutter pb-1.5">
      <Link href="/media" aria-label={t.common.back} className="app-search-pill grid size-11 shrink-0 place-items-center">
        <ChevronLeft size={22} aria-hidden />
      </Link>
      {active !== "music" && (
        <Link href={categoriesHref} scroll={false} aria-label={t.nav.categories} aria-current={active === "categories" ? "page" : undefined}
          className="app-search-pill flex h-11 shrink-0 items-center gap-2 px-3 text-sm font-bold">
          <LayoutGrid size={19} aria-hidden /><span className="max-desk:sr-only">{t.nav.categories}</span>
        </Link>
      )}
    </div>
  );
}
