import type { QueryClient } from "@tanstack/react-query";

export const recommendationsKey = (kind: "movies" | "series") => [kind, "recommendations"] as const;

/** Searches feed both catalogues. Refresh when the viewer returns to a hero. */
export function invalidateAfterSearch(client: QueryClient) {
  for (const kind of ["movies", "series"] as const) {
    void client.invalidateQueries({ queryKey: recommendationsKey(kind), refetchType: "none" });
  }
}
