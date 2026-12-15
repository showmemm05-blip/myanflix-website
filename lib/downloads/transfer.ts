import { ApiError, API_ORIGIN } from "@/services/api/apiClient";
import { downloadService } from "@/services/api/downloadService";
import { asVtt, PART_BYTES, validRange } from "./policy";
import { currentOwner, rememberExpiry } from "./session";
import { eraseParts, writePart, type DownloadItem, type DownloadError } from "./storage";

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

async function media(url: string, signal: AbortSignal, range?: string) {
  const target = new URL(url, API_ORIGIN);
  const trusted = target.hostname === new URL(API_ORIGIN).hostname || target.origin === location.origin;
  if (!trusted || target.username || target.password ||
      (target.protocol !== "https:" && !(target.protocol === "http:" && location.protocol === "http:"))) {
    throw new TransferError("unavailable");
  }
  return fetch(target, {
    credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", redirect: "error",
    headers: range ? { Range: range } : undefined,
    signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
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

export async function transfer(
  item: DownloadItem, signal: AbortSignal,
  checkpoint: () => Promise<void>, progress: (state: Progress) => void,
) {
  const check = () => {
    signal.throwIfAborted();
    if (currentOwner() !== item.owner) throw new DOMException("Signed out", "AbortError");
  };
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
  progress({ id: item.id, stage: "preparing" });
  let info = await grant();
  if (item.version !== info.version || item.bytes !== info.bytes) {
    if (item.version) await eraseParts(item);
    item.version = info.version;
    item.bytes = info.bytes;
    item.written = 0;
    await checkpoint();
  }
  const { quota, usage } = await navigator.storage.estimate();
  const left = info.bytes - item.written;
  if (quota != null && usage != null && quota - usage < left + Math.ceil(left / PART_BYTES) * 28) {
    throw new TransferError("storage");
  }
  const initialOffset = item.written;
  let retries = 0;
  while (item.written < item.bytes) {
    check();
    const start = item.written;
    const end = Math.min(item.bytes, start + PART_BYTES) - 1;
    if (!start || retries || start === initialOffset) progress({ id: item.id, stage: "downloading" });
    let bytes: ArrayBuffer;
    try {
      const response = await media(info.url, signal, "bytes=" + start + "-" + end);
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
    await writePart(item, bytes);
    item.written += bytes.byteLength;
    await checkpoint();
  }
  check();
  // Chromium does not expose the MP4's embedded mov_text tracks consistently.
  try { await captions(item, signal); } catch { item.missingCaptions = true; }
  check();
  if (!(Date.parse(info.expiresAt) > Date.now())) throw new TransferError("premium");
  item.state = "ready";
  await checkpoint();
}
