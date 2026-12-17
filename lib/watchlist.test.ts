import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { it } from "node:test";

const load = createRequire(import.meta.url);
const { seriesWatchlistKey, watchlistTarget, watchlistService } =
  load("../services/api/watchlistService.ts") as typeof import("../services/api/watchlistService");

it("opens existing movie IDs and prefixed series IDs on their own detail routes", () => {
  assert.deepEqual(watchlistTarget("same-id"), ["movie", "same-id"]);
  assert.deepEqual(watchlistTarget(seriesWatchlistKey("same-id")), ["series", "same-id"]);
});

it("keeps an existing movie when a series with the same ID is saved twice and removed", () => {
  let saved = JSON.stringify(["same-id"]);
  const localStorage = {
    getItem: () => saved,
    setItem: (_key: string, data: string) => { saved = data; },
  };
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { localStorage }, configurable: true });
  try {
    const key = seriesWatchlistKey("same-id");
    watchlistService.addToWatchlist(key);
    watchlistService.addToWatchlist(key);
    assert.deepEqual(watchlistService.getIdsSnapshot(), ["same-id", key]);
    watchlistService.removeFromWatchlist(key);
    assert.deepEqual(watchlistService.getIdsSnapshot(), ["same-id"]);
  } finally {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
