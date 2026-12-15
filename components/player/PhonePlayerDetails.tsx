"use client";

import { memo } from "react";
import { Heart } from "lucide-react";
import { HeroSynopsisToggle } from "@/app/(public)/movie/_detail/DetailHero";
import { CommentsSection } from "@/components/comments/CommentsSection";
import { AGE_RATING_LABELS } from "@/components/filters/filter-types";
import { Rating, ShareIcon } from "@/components/system";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/context/language-context";
import { formatDuration } from "@/lib/format";
import { useSection } from "@/lib/i18n/sections/define";
import { playText } from "@/lib/i18n/sections/play";
import { mediaTypeLabel, mediaTypeText } from "@/lib/i18n/sections/mediaType";
import { titlesText } from "@/lib/i18n/sections/titles";
import type { Movie } from "@/types/movie";
import { EpisodesIcon } from "./player-icons";

export const PhonePlayerDetails = memo(function PhonePlayerDetails({ movie, seriesTitle, description, saved, onSave, onShare, onOpenEpisodes }: {
  movie: Movie;
  seriesTitle?: string;
  description: string;
  saved: boolean;
  onSave: () => void;
  onShare: () => void;
  onOpenEpisodes?: () => void;
}) {
  const { t } = useLanguage();
  const copy = useSection(playText);
  const titles = useSection(titlesText);
  const type = useSection(mediaTypeText);
  const parts = [movie.releaseYear || null, formatDuration(movie.duration), movie.genre].filter(Boolean);
  const facts = [
    { label: titles.director, value: movie.director },
    { label: type.label, value: mediaTypeLabel(type, movie.country, "movie") },
    { label: titles.ageRatingLabel, value: movie.ageRating ? AGE_RATING_LABELS[movie.ageRating] : null },
    { label: t.movieDetail.language, value: movie.language },
  ].filter(({ value }) => Boolean(value));
  return (
    <section className="grid max-w-[1200px] gap-4 px-gutter pt-4 desk:pt-9" aria-labelledby="phone-player-title">
      <div>
        {seriesTitle && <p className="mb-0.5 truncate text-sm font-bold text-fg-muted">{seriesTitle}</p>}
        <h1 id="phone-player-title" className="text-[26px] leading-tight font-black desk:text-title">{movie.title}</h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-fg-muted nums">
          {movie.rating > 0 && <Rating value={movie.rating} size="sm" />}
          {parts.length > 0 && <span>{parts.join(" · ")}</span>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="tonal" size="toolbar" className="min-h-11 rounded-full" aria-pressed={saved} onClick={onSave}>
          <Heart size={20} className={saved ? "fill-current text-link" : undefined} aria-hidden />
          {saved ? copy.inMyList : copy.myList}
        </Button>
        <Button variant="tonal" size="toolbar" className="min-h-11 rounded-full" aria-haspopup="dialog" onClick={onShare}>
          <ShareIcon size={20} aria-hidden />{t.player.meta.share}
        </Button>
        {onOpenEpisodes && <Button variant="tonal" size="toolbar" className="min-h-11 rounded-full" aria-haspopup="dialog" onClick={onOpenEpisodes}>
          <EpisodesIcon size={20} />{t.player.episodes.title}
        </Button>}
      </div>
      {movie.categories.length > 0 && <ul className="flex flex-wrap gap-2">
        {movie.categories.map((category) => <li key={category.id} className="rounded-full bg-tonal-faint px-3 py-1.5 text-xs font-bold">{category.name}</li>)}
      </ul>}
      {description && <div>
        <h2 className="text-section-title">{t.movieDetail.storyline}</h2>
        <HeroSynopsisToggle key={movie.id} className="mt-1.5">{description}</HeroSynopsisToggle>
      </div>}
      {facts.length > 0 && <section aria-label={t.movieDetail.details}>
        <h2 className="text-section-title">{t.movieDetail.details}</h2>
        <dl className="mt-2 grid grid-cols-2 gap-3 desk:grid-cols-4">
          {facts.map(({ label, value }) => <div key={label} className="min-w-0 text-sm"><dt className="text-xs text-fg-muted">{label}</dt><dd className="break-words font-semibold">{value}</dd></div>)}
        </dl>
      </section>}
    </section>
  );
});

export const PhonePlayerComments = memo(function PhonePlayerComments({ movieId }: { movieId: string }) {
  return <div className="mt-7 px-gutter"><CommentsSection movieId={movieId} /></div>;
});
