import type { AccessType, FacetValue, MovieActorRef } from "./movie";

/**
 * The series subset of the canonical sort vocabulary — no rating / mostViewed
 * / mostPurchased in v1: the API offers no series sort by rating (the column
 * only arrived on 2026-09-21) and there is no per-series watch aggregate, so
 * the UI simply doesn't offer them.
 */
export type SeriesSortOption =
  | "relevance"
  | "recentlyAdded"
  | "newest"
  | "oldest"
  | "title";

/** Same wire format as MovieQuery: OR within a facet, AND across facets, arrays as CSV. */
export interface SeriesQuery {
  search?: string;
  searchContext?: "combined" | "preview";
  /** Actors credited on the series itself or any of its episodes. */
  actorIds?: string[];
  genres?: string[];
  /** Only series in this category (GET /series?categoryId — needs the 2026-10-07 backend). */
  categoryId?: string;
  languages?: string[];
  yearFrom?: number;
  yearTo?: number;
  accessType?: AccessType;
  sort?: SeriesSortOption;
  page?: number;
  limit?: number;
}

/** GET /series/facets — the series columns that exist: genre, language, year. */
export interface SeriesFacets {
  genres: FacetValue[];
  languages: FacetValue[];
  years: { min: number; max: number } | null;
}

export interface Series {
  id: string;
  title: string;
  /** The English text (the one TMDB fills). May be "" when staff wrote only a Burmese one. */
  description: string;
  /**
   * The Burmese text, typed by staff; null = none. Optional only so an older
   * backend row still type-checks. Never drawn directly:
   * lib/localized-description.ts picks between the two.
   */
  descriptionMm?: string | null;
  posterUrl: string | null;
  coverUrl: string | null;
  genre: string;
  language: string;
  /**
   * The series TYPE word ("Korean", "English"… — lib/i18n/sections/mediaType.ts),
   * null = not set. Optional only so an older backend row still type-checks.
   */
  country?: string | null;
  releaseYear: number;
  /** Admin-set 0–10, same meaning as Movie.rating: 0 = not rated, shown as nothing. */
  rating: number;
  /** One access type for the whole show — governs every season and episode, including future ones. */
  accessType: AccessType;
  categories: { id: string; name: string }[];
  /**
   * The show-level cast, same shape as a film's. Always sent (possibly empty)
   * since 2026-09-24; an episode's own cast lives on the episode row.
   */
  actors: MovieActorRef[];
  createdAt: string;
  updatedAt: string;
}

export interface SeriesListItem extends Series {
  episodeCount: number;
}

/** The caller's own watch progress for one episode — null when never started. */
export interface PlayerEpisodeProgress {
  progressPercent: number;
  lastPositionSeconds: number;
}

/** An episode as shown in the player page's Episodes section — a lighter shape than the full `Movie`, since this list doesn't need categories/pricing/etc. */
export interface PlayerEpisode {
  id: string;
  title: string;
  episodeNumber: number | null;
  /** Minutes, same unit as `Movie.duration`. */
  duration: number;
  thumbnailUrl: string | null;
  posterUrl: string | null;
  watchProgress: PlayerEpisodeProgress | null;
}

export interface PlayerSeasonGroup {
  seasonNumber: number;
  episodes: PlayerEpisode[];
}

export interface PlayerEpisodesResponse {
  seasons: PlayerSeasonGroup[];
}
