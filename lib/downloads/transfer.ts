import { ApiError, API_ORIGIN } from "@/services/api/apiClient";
import { downloadService } from "@/services/api/downloadService";
import { openLock } from "./lock";
import { asVtt, parsePlaylist, PART_BYTES, validRange } from "./policy";
import { currentOwner, rememberExpiry } from "./session";
import { eraseParts, writePart, writePiece, type DownloadItem, type DownloadError } from "./storage";

// Well above the biggest piece the server makes.
const PIECE_LIMIT = 64 * 1024 * 1024;
// A whole piece has to arrive in this time, even on a slow connection.
const PIECE_TIMEOUT_MS = 3 * 60_000;

export class TransferError extends Error {
  constructor(readonly reason: DownloadError) { super(reason); }
}
export function failure(error: unknown): DownloadError {
  if (error instanceof TransferError) return error.reason;
  if (error instanceof DOMException && error.name === "QuotaExceededError") return "storage";
  if (error instanceof ApiError) {
    if (error.status === 403) return "premium";
    if (error.status === 409) return "limit";
    if (error.status === 404) return "unavailable";
    if (error.status === 0) return "network";
  }
  return error instanceof TypeError || (error instanceof DOMException && error.name === "TimeoutError") ? "network" : "failed";
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}

async function media(url: string, signal: AbortSignal, range?: string, timeout = 60_000) {
  const target = new URL(url, API_ORIGIN);
  const trusted = target.hostname === new URL(API_ORIGIN).hostname || target.origin === location.origin;
  if (!trusted || target.username || target.password ||
      (target.protocol !== "https:" && !(target.protocol === "http:" && location.protocol === "http:"))) {
    throw new TransferError("unavailable");
  }
  return fetch(target, {
    credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", redirect: "error",
    headers: range ? { Range: range } : undefined,
    signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
  });
}

// Never trust a server ignoring Range or lying about Content-Length to stay
// within the memory budget. Stop reading as soon as the limit is crossed.
async function bounded(response: Response, limit: number) {
  const reader = response.body?.getReader();
  if (!reader) throw new TransferError("network");
  const bytes = new Uint8Array(limit);
  let offset = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (offset + value.length > limit) throw new TransferError("failed");
      bytes.set(value, offset);
      offset += value.length;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return offset === limit ? bytes.buffer : bytes.buffer.slice(0, offset);
}

// As bounded(), for a size not known ahead: memory grows with what arrives.
async function whole(response: Response, limit: number) {
  const reader = response.body?.getReader();
  if (!reader) throw new TransferError("network");
  const chunks: BlobPart[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) throw new TransferError("failed");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return new Blob(chunks).arrayBuffer();
}

const fromHex = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16));

// Keep one small raster thumbnail, never the source URL or full poster.
export async function thumbnail(url: string | null) {
  if (!url) return null;
  try {
    const res = await media(url, AbortSignal.timeout(3500));
    if (!res.ok || !/^image\/(jpeg|png|webp|avif)\b/i.test(res.headers.get("content-type") ?? "")) {
      await res.body?.cancel();
      return null;
    }
    const image = await createImageBitmap(new Blob([await bounded(res, 2 * 1024 * 1024)]), { resizeWidth: 128 });
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 128;
      canvas.height = 184;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
      const width = image.width * scale, height = image.height * scale;
      ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
      return canvas.toDataURL("image/jpeg", 0.78);
    } finally { image.close(); }
  } catch { return null; }
}

async function captions(item: DownloadItem, signal: AbortSignal) {
  const { subtitles } = await downloadService.options(item.id, signal);
  const result = [];
  for (const track of subtitles.slice(0, 8)) {
    try {
      const response = await media(track.url, signal);
      if (!response.ok) { await response.body?.cancel(); continue; }
      const vtt = asVtt(new TextDecoder().decode(await bounded(response, 2 * 1024 * 1024)));
      if (vtt) result.push({ language: track.language, label: track.label, vtt });
    } catch {
      signal.throwIfAborted();
    }
  }
  item.captions = result;
  item.missingCaptions = result.length !== subtitles.length;
}

export type Progress = { id: string; stage: "preparing" | "downloading"; percent?: number };

interface Job {
  item: DownloadItem;
  signal: AbortSignal;
  check: () => void;
  checkpoint: () => Promise<void>;
  progress: (state: Progress) => void;
}

async function assertRoom(left: number, files: number) {
  const { quota, usage } = await navigator.storage.estimate();
  if (quota != null && usage != null && quota - usage < left + files * 28) throw new TransferError("storage");
}

// Saves the video's own pieces, which are ready on the server: nothing to
// prepare. Returns when the account's Premium ends.
async function savePieces({ item, signal, check, checkpoint, progress }: Job) {
  // A fresh link and what it points at. Links expire; the pieces only change
  // when the title's video is replaced, which changes `version`.
  const open = async () => {
    check();
    const grant = await downloadService.grant(item.id, item.deviceId, item.quality, signal);
    check();
    if (!(Date.parse(grant.expiresAt) > Date.now())) throw new TransferError("premium");
    rememberExpiry(item.owner, grant.expiresAt);
    if (!/^[a-f0-9]{16}$/.test(grant.version) || !/^[a-f0-9]{32}$/.test(grant.key ?? "")) throw new TransferError("failed");
    const response = await media(grant.url, signal);
    if (!response.ok) { await response.body?.cancel(); throw new TransferError("network"); }
    const stream = parsePlaylist(new TextDecoder().decode(await whole(response, 2 * 1024 * 1024)));
    if (!stream) throw new TransferError("failed");
    const key = await crypto.subtle.importKey("raw", fromHex(grant.key), "AES-CBC", false, ["decrypt"]);
    return { ...stream, key, iv: fromHex(stream.iv), source: new URL(grant.url, API_ORIGIN), version: grant.version, expiresAt: grant.expiresAt };
  };
  let link = await open();
  if (item.version !== link.version) {
    const { qualities } = await downloadService.sizes(item.id, signal);
    const size = qualities.find((q) => q.quality === item.quality)?.bytes;
    if (!size) throw new TransferError("unavailable");
    if (item.version) await eraseParts(item);
    item.version = link.version;
    item.bytes = size;
    item.written = 0;
    item.pieces = [];
    item.playlist = link.playlist;
    await checkpoint();
  }
  const pieces = item.pieces!;
  await assertRoom(Math.max(0, item.bytes - item.written), link.names.length - pieces.length);
  progress({ id: item.id, stage: "downloading" });
  let retries = 0;
  while (pieces.length < link.names.length) {
    check();
    let bytes: ArrayBuffer;
    try {
      const response = await media(new URL(link.names[pieces.length], link.source).href, signal, undefined, PIECE_TIMEOUT_MS);
      if (!response.ok) { await response.body?.cancel(); throw new TransferError("network"); }
      bytes = await crypto.subtle.decrypt({ name: "AES-CBC", iv: link.iv }, link.key, await whole(response, PIECE_LIMIT));
    } catch (error) {
      check();
      if (failure(error) !== "network" || ++retries > 2 || !navigator.onLine) throw error;
      await wait(1000 * retries, signal);
      link = await open();
      if (link.version !== item.version) throw new TransferError("failed");
      continue;
    }
    retries = 0;
    check();
    await writePiece(item, bytes);
    pieces.push(bytes.byteLength);
    item.written += bytes.byteLength;
    item.bytes = Math.max(item.bytes, item.written);
    await checkpoint();
  }
  // The size asked for ahead counted the playlist file too.
  item.bytes = item.written;
  return link.expiresAt;
}

// For browsers that cannot play pieces: an MP4 the server prepares, saved in
// ranges. Returns when the account's Premium ends.
async function saveFile({ item, signal, check, checkpoint, progress }: Job) {
  const deadline = Date.now() + 20 * 60_000;
  const grant = async () => {
    while (true) {
      check();
      const info = await downloadService.prepare(item.id, item.deviceId, item.quality, signal);
      check();
      if (!(Date.parse(info.expiresAt) > Date.now())) throw new TransferError("premium");
      rememberExpiry(item.owner, info.expiresAt);
      if (info.state === "ready") {
        if (!Number.isSafeInteger(info.bytes) || info.bytes <= 0 || !/^[a-f0-9]{64}$/.test(info.version)) throw new TransferError("failed");
        return info;
      }
      if (Date.now() > deadline) throw new TransferError("failed");
      progress({ id: item.id, stage: "preparing", percent: info.preparation?.percent });
      await wait(4000, signal);
    }
  };
  let info = await grant();
  if (item.version !== info.version || item.bytes !== info.bytes) {
    if (item.version) await eraseParts(item);
    item.version = info.version;
    item.bytes = info.bytes;
    item.written = 0;
    await checkpoint();
  }
  const left = info.bytes - item.written;
  await assertRoom(left, Math.ceil(left / PART_BYTES));
  const unlock = await openLock(info.lockKey);
  const initialOffset = item.written;
  let retries = 0;
  while (item.written < item.bytes) {
    check();
    const start = item.written;
    const end = Math.min(item.bytes, start + PART_BYTES) - 1;
    if (!start || retries || start === initialOffset) progress({ id: item.id, stage: "downloading" });
    let bytes: ArrayBuffer;
    try {
      const response = await media(info.lockedUrl, signal, "bytes=" + start + "-" + end);
      if (!validRange(response.status, response.headers.get("content-range"), start, end, item.bytes)) {
        await response.body?.cancel();
        throw new TransferError(response.ok ? "failed" : "network");
      }
      bytes = await bounded(response, end - start + 1);
      if (bytes.byteLength !== end - start + 1) throw new TransferError("network");
    } catch (error) {
      check();
      if (failure(error) !== "network" || ++retries > 2 || !navigator.onLine) throw error;
      await wait(1000 * retries, signal);
      info = await grant();
      if (info.version !== item.version || info.bytes !== item.bytes) throw new TransferError("failed");
      continue;
    }
    retries = 0;
    check();
    await writePart(item, await unlock(bytes, start));
    item.written += bytes.byteLength;
    await checkpoint();
  }
  return info.expiresAt;
}

export async function transfer(
  item: DownloadItem, signal: AbortSignal,
  checkpoint: () => Promise<void>, progress: (state: Progress) => void,
) {
  const check = () => {
    signal.throwIfAborted();
    if (currentOwner() !== item.owner) throw new DOMException("Signed out", "AbortError");
  };
  progress({ id: item.id, stage: "preparing" });
  const job = { item, signal, check, checkpoint, progress };
  const expiresAt = item.pieces ? await savePieces(job) : await saveFile(job);
  check();
  // Chromium does not expose the MP4's embedded mov_text tracks consistently.
  try { await captions(item, signal); } catch { item.missingCaptions = true; }
  check();
  if (!(Date.parse(expiresAt) > Date.now())) throw new TransferError("premium");
  item.state = "ready";
  await checkpoint();
}
