"use client";

import { useAuth } from "@/lib/context/auth-context";
import { AppHomeCards } from "./AppHomeCards";
import { ROW_LIMIT, useHomeBooks, useHomeMovies, useHomeShowcase } from "./home-data";
import { EMPTY_SHOWCASE } from "./showcase-model";

export function HomePage() {
  const { isAuthenticated, isLoading } = useAuth();
  const recent = useHomeMovies("recently-added", { sort: "recentlyAdded", limit: ROW_LIMIT });
  const books = useHomeBooks(isAuthenticated);
  const showcase = useHomeShowcase(isAuthenticated, !isLoading).data ?? EMPTY_SHOWCASE;

  return (
    <AppHomeCards
      showcase={showcase}
      movies={recent.data}
      books={books.data}
      member={isAuthenticated}
      moviesLoading={recent.isLoading}
      moviesFailed={recent.isError}
      retryMovies={() => void recent.refetch()}
    />
  );
}
