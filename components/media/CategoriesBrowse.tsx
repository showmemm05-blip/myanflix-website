"use client";

import Link from "next/link";
import { ArrowRight, ChevronLeft, Search } from "lucide-react";

import { ErrorState } from "@/components/empty/ErrorState";
import { Artwork, Row, RowSkeleton } from "@/components/system";
import { buttonVariants } from "@/components/ui/button";
import { loginHref } from "@/lib/auth/return-to";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { searchText } from "@/lib/i18n/sections/search";
import { shellText } from "@/lib/i18n/sections/shell";
import { CategoryTile, CategoryTileGrid, useNearCategory } from "./CategoryTile";
import { MovieCard } from "./MovieCard";
import { genreViewHref, useCatalogCategories, useMovieRow, type CatalogCategory } from "./media-data";

const FEATURED_COUNT = 4;

function pickHref(category: CatalogCategory) {
  return genreViewHref("movies", { categoryId: category.id, name: category.name, fromBrowse: true });
}

export function CategoriesBrowse() {
  const { t } = useLanguage();
  const m = useSection(mediaText);
  const sx = useSection(searchText);
  const { isAuthenticated, isLoading } = useAuth();
  const query = useCatalogCategories(isAuthenticated);
  const ordered = [...(query.data ?? [])].sort((a, b) =>
    (b.movieCount ?? 0) - (a.movieCount ?? 0) || a.name.localeCompare(b.name),
  );
  const featured = ordered.filter((category) => (category.movieCount ?? 0) > 0).slice(0, FEATURED_COUNT);
  const featuredIds = new Set(featured.map((category) => category.id));
  const more = ordered.filter((category) => !featuredIds.has(category.id));

  return (
    <div className="app-content-width mq-rise py-5 desk:py-8">
      <div className="flex items-center justify-between gap-3">
        <Link href="/search" aria-label={t.common.back} className="app-search-pill grid size-11 shrink-0 place-items-center rounded-full">
          <ChevronLeft size={21} aria-hidden />
        </Link>
        <Link href="/search" aria-label={t.nav.search} className="app-search-pill grid size-11 shrink-0 place-items-center rounded-full">
          <Search size={20} aria-hidden />
        </Link>
      </div>
      <h1 className="mt-4 text-title">{m.categories}</h1>
      {isLoading || query.isLoading ? (
        <div className="-mx-gutter mt-5"><RowSkeleton /></div>
      ) : !isAuthenticated ? (
        <Link href={loginHref("/media/categories")} className={buttonVariants({ variant: "play", size: "cta", className: "mt-5" })}>
          {t.browse.signIn}
        </Link>
      ) : query.isError && !query.data ? (
        <ErrorState title={m.loadCategoriesFailed} onRetry={() => void query.refetch()} />
      ) : ordered.length === 0 ? (
        <p className="mt-5 text-sm text-fg-muted">{m.noCategoriesYet}</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-fg-muted nums">{sx.categoryCount(ordered.length)}</p>
          <nav aria-label={m.categories} className="mq-rail -mx-gutter mt-4 flex gap-2 overflow-x-auto px-gutter pb-2">
            {ordered.map((category) => (
              <Link key={category.id} href={pickHref(category)} prefetch={false}
                className="app-search-pill inline-flex min-h-9 shrink-0 items-center px-4 text-sm font-bold">
                {category.name}
              </Link>
            ))}
          </nav>
          <div className="mt-4 space-y-7">
            {featured.map((category) => <FeaturedCategory key={category.id} category={category} />)}
          </div>
          {more.length > 0 && (
            <section className="mt-7">
              <h2 className="mb-3 text-section-title">{sx.moreCategories}</h2>
              <CategoryTileGrid wide>
                {more.map((category) => (
                  <CategoryTile key={category.id} kind="movies" layout="browse" item={{
                    key: `category:${category.id}`, label: category.name, count: category.movieCount,
                    art: { categoryId: category.id }, href: pickHref(category),
                  }} />
                ))}
              </CategoryTileGrid>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function FeaturedCategory({ category }: { category: CatalogCategory }) {
  const m = useSection(mediaText);
  const s = useSection(shellText);
  const { ref, near } = useNearCategory();
  const href = pickHref(category);
  const shelf = useMovieRow("category-browse", { categoryId: category.id, limit: 10 }, near);
  const movies = shelf.data ?? [];
  const first = movies[0];

  return (
    <section ref={ref}>
      <Link href={href} prefetch={false} className="group/card relative isolate flex min-h-50 items-center justify-between gap-4 overflow-hidden rounded-2xl p-5 text-white hover:text-white desk:min-h-58">
        <Artwork src={first?.coverUrl ?? first?.posterUrl} seed={category.name} variant="landscape" sizes="95vw" />
        <span aria-hidden className="absolute inset-0 bg-linear-to-r from-black/90 via-black/55 to-black/10" />
        <div className="relative min-w-0">
          <p className="text-sm font-semibold text-white/80">{m.movieCount(category.movieCount ?? 0)}</p>
          <h2 className="text-section-title font-black">{category.name}</h2>
          {category.description && <p className="mt-1 line-clamp-2 max-w-[46ch] text-sm text-white/85">{category.description}</p>}
        </div>
        <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-white/20"><ArrowRight size={20} aria-hidden /></span>
      </Link>
      {shelf.isLoading ? <div className="-mx-gutter mt-2"><RowSkeleton /></div> : movies.length > 0 && (
        <div className="-mx-gutter mt-2">
          <Row title={<span className="sr-only">{category.name}</span>} headingLevel="h3" arrows={false}>
            {movies.map((movie) => <MovieCard key={movie.id} movie={movie} layout="rail" />)}
            <Link href={href} prefetch={false} className="flex min-h-24 w-28 shrink-0 flex-col items-center justify-center gap-2 rounded-2xl bg-raised text-center text-sm font-bold">
              <ArrowRight size={20} aria-hidden />{s.seeAll}
            </Link>
          </Row>
        </div>
      )}
    </section>
  );
}
