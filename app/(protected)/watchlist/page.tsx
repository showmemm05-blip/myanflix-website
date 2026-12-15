"use client";

import { WatchlistView } from "@/components/views/WatchlistView";
import { useWatchlistMovies } from "@/hooks/use-watchlist";
import { useLibrary } from "@/lib/context/library-context";

export default function WatchlistPage() {
  const { toggleWatchlist } = useLibrary();
  const { movies, isLoading, isError, refetch } = useWatchlistMovies();

  return <WatchlistView movies={movies} isLoading={isLoading} isError={isError}
    onRetry={() => void refetch()} onRemove={toggleWatchlist} />;
}
