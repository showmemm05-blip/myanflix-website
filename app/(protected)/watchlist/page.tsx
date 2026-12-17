"use client";

import { WatchlistView } from "@/components/views/WatchlistView";
import { useWatchlistTitles } from "@/hooks/use-watchlist";
import { useLibrary } from "@/lib/context/library-context";

export default function WatchlistPage() {
  const { toggleWatchlist } = useLibrary();
  const { titles, isLoading, isError, refetch } = useWatchlistTitles();

  return <WatchlistView titles={titles} isLoading={isLoading} isError={isError}
    onRetry={() => void refetch()} onRemove={toggleWatchlist} />;
}
