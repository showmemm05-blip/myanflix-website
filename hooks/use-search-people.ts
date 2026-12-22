import type { CategoryKind } from "@/components/media/media-data";
import { useAuth } from "@/lib/context/auth-context";
import { useActors } from "./use-actors";
import { useBookAuthors } from "./use-books";

export function useSearchPeople(kind: CategoryKind, term: string, enabled = true) {
  const { isAuthenticated } = useAuth();
  const actors = useActors(kind === "series" ? "series" : "movies", term, { enabled: enabled && kind !== "books" });
  const authors = useBookAuthors(term, { enabled: enabled && kind === "books" && isAuthenticated });
  return kind === "books" ? authors : actors;
}
