import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { it } from "node:test";

const load = createRequire(import.meta.url);
const { PART_BYTES, asVtt, canPlay, sessionOwner, validRange, isQuality } =
  load("./downloads/policy.ts") as typeof import("./downloads/policy");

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
