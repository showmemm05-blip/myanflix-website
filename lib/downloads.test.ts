import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { it } from "node:test";

const load = createRequire(import.meta.url);
const { PART_BYTES, asVtt, canPlay, sessionOwner, validRange, isQuality } =
  load("./downloads/policy.ts") as typeof import("./downloads/policy");
const { openLock } = load("./downloads/lock.ts") as typeof import("./downloads/lock");
const { parsePlaylist } = load("./downloads/policy.ts") as typeof import("./downloads/policy");
const { createLocalLoader } = load("./downloads/localHls.ts") as typeof import("./downloads/localHls");

it("unlocks any part of a download the server locked", async () => {
  // The same example is checked from the other side in the backend's
  // src/videos/offline-lock.spec.ts. Change both together.
  const key = Buffer.from(Array.from({ length: 32 }, (_, i) => i)).toString("base64");
  const locked = new Uint8Array(Buffer.from("f29102b52e4c99d7a1fa9061d123798fe04c64bd5eac89f2beef812a54df2822" +
    "2e9d97fd9109a59a2081831e3401bfb6", "hex"));
  const unlock = await openLock(key);
  const plain = Array.from({ length: 48 }, (_, i) => i);
  assert.deepEqual([...new Uint8Array(await unlock(locked.slice().buffer, 0))], plain);
  // A resumed download starts in the middle of the file.
  assert.deepEqual([...new Uint8Array(await unlock(locked.slice(16).buffer, 16))], plain.slice(16));
  await assert.rejects(openLock(Buffer.alloc(16).toString("base64")));
});

it("offline playback requires the saved owner, complete bytes and unexpired Premium", () => {
  const item = { state: "ready", owner: "owner", written: 20, bytes: 20 };
  assert.equal(canPlay("owner", item, 200, 199), true);
  for (const owner of [null, "other"]) assert.equal(canPlay(owner, item, 200, 199), false);
  for (const expiry of [NaN, Infinity, 198, 199]) assert.equal(canPlay("owner", item, expiry, 199), false);
  assert.equal(canPlay("owner", { ...item, written: 10 }, 200, 199), false);
  assert.equal(canPlay("owner", { ...item, state: "removing" }, 200, 199), false);
});
it("a missing or malformed session cannot select a library", () => {
  const owner = "11111111-1111-4111-8111-111111111111";
  const token = (sub: string) => "fixture." + Buffer.from(JSON.stringify({ sub })).toString("base64url") + ".local";
  assert.equal(sessionOwner(token(owner)), owner);
  for (const bad of [null, "", "broken", token("../"), token("null")]) assert.equal(sessionOwner(bad), null);
});
it("rejects oversized responses and wrong byte ranges before writing a resumed download", () => {
  const end = PART_BYTES + 9;
  const total = end + 1;
  const range = "bytes " + PART_BYTES + "-" + end + "/" + total;
  assert.equal(validRange(206, range, PART_BYTES, end, total), true);
  assert.equal(validRange(206, range, PART_BYTES, end, total + 1), false);
  assert.equal(validRange(206, null, PART_BYTES, end, total), false);
  assert.equal(validRange(200, null, PART_BYTES, end, total), false);
  assert.equal(validRange(200, null, 0, end, total), false);
  assert.equal(validRange(200, null, 0, 4, 5), true);
  assert.equal(validRange(403, null, 0, 4, 5), false);
});
it("only offers known renditions and converts SRT to a WebVTT subtitle track", () => {
  assert.deepEqual(["360p", "480p", "720p", "1080p", "auto", "constructor"].filter(isQuality), ["360p", "480p", "720p", "1080p"]);
  assert.equal(asVtt("\uFEFF1\r\n00:00:00,500 --> 00:00:02,000\r\nမင်္ဂလာပါ"), "WEBVTT\n\n1\n00:00:00.500 --> 00:00:02.000\nမင်္ဂလာပါ\n");
  assert.equal(asVtt("<html>not a subtitle</html>"), null);
});

it("turns a locked playlist into the pieces to fetch and one that plays them from the device", () => {
  const iv = "0123456789abcdef0123456789abcdef";
  const key = '#EXT-X-KEY:METHOD=AES-128,URI="lock.key",IV=0x' + iv;
  const sent = ["#EXTM3U", "#EXT-X-TARGETDURATION:6", key, "#EXTINF:6.0,", "segment_000.ts",
    "#EXTINF:4.5,", "segment_001.ts", "#EXT-X-ENDLIST", ""].join("\n");
  assert.deepEqual(parsePlaylist(sent), {
    names: ["segment_000.ts", "segment_001.ts"],
    iv,
    playlist: ["#EXTM3U", "#EXT-X-TARGETDURATION:6", "#EXTINF:6.0,", "0.ts", "#EXTINF:4.5,", "1.ts", "#EXT-X-ENDLIST", ""].join("\n"),
  });
  // Unlocked, unfinished, pointing elsewhere, or something that is not a playlist.
  for (const bad of [sent.replace(key + "\n", ""), sent.replace("#EXT-X-ENDLIST", ""),
    sent.replace("segment_001.ts", "https://other.example/x.ts"), sent.replace("segment_001.ts", "../x.ts"), "<html>"]) {
    assert.equal(parsePlaylist(bad), null);
  }
});

it("answers the player from saved pieces, once per request and never after an abort", async () => {
  const Loader = createLocalLoader(async (url) => {
    if (url === "missing") throw new Error("gone");
    return new ArrayBuffer(5);
  });
  const ask = (url: string, abort = false) => new Promise<string>((resolve) => {
    const loader = new Loader({} as never);
    const seen: string[] = [];
    loader.load({ url } as never, {} as never, {
      onSuccess: (reply, stats) => seen.push("ok " + (reply.data as ArrayBuffer).byteLength + "/" + stats.loaded),
      onError: () => seen.push("error"),
      onTimeout: () => seen.push("timeout"),
      onAbort: () => seen.push("aborted"),
    });
    if (abort) loader.abort();
    setImmediate(() => resolve(seen.join(",")));
  });
  assert.equal(await ask("0.ts"), "ok 5/5");
  assert.equal(await ask("missing"), "error");
  assert.equal(await ask("0.ts", true), "aborted");
});
