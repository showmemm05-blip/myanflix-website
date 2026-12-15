import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { runInNewContext } from "node:vm";

const origin = "https://myanflix.test";
const source = readFileSync(new URL("../public/downloads-sw.js", import.meta.url), "utf8");
type FetchEvent = { request: Partial<Request>; respondWith: (response: Promise<Response>) => void };

function worker({ cached = true, online = false } = {}) {
  let handle!: (event: FetchEvent) => void;
  runInNewContext(source, {
    URL, Response,
    self: {
      location: { origin },
      addEventListener(name: string, handler: typeof handle) {
        if (name === "fetch") handle = handler;
      },
    },
    caches: { open: async () => ({
      match: async (path: string) => cached && path === "/downloads" ? new Response("library") : undefined,
    }) },
    async fetch() {
      if (!online) throw new Error("unreachable");
      return new Response("server", { status: 404 });
    },
  });
  return (path: string, overrides: Partial<Request> = {}) => {
    let result: Promise<Response> | undefined;
    handle({
      request: { url: new URL(path, origin).href, method: "GET", mode: "navigate", destination: "document", ...overrides },
      respondWith(response) { result = response; },
    });
    return result;
  };
}

it("offline page navigations go to the cached Downloads document without looping", async () => {
  const navigate = worker();
  for (const path of ["/", "/profile", "/media/movies", "/wallet?tab=recent", "/movie/123", "/login", "/future-page"]) {
    const response = await navigate(path);
    assert.equal(response?.status, 302);
    assert.equal(response.headers.get("location"), origin + "/downloads");
  }
  assert.equal(await (await navigate("/downloads"))?.text(), "library");
  assert.equal(await (await navigate("/downloads?tab=saved"))?.text(), "library");
});

it("keeps online responses and avoids a redirect when no offline copy exists", async () => {
  const response = await worker({ online: true })("/missing");
  assert.equal(response?.status, 404);
  assert.equal(await response.text(), "server");
  await assert.rejects(worker({ cached: false })("/media")!, /unreachable/);
});

it("does not return the Downloads document for APIs, media, data or other origins", async () => {
  const navigate = worker();
  for (const path of ["/api/users/me", "/_next/image", "https://other.test/"]) {
    assert.equal(navigate(path), undefined);
  }
  assert.equal(navigate("/wallet", { method: "POST" }), undefined);
  assert.equal(navigate("/media?_rsc=1", { mode: "cors", destination: "" }), undefined);
  assert.equal(navigate("/about", { destination: "iframe" }), undefined);
  assert.equal((await navigate("/downloads/media/private"))?.status, 403);
});
