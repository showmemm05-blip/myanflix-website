/** The backend has no watchlist model yet, so this is persisted client-side only (per-browser). */
const WATCHLIST_KEY = "myanflix_watchlist";

// Existing movie IDs stay unchanged. A series can share its ID with a movie.
const SERIES_PREFIX = "series:";
export const seriesWatchlistKey = (id: string) => SERIES_PREFIX + id;

export function watchlistTarget(key: string) {
  return key.startsWith(SERIES_PREFIX)
    ? (["series", key.slice(SERIES_PREFIX.length)] as const)
    : (["movie", key] as const);
}

function readIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(WATCHLIST_KEY);
    const entries: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(entries)) return new Set();
    return new Set(entries.filter((entry): entry is string =>
      typeof entry === "string" && /^(?:series:)?[a-zA-Z0-9_-]+$/.test(entry),
    ));
  } catch {
    return new Set();
  }
}

// ─ A tiny external store over the saved ids, for React's useSyncExternalStore:
// every write tells the subscribers, and the snapshot is the SAME array until
// the stored list actually changes (React requires a stable snapshot).
const listeners = new Set<() => void>();
const EMPTY_IDS: readonly string[] = Object.freeze([]);
let snapshotRaw: string | null | undefined;
let snapshotIds: readonly string[] = EMPTY_IDS;

function writeIds(ids: Set<string>): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(WATCHLIST_KEY, JSON.stringify([...ids]));
  for (const listener of listeners) listener();
}

function idsSnapshot(): readonly string[] {
  if (typeof window === "undefined") return EMPTY_IDS;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(WATCHLIST_KEY);
  } catch {
    return EMPTY_IDS;
  }
  if (raw !== snapshotRaw) {
    snapshotRaw = raw;
    snapshotIds = Object.freeze([...readIds()]);
  }
  return snapshotIds;
}

export const watchlistService = {
  getWatchlistIds(): string[] {
    return [...readIds()];
  },

  /** useSyncExternalStore: subscribe to saves and removals. */
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** useSyncExternalStore: the saved ids, in the order they were saved (stable between changes). */
  getIdsSnapshot: idsSnapshot,

  /** useSyncExternalStore: the server (and hydration) snapshot — nothing saved. */
  getServerIdsSnapshot(): readonly string[] {
    return EMPTY_IDS;
  },

  addToWatchlist(entry: string): void {
    const ids = readIds();
    ids.add(entry);
    writeIds(ids);
  },

  removeFromWatchlist(entry: string): void {
    const ids = readIds();
    ids.delete(entry);
    writeIds(ids);
  },
};
