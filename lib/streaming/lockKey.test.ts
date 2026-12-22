import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const load = createRequire(import.meta.url);
const { createKeyLoader } = load("./lockKey.ts") as typeof import("./lockKey");

function setup() {
  const asked: string[] = [];
  class Base {
    stats = {};
    load(context: { url: string }) {
      asked.push(context.url);
    }
  }
  const Keyed = createKeyLoader(Base as never, "000102030405060708090a0b0c0d0e0f");
  return { asked, loader: new Keyed({} as never) };
}

test("hands the key over from memory, without asking the server", async () => {
  const { asked, loader } = setup();
  const data = await new Promise<ArrayBuffer>((resolve) => {
    loader.load(
      { url: "https://cache/k/1/sig/1080p/movies/videos/x/hls/720p/lock.key" } as never,
      {} as never,
      { onSuccess: (response: { data: unknown }) => resolve(response.data as ArrayBuffer) } as never,
    );
  });
  assert.deepEqual([...new Uint8Array(data)], [...Array(16).keys()]);
  assert.deepEqual(asked, []);
});

test("leaves every other request to hls.js", () => {
  const { asked, loader } = setup();
  loader.load({ url: "https://cache/k/1/sig/1080p/movies/videos/x/hls/master.m3u8" } as never, {} as never, {} as never);
  assert.deepEqual(asked, ["https://cache/k/1/sig/1080p/movies/videos/x/hls/master.m3u8"]);
});
