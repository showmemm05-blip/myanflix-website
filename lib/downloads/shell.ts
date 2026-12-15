import { supported } from "./storage";

const SHELL = "myanflix-shell-v1";
let installed: Promise<void> | undefined;

export async function hasOfflineShell() {
  if (!navigator.serviceWorker || !window.caches) return false;
  // A tab opened during installation can miss clients.claim() even though
  // the active worker will handle its next navigation.
  if (!navigator.serviceWorker.controller && !(await navigator.serviceWorker.getRegistration("/downloads"))?.active) return false;
  return !!(await caches.match("/downloads", { cacheName: SHELL }));
}

// Prime only the public, account-independent Downloads shell. No authenticated
// API response, signed URL, or other page ever enters the worker's cache.
export function prepareShell() {
  return installed ??= install().catch((error) => { installed = undefined; throw error; });
}

async function install() {
  if (!supported()) throw new Error("unsupported");
  const timeout = AbortSignal.timeout(45_000);
  // Change the script URL when routing changes. An existing registration can
  // otherwise keep the old route list until the browser's next update check.
  const registration = await navigator.serviceWorker.register("/downloads-sw.js?v=2", { updateViaCache: "none" });
  const worker = registration.installing ?? registration.waiting ?? registration.active;
  if (!worker) throw new Error("worker");
  // serviceWorker.ready can resolve to the previous worker during an upgrade.
  if (worker.state !== "activated") {
    await new Promise<void>((resolve, reject) => {
      const check = () => {
        if (!timeout.aborted && worker.state !== "activated" && worker.state !== "redundant") return;
        worker.removeEventListener("statechange", check);
        timeout.removeEventListener("abort", check);
        if (worker.state === "activated") resolve();
        else reject(timeout.reason ?? new Error("worker"));
      };
      worker.addEventListener("statechange", check);
      timeout.addEventListener("abort", check);
      check();
    });
  }
  const cache = await caches.open(SHELL);
  const etag = (await cache.match("/downloads"))?.headers.get("etag");
  const page = await fetch("/downloads", {
    credentials: "omit", cache: "no-store", signal: timeout, redirect: "error",
    headers: etag ? { "If-None-Match": etag } : undefined,
  });
  if (etag && page.status === 304) return;
  if (!page.ok || !page.headers.get("content-type")?.includes("text/html")) throw new Error("shell");
  if (etag && page.headers.get("etag") === etag) return;
  const html = await page.clone().text();
  // Restrict the cache to compiled JS, styles, and preloaded fonts.
  const assets = new Set(Array.from(html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css|woff2)(?:\?[^"]*)?)"/g), (m) => m[1]));
  if (!Array.from(assets).some((url) => url.includes(".js"))) throw new Error("assets");
  const pending = Array.from(assets);
  await Promise.all(Array.from({ length: 4 }, async () => {
    let url: string | undefined;
    while ((url = pending.pop())) {
      if (await cache.match(url)) continue;
      const response = await fetch(url, { credentials: "omit", signal: timeout, redirect: "error" });
      if (!response.ok) throw new Error("asset");
      await cache.put(url, response);
    }
  }));
  await cache.put("/downloads", page);
  for (const request of await cache.keys()) {
    const url = new URL(request.url);
    if (url.pathname !== "/downloads" && !assets.has(url.pathname + url.search)) await cache.delete(request);
  }
}
