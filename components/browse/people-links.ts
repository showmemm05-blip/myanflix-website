import type { CategoryKind } from "@/components/media/media-data";

export function peopleHref(kind: CategoryKind) {
  return kind === "books" ? "/search/books/authors" : `/search/${kind}/actors`;
}

interface PersonSource {
  term?: string;
  fromList?: boolean;
  seriesId?: string;
}

export function personHref(kind: CategoryKind, id: string, { term, fromList, seriesId }: PersonSource = {}) {
  const params = new URLSearchParams();
  if (term) params.set("q", term);
  if (fromList) params.set("from", "list");
  if (seriesId) params.set("series", seriesId);
  return `${peopleHref(kind)}/${encodeURIComponent(id)}${params.size ? `?${params}` : ""}`;
}

export function personBackHref(kind: CategoryKind, params: URLSearchParams) {
  const series = params.get("series");
  if (kind === "series" && series && /^[a-f0-9-]{36}$/i.test(series)) return `/series/${series}`;
  const term = params.get("q")?.slice(0, 200);
  const list = params.get("from") === "list";
  const query = new URLSearchParams(list ? {} : { tab: kind });
  if (term) query.set("q", term);
  return `${list ? peopleHref(kind) : "/search"}${query.size ? `?${query}` : ""}`;
}
