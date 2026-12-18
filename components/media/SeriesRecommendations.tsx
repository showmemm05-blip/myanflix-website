"use client";

import { useRecommendedSeries } from "@/hooks/use-series";
import { useAuth } from "@/lib/context/auth-context";
import { SeriesCard } from "./MovieCard";
import { RecommendationGrid } from "./RecommendationGrid";

export function SeriesRecommendations() {
  const { user } = useAuth();
  const feed = useRecommendedSeries(user?.id);
  return <RecommendationGrid kind="series" feed={feed} renderItem={(series) => <SeriesCard series={series} />} />;
}
