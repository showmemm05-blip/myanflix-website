"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BookOpen, Check, Clapperboard, Film, Flag, Heart, Languages, LayoutGrid, Skull, Sparkles, Tv, Zap } from "lucide-react";

import { Artwork } from "@/components/system";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { cn } from "@/lib/utils";
import { bookService } from "@/services/api/bookService";
import { movieService } from "@/services/api/movieService";
import { seriesService } from "@/services/api/seriesService";
import type { CategoryKind } from "./media-data";

export type CategoryArt = { categoryId: string } | { genre: string };

const TONES = [
  "#8e2a2a", "#6b2e4a", "#7a4e16", "#8a2f55", "#4a2c2c", "#3b1f2b", "#6a3fa0", "#2a6338",
  "#5b3a1e", "#2b5876", "#3a3f58", "#2f5d50", "#4d4f2a", "#1e4f7a", "#4b3b8f", "#2d2a4a",
];

function toneFor(label: string) {
  let hash = 2166136261;
  for (const char of label.trim().toLowerCase()) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return TONES[(hash >>> 0) % TONES.length];
}

const GENRE_ICONS = { action: Zap, animation: Sparkles, drama: Film, horror: Skull, romance: Heart };
const KIND_ICONS = { movies: Clapperboard, series: Tv, books: BookOpen };

export function useCategoryCountLabel(kind: CategoryKind) {
  const { t } = useLanguage();
  const m = useSection(mediaText);
  return kind === "movies" ? m.movieCount : kind === "series" ? m.seriesCount : t.media.bookCount;
}

/** Start the art request when the tile nears the viewport and keep it cached between openings. */
export function useNearCategory() {
  const [near, setNear] = useState(false);
  const observer = useRef<IntersectionObserver | null>(null);
  const ref = useCallback((node: HTMLElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!node || near) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const next = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      setNear(true);
      next.disconnect();
    }, { rootMargin: "320px" });
    observer.current = next;
    next.observe(node);
  }, [near]);
  return { ref, near };
}

function useCategoryArt(kind: CategoryKind, art: CategoryArt | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["media", "category-art", kind, art],
    queryFn: async ({ signal }) => {
      const categoryId = art && "categoryId" in art ? art.categoryId : undefined;
      const genres = art && "genre" in art ? [art.genre] : undefined;
      if (kind === "books") {
        const page = await bookService.getBooks({ categoryId, limit: 1 }, { signal });
        return { total: page.total, picture: page.items[0]?.coverUrl };
      }
      const query = { categoryId, genres, limit: 1 };
      const page = kind === "series"
        ? await seriesService.getSeries(query, { signal })
        : await movieService.getMovies(query, { signal });
      const title = page.items[0];
      return { total: page.total, picture: title?.coverUrl ?? title?.posterUrl };
    },
    enabled: Boolean(art) && enabled,
    staleTime: 60_000,
  });
}

export interface CategoryTileItem {
  key: string;
  label: string;
  href: string;
  count?: number;
  /** Said instead of the kind's own count line (a tile counting movies and series). */
  countText?: string;
  art?: CategoryArt;
  aliases?: string[];
  emptyFallback?: CategoryTileItem;
}

export function CategoryTile({ item, kind, selectedKey, onPick, layout = "tall", hideEmpty = false }: {
  item: CategoryTileItem;
  kind: CategoryKind;
  selectedKey?: string | null;
  onPick?: (key: string, label: string, event: { preventDefault(): void }) => void;
  layout?: "all" | "tall" | "short" | "browse";
  hideEmpty?: boolean;
}) {
  const { ref, near } = useNearCategory();
  const art = useCategoryArt(kind, item.art, near && item.count !== 0);
  const countLabel = useCategoryCountLabel(kind);
  const total = kind === "movies" ? item.count ?? art.data?.total : art.data?.total ?? item.count;
  const countText = item.countText ?? (total === undefined ? undefined : countLabel(total));

  if (hideEmpty && total === 0) {
    return item.emptyFallback ? <CategoryTile item={item.emptyFallback} kind={kind} selectedKey={selectedKey} onPick={onPick} /> : null;
  }

  const selected = item.key === selectedKey || (selectedKey != null && item.aliases?.includes(selectedKey));
  const type = item.key.split(":", 1)[0];
  const iconName = item.label.trim().toLowerCase() as keyof typeof GENRE_ICONS;
  const Icon = layout === "all" ? LayoutGrid : type === "type" ? Flag : type === "language" ? Languages : GENRE_ICONS[iconName] ?? KIND_ICONS[kind];
  const picture = art.data?.picture;
  return (
    <li ref={ref} className="min-w-0">
      <Link
        href={item.href}
        prefetch={false}
        onNavigate={(event) => onPick?.(item.key, item.label, event)}
        aria-current={selected ? "page" : undefined}
        className={cn(
          "relative isolate flex h-full items-center overflow-hidden rounded-2xl px-3.5 py-3 text-white transition-[filter,transform] hover:text-white hover:brightness-110 active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link",
          layout === "all" ? "min-h-19 gap-3 border border-white/16 bg-raised" : "border border-white/10",
          layout === "tall" && "min-h-21",
          layout === "short" && "min-h-18",
          layout === "browse" && "min-h-26 items-end",
        )}
        style={layout === "all" ? undefined : { backgroundColor: toneFor(item.label) }}
      >
        {picture && <>
          <Artwork src={picture} seed={item.label} variant="landscape" sizes="(max-width: 719px) 50vw, 320px" zoomOnHover={false} />
          <span aria-hidden className="absolute inset-0 bg-linear-to-r from-black/90 via-black/60 to-black/25" />
        </>}
        {layout === "all" ? (
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/9"><Icon size={20} aria-hidden /></span>
        ) : !picture && <Icon aria-hidden size={44} className="absolute -right-1 -bottom-1 text-white/14" />}
        <span className={cn("relative min-w-0 flex-1 wrap-anywhere", selected && layout !== "all" && "pr-5")}>
          <span className="block text-[17px] leading-snug font-extrabold">{item.label}</span>
          {countText !== undefined && <span className="mt-0.5 block text-xs font-semibold text-white/80 nums">{countText}</span>}
        </span>
        {selected && <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-2 ring-inset ring-white" />}
        {selected ? (
          <span className="absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full bg-white text-black"><Check size={15} aria-hidden /></span>
        ) : layout === "all" ? <ArrowUpRight size={18} aria-hidden /> : null}
      </Link>
    </li>
  );
}

export function CategoryTileGrid({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <ul className={cn("grid list-none grid-cols-2 gap-x-3 gap-y-3 p-0", wide && "desk:grid-cols-3")}>{children}</ul>;
}
