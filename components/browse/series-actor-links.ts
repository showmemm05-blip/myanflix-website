export const SERIES_ACTORS_HREF = "/search/series/actors";

interface ActorSource {
  term?: string;
  fromList?: boolean;
  seriesId?: string;
}

export function seriesActorHref(id: string, { term, fromList, seriesId }: ActorSource = {}) {
  const params = new URLSearchParams();
  if (term) params.set("q", term);
  if (fromList) params.set("from", "list");
  if (seriesId) params.set("series", seriesId);
  return `${SERIES_ACTORS_HREF}/${encodeURIComponent(id)}${params.size ? `?${params}` : ""}`;
}

export function seriesActorBackHref(params: URLSearchParams) {
  const series = params.get("series");
  if (series && /^[a-f0-9-]{36}$/i.test(series)) return `/series/${series}`;
  const term = params.get("q")?.slice(0, 200);
  const list = params.get("from") === "list";
  const query = new URLSearchParams(list ? {} : { tab: "series" });
  if (term) query.set("q", term);
  return `${list ? SERIES_ACTORS_HREF : "/search"}${query.size ? `?${query}` : ""}`;
}
