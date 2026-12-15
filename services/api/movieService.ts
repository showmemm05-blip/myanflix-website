import { apiClient, toCsvParams, type RequestSignalOptions } from "./apiClient";
import type { PaginatedResponse } from "@/types/api";
import type { Movie, MovieFacets, MovieQuery } from "@/types/movie";

export interface BackendMovie {
  id: string;
  title: string;
  description: string;
  /** Absent until the backend with the Burmese column is deployed. */
  descriptionMm?: string | null;
  posterUrl: string | null;
  coverUrl: string | null;
  genre: string;
  language: string;
  releaseYear: number;
  duration: number;
  rating: number;
  director: string | null;
  country: string | null;
  ageRating: Movie["ageRating"];
  accessType: Movie["accessType"];
  status: Movie["status"];
  seriesId: string | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  categories: { id: string; name: string }[];
  actors: { id: string; name: string; imageUrl: string | null }[];
  createdAt: string;
  updatedAt: string;
}

export function mapMovie(m: BackendMovie): Movie {
  return {
    id: m.id,
    title: m.title,
    description: m.description,
    // The Burmese text: a backend from before the column sends nothing, and
    // that must read exactly like "none".
    descriptionMm: m.descriptionMm ?? null,
    posterUrl: m.posterUrl,
    coverUrl: m.coverUrl,
    genre: m.genre,
    categories: m.categories,
    // The API always sends this (CATALOG_INCLUDE loads it), but an older
    // cached response would not — default rather than crash the detail page.
    actors: m.actors ?? [],
    language: m.language,
    releaseYear: m.releaseYear,
    duration: m.duration,
    rating: m.rating,
    // Nullable metadata — an older cached response predates the columns, so
    // default to null rather than undefined.
    director: m.director ?? null,
    country: m.country ?? null,
    ageRating: m.ageRating ?? null,
    accessType: m.accessType,
    status: m.status,
    seriesId: m.seriesId ?? null,
    seasonNumber: m.seasonNumber ?? null,
    episodeNumber: m.episodeNumber ?? null,
    isMyanmar: m.language === "Burmese",
    isInWatchlist: false,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

export const movieService = {
  /**
   * The catalogue read — and the app's one search request.
   *
   * Every filter and sort is done SERVER-SIDE now: the canonical query passes
   * straight through (arrays CSV-joined), and `total` is returned exactly as
   * the backend counted it — that number is the match count the UI shows, so
   * it must never be overwritten with a page-local length.
   *
   * `options` is last and optional so every existing caller is untouched; it
   * carries React Query's `AbortSignal` through to axios so a search the user
   * has already typed past is cancelled rather than finished.
   */
  async getMovies(
    query: MovieQuery = {},
    options: RequestSignalOptions = {},
  ): Promise<PaginatedResponse<Movie>> {
    const res = await apiClient.get<{ items: BackendMovie[]; total: number; page: number; limit: number }>(
      "/movies",
      { ...options, params: toCsvParams(query as Record<string, unknown>) },
    );
    return { ...res, items: res.items.map(mapMovie) };
  },

  async getRecommendations(page: number, limit: number, options: RequestSignalOptions = {}): Promise<PaginatedResponse<Movie>> {
    const result = await apiClient.get<PaginatedResponse<BackendMovie>>("/movies/recommendations", {
      ...options,
      params: { page, limit },
    });
    return { ...result, items: result.items.map(mapMovie) };
  },

  /** DB-derived filter options over the public catalog — what makes the sheet's auto-hide honest. */
  getFacets(options: RequestSignalOptions = {}): Promise<MovieFacets> {
    return apiClient.get<MovieFacets>("/movies/facets", options);
  },

  async getMovieById(id: string): Promise<Movie | null> {
    try {
      const movie = await apiClient.get<BackendMovie>(`/movies/${id}`);
      return mapMovie(movie);
    } catch {
      return null;
    }
  },

  async getSimilarMovies(movieId: string, limit = 8): Promise<Movie[]> {
    const movie = await movieService.getMovieById(movieId);
    if (!movie) return [];
    return movieService.getSimilarByGenre(movieId, movie.genre, limit);
  },

  /**
   * "More like this" when the caller already has the movie (and so its
   * genre): one list call, no second GET /movies/:id first.
   */
  async getSimilarByGenre(
    movieId: string,
    genre: string,
    limit = 8,
    options: RequestSignalOptions = {},
  ): Promise<Movie[]> {
    const res = await movieService.getMovies({ genre, limit: limit + 1 }, options);
    return res.items.filter((m) => m.id !== movieId).slice(0, limit);
  },

  async getNewReleases(limit = 12): Promise<Movie[]> {
    const res = await movieService.getMovies({ limit });
    return res.items;
  },

  async getMostPurchased(limit = 12): Promise<Movie[]> {
    const movies = await apiClient.get<BackendMovie[]>("/movies/most-purchased");
    return movies.slice(0, limit).map(mapMovie);
  },

  async getTopRated(limit = 12): Promise<Movie[]> {
    // Server-sorted now — no over-fetch-and-slice.
    const res = await movieService.getMovies({ sort: "rating", limit });
    return res.items;
  },
};
