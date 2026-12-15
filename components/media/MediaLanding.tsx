"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BookOpen, Clapperboard, Music2, Tv } from "lucide-react";
import { HomeContinueWatching } from "@/components/home/HomeRows";
import { SearchIcon } from "@/components/system/icons";
import { SectionCard } from "@/components/system/SectionCard";
import { useBooksInfinite } from "@/hooks/use-books";
import { useMoviesInfinite } from "@/hooks/use-movies";
import { useSeriesInfinite } from "@/hooks/use-series";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { shellText } from "@/lib/i18n/sections/shell";
import { CatalogHubRoute } from "./CatalogHub";
import { isNewMovie, isRecent } from "./media-data";

function MediaChooser() {
  const { t, language } = useLanguage();
  const { isAuthenticated } = useAuth();
  const media = useSection(mediaText);
  const shell = useSection(shellText);
  const movies = useMoviesInfinite({ limit: 12 });
  const series = useSeriesInfinite({ limit: 12 });
  const books = useBooksInfinite({ limit: 12 }, { enabled: isAuthenticated });
  function line(query: { data?: { pages: Array<{ total: number; items: { createdAt: string }[] }> }; isError: boolean }, isNew = isRecent) {
    const page = query.data?.pages[0];
    if (!page) return query.isError ? "—" : null;
    const fresh = page.items.filter((item) => isNew(item.createdAt)).length;
    const count = media.catalogCount(page.total.toLocaleString(language === "mm" ? "my" : "en"));
    return fresh ? `${count} · ${media.newCount(fresh)}` : count;
  }

  return (
    <div className="app-content-width app-hub mq-rise">
      <h1 className="sr-only">{t.nav.media}</h1>
      <Link href="/search" className="app-search-pill flex w-full max-w-[620px] items-center gap-3 px-4 text-sm text-fg-muted">
        <SearchIcon size={22} className="text-fg" />
        {t.nav.search}
      </Link>
      <h2 className="mt-6 mb-2.5 text-sm font-bold text-fg-body">{media.chooseMedia}</h2>
      <div className="app-hub-grid">
        <SectionCard tone="movies" title={t.nav.movies} line={line(movies, isNewMovie)} href="/media/movies" icon={<Clapperboard size={22} />} />
        <SectionCard tone="series" title={t.nav.series} line={line(series)} href="/media/movies?tab=series" icon={<Tv size={22} />} />
        <SectionCard tone="books" title={t.search.books} line={isAuthenticated ? line(books) : media.membersOnly} href="/media/books" icon={<BookOpen size={22} />} />
        <SectionCard title={t.search.music} line={media.comingSoonTag} soon={shell.soon} icon={<Music2 size={22} />} />
      </div>
      <div className="-mx-gutter mt-8"><HomeContinueWatching /></div>
    </div>
  );
}

export function MediaLanding() {
  const params = useSearchParams();
  // Existing links carrying a scope, search, or filter still open their catalogue.
  return params.size ? <CatalogHubRoute /> : <MediaChooser />;
}
