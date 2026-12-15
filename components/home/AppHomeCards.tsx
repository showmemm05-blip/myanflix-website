"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Crown } from "lucide-react";

import { Artwork } from "@/components/system/Artwork";
import { loginHref } from "@/lib/auth/return-to";
import { useLanguage } from "@/lib/context/language-context";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { useSection } from "@/lib/i18n/sections/define";
import { homeText } from "@/lib/i18n/sections/home";
import { mediaText } from "@/lib/i18n/sections/media";
import { shellText } from "@/lib/i18n/sections/shell";
import { cn } from "@/lib/utils";
import type { Book } from "@/types/book";
import type { Movie } from "@/types/movie";
import { HomeComingSoon } from "./HomeComingSoon";
import { isPromoLive, promoText, promoAction, type HomeShowcase } from "./showcase-model";
import "./cinema.css";

const SubscribeDialog = dynamic(() =>
  import("@/components/dialogs/SubscribeDialog").then((module) => module.SubscribeDialog),
);
const art = "/art/mobile";

interface FrameSlide {
  key: string;
  title: string;
  picture: string;
  href?: string;
  caption?: string | null;
  action?: ReactNode;
  kicker?: string | null;
  /** Desktop replaces the two placeholder ads only when no campaign is live. */
  feature?: { kind: "cinema" | "books"; title: string; action: string; href: string };
  fallback?: "movie" | "book";
}

function FrameCarousel({
  label, slides, kind, heading, empty,
}: {
  label: string;
  slides: FrameSlide[];
  kind: "ad" | "movies" | "books";
  heading?: ReactNode;
  empty?: ReactNode;
}) {
  const home = useSection(homeText);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const frame = useRef<HTMLElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const suppressClickUntil = useRef(0);
  const [selected, setSelected] = useState(0);
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const count = slides.length;
  const current = count ? selected % count : 0;
  const slide = slides[current];
  const isAd = kind === "ad";
  const feature = slide?.feature;

  useEffect(() => {
    if (!frame.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .4 });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (count < 2 || reducedMotion || !visible || focused || hovered) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setSelected((index) => (index + 1) % count);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [count, focused, hovered, current, reducedMotion, visible]);

  return (
    <section
      ref={frame}
      aria-label={label}
      data-feature={feature?.kind}
      data-fallback={slide?.fallback}
      className={`app-home-card touch-pan-y app-home-${kind}`}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onTouchStart={(event) => {
        const point = event.touches[0];
        suppressClickUntil.current = 0;
        swipe.current = event.touches.length === 1 && point ? { x: point.clientX, y: point.clientY } : null;
      }}
      onTouchEnd={(event) => {
        const point = event.changedTouches[0];
        const start = swipe.current;
        swipe.current = null;
        if (!start || !point || count < 2) return;
        const dx = point.clientX - start.x;
        if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(point.clientY - start.y)) return;
        suppressClickUntil.current = performance.now() + 350;
        setSelected((current + (dx < 0 ? 1 : count - 1)) % count);
      }}
      onClickCapture={(event) => {
        if (event.detail === 0 || performance.now() > suppressClickUntil.current) return;
        suppressClickUntil.current = 0;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {slide ? (
        <>
          <Artwork src={slide.picture} seed={slide.title} variant="landscape"
            sizes={isAd ? "(max-width: 1440px) 92vw, 1328px" : "(max-width: 719px) 92vw, 30vw"}
            priority={isAd && current === 0} zoomOnHover={false} />
          {!isAd && (
            <div aria-hidden className="absolute inset-0 bg-linear-to-t from-ground/90 via-ground/12 to-ground/46 desk:hidden" />
          )}
          {isAd && <span className="app-home-badge hidden desk:block">{home.adBadge}</span>}
          {slide.href && <Link className="app-home-art-link" href={slide.href} aria-label={slide.title} />}
          <div className={cn("app-home-card-copy", slide.href && "pointer-events-none")}>
            {slide.kicker && <span className="app-home-kicker hidden desk:flex">{slide.kicker}</span>}
            <p className="app-home-title line-clamp-2 text-[26px] leading-tight font-black text-white">
              {feature ? (
                <>
                  <span className="desk:hidden">{slide.title}</span>
                  <span className="hidden desk:inline">{feature.title}</span>
                </>
              ) : slide.title}
            </p>
            {slide.caption && <p className="mt-1 line-clamp-2 text-sm text-fg-body">{slide.caption}</p>}
            {feature && (
              <Link className="mq-press hidden desk:inline-flex" href={feature.href} prefetch={false}>
                {feature.action}<ArrowRight size={18} aria-hidden />
              </Link>
            )}
            {slide.action}
          </div>
        </>
      ) : (
        <div className={cn("absolute inset-0", kind === "books" && "desk:hidden")}>
          <Artwork src={`${art}/movie-cinema.jpg`} seed={label} variant="landscape" sizes="60vw" zoomOnHover={false} />
          <div className="absolute inset-0 bg-ground/55" />
          <div className="app-home-card-copy text-sm font-semibold">{empty}</div>
        </div>
      )}
      {heading && <div className="app-home-card-heading">{heading}</div>}
      {isAd && count > 1 && (
        <div className="app-home-arrows hidden desk:flex">
          <button type="button" aria-label={home.previousSlide} onClick={() => setSelected((current + count - 1) % count)}>
            <ChevronLeft size={21} aria-hidden />
          </button>
          <button type="button" aria-label={home.nextSlide} onClick={() => setSelected((current + 1) % count)}>
            <ChevronRight size={21} aria-hidden />
          </button>
        </div>
      )}
      {count > 1 && <div className="app-card-pager" role="group" aria-label={home.slides}>
        {slides.map((option, index) => (
          <button key={option.key} type="button" aria-current={index === current} onClick={() => setSelected(index)}>
            <span aria-hidden />
            <span className="sr-only">
              <span className={option.feature && "desk:hidden"}>{home.slideName(option.title, index + 1, count)}</span>
              {option.feature && <span className="hidden desk:inline">{home.slideName(option.feature.title, index + 1, count)}</span>}
            </span>
          </button>
        ))}
      </div>}
    </section>
  );
}

const chip = "mq-press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-[#190f18bd] px-3 text-xs font-extrabold text-white hover:text-white";

export function AppHomeCards({
  showcase, movies, books, member, moviesLoading, moviesFailed, retryMovies,
}: {
  showcase: HomeShowcase;
  movies?: Movie[];
  books?: Book[];
  member: boolean;
  moviesLoading: boolean;
  moviesFailed: boolean;
  retryMovies: () => void;
}) {
  const { t, language } = useLanguage();
  const media = useSection(mediaText);
  const shell = useSection(shellText);
  const home = useSection(homeText);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [subscribeMounted, setSubscribeMounted] = useState(false);
  const openSubscribe = () => {
    setSubscribeMounted(true);
    setSubscribeOpen(true);
  };

  const advertised = showcase.hero.filter((promo) => isPromoLive(promo)).slice(0, 5);
  const ads: FrameSlide[] = advertised.length ? advertised.map((promo, index) => {
    const copy = promoText(promo, language);
    const action = promoAction(promo);
    let control: ReactNode = null;
    if (action?.kind === "subscribe") {
      control = member
        ? <button type="button" className={cn(chip, "mt-3")} onClick={openSubscribe}>{copy.ctaLabel ?? home.subscribe}</button>
        : <Link href="/login" className={cn(chip, "mt-3")}>{home.signInToSubscribe}</Link>;
    } else if (action?.kind === "external") {
      control = <a href={action.href} target="_blank" rel="noreferrer" className={cn(chip, "mt-3")}>{copy.ctaLabel ?? home.view}</a>;
    } else if (action?.kind === "link") {
      control = <Link href={action.href} className={cn(chip, "mt-3")}>{copy.ctaLabel ?? home.view}</Link>;
    }
    return {
      key: promo.id,
      title: copy.title,
      kicker: copy.kicker,
      caption: copy.body,
      picture: promo.imageUrl ?? `${art}/ad-${index % 2 ? "glass" : "curtain"}.jpg`,
      action: control,
    };
  }) : [
    {
      key: "curtain", title: home.ad(1), picture: `${art}/ad-curtain.jpg`, kicker: home.cinema,
      feature: { kind: "cinema", title: home.movieNight, action: home.exploreMovies, href: "/media/movies" },
    },
    {
      key: "glass", title: home.ad(2), picture: `${art}/ad-glass.jpg`, kicker: home.bookshelf,
      feature: {
        kind: "books", title: home.nextRead, action: home.exploreBooks,
        href: member ? "/media/books" : loginHref("/media/books"),
      },
    },
  ];
  const movieSlides: FrameSlide[] = (movies ?? []).slice(0, 5).map((movie) => ({
    key: movie.id,
    title: movie.title,
    picture: movie.coverUrl ?? movie.posterUrl ?? `${art}/movie-cinema.jpg`,
    fallback: movie.coverUrl || movie.posterUrl ? undefined : "movie",
    href: `/movie/${movie.id}`,
  }));
  const bookSlides: FrameSlide[] = (books ?? []).slice(0, 5).map((book) => ({
    key: book.id,
    title: book.title,
    picture: book.coverUrl ?? `${art}/ad-glass.jpg`,
    fallback: book.coverUrl ? undefined : "book",
    caption: book.author,
    href: `/books/${book.id}`,
  }));
  const heading = (title: string, href: string, sub?: ReactNode) => (
    <>
      <div className="min-w-0">
        <h2 className="text-[30px] leading-tight font-black text-white">{title}</h2>
        {sub && <div className="mt-0.5 text-xs text-fg-body">{sub}</div>}
      </div>
      <Link href={href} className={chip} aria-label={`${shell.seeAll} · ${title}`}>
        <span className="desk:hidden">{shell.seeAll}</span><ArrowUpRight size={14} aria-hidden />
      </Link>
    </>
  );

  return (
    <div className="app-home app-content-width mq-rise" lang={language === "mm" ? "my" : "en"}>
      <h1 className="sr-only">{t.nav.home}</h1>
      <div className="app-home-grid">
        <FrameCarousel label={home.ads} slides={ads} kind="ad" />
        <div className="app-home-side">
          <FrameCarousel label={media.featuredMovies} slides={movieSlides} kind="movies"
            heading={heading(t.nav.movies, "/media/movies", <span className="desk:hidden">{media.recentlyAdded}</span>)}
            empty={moviesFailed ? <button type="button" className={chip} onClick={retryMovies}>{t.common.retry}</button> : moviesLoading ? "…" : media.noMoviesMatch} />
          {member && <FrameCarousel label={media.featuredBooks} slides={bookSlides} kind="books"
            heading={heading(t.search.books, "/media/books", <span className="flex items-center gap-1.5 text-gold"><Crown size={13} aria-hidden />{t.badges.premium}</span>)} />}
          <section className="app-home-card app-home-lottery">
            <Artwork src={`${art}/lottery-lotus.jpg`} seed={shell.lottery} variant="landscape" sizes="(max-width: 719px) 92vw, 30vw" zoomOnHover={false} />
            <div aria-hidden className="absolute inset-0 bg-linear-to-t from-ground/70 to-transparent desk:hidden" />
            <div className="app-home-card-heading">
              <h2 className="text-[30px] leading-tight font-black text-white">{shell.lottery}</h2>
              <Link href="/lottery" className={chip} aria-label={`${home.view} · ${shell.lottery}`}>
                <span className="desk:hidden">{home.view}</span><ArrowUpRight size={14} aria-hidden />
              </Link>
            </div>
          </section>
          {showcase.settings.gamesTeaserEnabled && (
            <section className="app-home-card app-home-games hidden desk:block">
              <div className="app-home-card-heading">
                <div>
                  <h2>{home.games}</h2>
                  <p>{showcase.settings.gamesTeaserDateText || home.onTheWay}</p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
      <div className="app-home-coming min-w-0">
        <HomeComingSoon promos={showcase.comingSoon} settings={showcase.settings} onSubscribe={openSubscribe} />
      </div>
      {subscribeMounted && <SubscribeDialog open={subscribeOpen} onOpenChange={setSubscribeOpen} />}
    </div>
  );
}
