"use client";

import { useRecommendedMovies } from "@/hooks/use-movies";
import { useAuth } from "@/lib/context/auth-context";
import { MovieCard } from "./MovieCard";
import { RecommendationGrid } from "./RecommendationGrid";

export function MovieRecommendations() {
  const { user } = useAuth();
  const feed = useRecommendedMovies(user?.id);
  return <RecommendationGrid kind="movies" feed={feed} renderItem={(movie) => <MovieCard movie={movie} layout="grid" />} />;
}
