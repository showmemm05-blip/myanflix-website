"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { ArrowUpRight, ChevronRight } from "lucide-react";

import { SubscribeDialog } from "@/components/dialogs/SubscribeDialog";
import {
  CrownIcon,
  HeroActions,
  HeroMeta,
  HeroPager,
  HeroShell,
  HeroSynopsis,
  HeroTags,
  HeroTitle,
  InfoIcon,
  PlayIcon,
  Rating,
  Tag,
} from "@/components/system";
import { AGE_RATING_LABELS } from "@/components/filters/filter-types";
import { Button, buttonVariants } from "@/components/ui/button";
import { loginHref } from "@/lib/auth/return-to";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { useSubscription } from "@/lib/context/subscription-context";
import { formatDuration } from "@/lib/format";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { shellText } from "@/lib/i18n/sections/shell";
import { localizedDescription } from "@/lib/localized-description";
import { cn } from "@/lib/utils";
import type { Movie } from "@/types/movie";
import { HeroAnnouncer } from "./HeroAnnouncer";
import { featuredTitleClass, heroMetaClass, heroSynopsisClass, phoneHeroTitleClass } from "./hero-styles";
import { HeroListButton, posterHeroArt } from "./PosterHero";
import { isNewMovie } from "./media-data";

/**
 * THE MOVIES HUB HERO (Media.dc.html) — up to five featured movies behind
 * the 5-part story pager. Tags (NEW, PREMIUM or FREE + a kicker), the title,
 * rating · year · length · genre · age, a two-line synopsis, then:
 *
 *  - white Play when this viewer can watch (a free title, or a subscriber);
 *  - otherwise the gold "Subscribe to watch" — the subscribe dialog for a
 *    signed-in member, the sign-in page (coming back here) for a guest;
 *  - the tonal My List toggle and the square More info link.
 *
 * You May Like uses the linked title and See all in place of the action row.
 * The pager advances every 8s, pauses on hover/focus, and moves on by itself
 * (never under reduced motion). Screen readers hear the new slide only while
 * the hero is paused or moved by hand (HeroAnnouncer), never every 8s.
 */
export function MovieHero({
  movies,
  headingLevel = "h1",
  size = "hub",
  label,
  kicker,
  recommendationsHref,
}: {
  movies: Movie[];
  headingLevel?: "h1" | "h2";
  size?: "hub" | "detail";
  /** Accessible name of the hero region. */
  label?: string;
  /** Replaces the NEW-based kicker (e.g. "Top pick in Drama"). */
  kicker?: string;
  recommendationsHref?: string;
}) {
  const { t, language } = useLanguage();
  const m = useSection(mediaText);
  const s = useSection(shellText);
  const { isAuthenticated } = useAuth();
  const { isSubscribed } = useSubscription();
  const pathname = usePathname();
  const params = useSearchParams();
  const [index, setIndex] = useState(0);
  const [subscribeOpen, setSubscribeOpen] = useState(false);

  const picks = movies.slice(0, 5);
  const count = picks.length;
  const safeIndex = count > 0 ? index % count : 0;
  const movie = picks[safeIndex];
  if (!movie) return null;

  const premium = movie.accessType === "SUBSCRIPTION";
  const canWatch = !premium || isSubscribed;
  const isNew = isNewMovie(movie.createdAt);
  const runtime = formatDuration(movie.duration);
  // The synopsis in the site's language (the other one when that is missing).
  const description = localizedDescription(movie, language);
  const hub = size === "hub";
  const query = params.toString();
  const here = query ? `${pathname}?${query}` : pathname;
  const heroLabel = label ?? (recommendationsHref ? m.youMayLike : m.featuredMovies);
  const pager = count > 1 ? (
    <HeroPager
      count={count}
      index={safeIndex}
      onSelect={setIndex}
      onAdvance={() => setIndex((i) => (i + 1) % count)}
      paused={subscribeOpen}
      label={heroLabel}
      className={recommendationsHref ? "app-hero-pill-pager relative" : undefined}
      itemLabel={(i) => s.slideOf(picks[i].title, i + 1, count)}
    />
  ) : null;

  return (
    <>
      <HeroAnnouncer
        slides={count}
        paused={subscribeOpen}
        announcement={s.slideOf(movie.title, safeIndex + 1, count)}
      >
        <HeroShell
          size={size}
          imageUrl={movie.coverUrl ?? movie.posterUrl}
          art={hub ? posterHeroArt(movie) : undefined}
          artLink={hub && (
            <Link
              href={`/movie/${movie.id}`}
              aria-hidden
              tabIndex={-1}
              className={cn("absolute inset-0", !recommendationsHref && "desk:hidden")}
            />
          )}
          seed={movie.title}
          artKey={movie.id}
          label={heroLabel}
          carousel={count > 1}
          className={cn(
            "app-media-hero",
            hub && "app-hub-hero app-framed-hero app-featured-movie",
            hub && !movie.coverUrl && "app-featured-poster",
            hub && recommendationsHref && "app-linked-hero",
            recommendationsHref && pager && "app-external-pager",
          )}
          copyClassName="app-media-hero-copy"
        >
          <div className={cn("app-poster-copy relative", hub && "desk:text-shadow-[0_2px_11px_#0006]")}>
            <HeroTags className={cn(hub && "desk:justify-center", recommendationsHref && "desk:min-h-11 desk:px-36")}>
              {isNew && <Tag kind="new">{s.newTag}</Tag>}
              {premium ? <Tag kind="premium">{s.premiumTag}</Tag> : <Tag kind="free">{s.freeTag}</Tag>}
              <span className={cn(
                "text-[13px] leading-[18px] font-semibold text-fg-body desk:text-sm desk:leading-5",
                recommendationsHref && "max-desk:hidden",
              )}>
                {recommendationsHref ? m.youMayLike : kicker ?? (isNew ? m.recentlyAdded : s.featured)}
              </span>
            </HeroTags>
            {recommendationsHref && (
              <div className="app-movie-hero-heading flex flex-wrap items-center justify-between gap-2 desk:absolute desk:top-0 desk:right-0">
                <span className="text-xs font-bold text-fg desk:hidden">{m.youMayLike}</span>
                <Link href={recommendationsHref} className="app-search-pill flex items-center gap-1 text-[13px] font-semibold text-fg desk:gap-1.5 desk:px-4 desk:text-base desk:font-bold">
                  {s.seeAll}
                  <ChevronRight size={15} className="desk:hidden" aria-hidden />
                  <ArrowUpRight size={16} className="max-desk:hidden" aria-hidden />
                </Link>
              </div>
            )}
            <HeroTitle
              as={headingLevel}
              className={cn(
                size === "detail" && "text-[clamp(36px,3.8vw,56px)]",
                hub && phoneHeroTitleClass(movie.title),
                hub && (recommendationsHref ? "max-desk:mt-0" : "max-desk:mt-2.5"),
                hub && featuredTitleClass(movie.title),
              )}
            >
              {recommendationsHref ? <Link href={`/movie/${movie.id}`}>{movie.title}</Link> : movie.title}
            </HeroTitle>
            <HeroMeta className={hub ? cn(heroMetaClass, "desk:justify-center") : undefined}>
              {movie.rating > 0 && <Rating value={movie.rating} size="lg" />}
              <span>{movie.releaseYear}</span>
              {runtime && <span>{runtime}</span>}
              <span>{movie.genre}</span>
              {movie.ageRating && <Tag kind="age" className={hub ? "max-desk:hidden" : undefined}>{AGE_RATING_LABELS[movie.ageRating]}</Tag>}
            </HeroMeta>
            {hub && description && (
              <HeroSynopsis className={cn(heroSynopsisClass(description), "desk:mx-auto desk:max-w-[58ch]")}>
                {description}
              </HeroSynopsis>
            )}
          </div>
          {!recommendationsHref && (
            <HeroActions className={hub ? "app-hub-actions desk:justify-center" : "mt-[22px]"}>
              {canWatch ? (
                <Link
                  href={`/player/${movie.id}`}
                  aria-label={s.play(movie.title)}
                  className={buttonVariants({ variant: "play", size: "hero" })}
                >
                  <PlayIcon size={20} />
                  {t.browse.play}
                </Link>
              ) : isAuthenticated ? (
                <Button variant="gold" size="hero" className="px-6" onClick={() => setSubscribeOpen(true)}>
                  <CrownIcon size={18} />
                  {t.movieDetail.subscribeToWatch}
                </Button>
              ) : (
                <Link href={loginHref(here)} className={buttonVariants({ variant: "gold", size: "hero", className: "px-6" })}>
                  <CrownIcon size={18} />
                  {t.movieDetail.subscribeToWatch}
                </Link>
              )}
              <HeroListButton entry={movie.id} />
              <Link
                href={`/movie/${movie.id}`}
                aria-label={m.moreAbout(movie.title)}
                className={buttonVariants({ variant: "tonal", size: "icon-hero" })}
              >
                <InfoIcon size={22} />
              </Link>
            </HeroActions>
          )}
          {recommendationsHref && pager ? <div className="desk:hidden">{pager}</div> : pager}
        </HeroShell>
        {recommendationsHref && pager && <div className="hidden desk:flow-root">{pager}</div>}
      </HeroAnnouncer>
      {isAuthenticated && <SubscribeDialog open={subscribeOpen} onOpenChange={setSubscribeOpen} />}
    </>
  );
}
