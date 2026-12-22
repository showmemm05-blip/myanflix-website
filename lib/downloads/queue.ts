import type { Movie } from "@/types/movie";
import { downloadService } from "@/services/api/downloadService";
import { type Quality, UUID } from "./policy";
import { prepareShell } from "./shell";
import { currentOwner } from "./session";
import { deleteItem, eraseParts, getItem, installation, listItems, putItem, supported, type DownloadItem } from "./storage";
import { failure, thumbnail, transfer, type Progress } from "./transfer";

const events = new EventTarget();
let channel: BroadcastChannel | undefined;
let active: { id: string; controller: AbortController } | undefined;
type Update = { stop?: string; progress?: Progress; finished?: string; written?: number };
let latest: Progress | undefined;

function receive(message: Update) {
  if (message.progress) latest = message.progress;
  if (latest && (latest.id === message.finished || latest.id === message.stop)) latest = undefined;
  if (active && message.stop === active.id) active.controller.abort();
  events.dispatchEvent(new CustomEvent("change", { detail: message }));
}
function broadcast(message: Update = {}) {
  receive(message);
  channel?.postMessage(message);
}
export function subscribe(listener: (message: Update) => void) {
  const handle = (event: Event) => listener((event as CustomEvent<Update>).detail);
  events.addEventListener("change", handle);
  if (latest) listener({ progress: latest });
  return () => events.removeEventListener("change", handle);
}

// Only metadata commits take this lock. Pause and remove never wait for a
// network transfer, and a late disk write cannot resurrect a cancelled item.
function edit<T>(run: () => Promise<T>) {
  return navigator.locks.request("myanflix-library", run);
}

export async function enqueue(owner: string, movie: Movie, quality: Quality) {
  if (!UUID.test(movie.id) || currentOwner() !== owner) throw new Error();
  void navigator.storage.persist?.().catch(() => false);
  const [, posterUrl, { default: Hls }] = await Promise.all([
    prepareShell(), thumbnail(movie.posterUrl ?? movie.coverUrl),
    // Loaded here so pages that only resume downloads do not carry the player.
    import("hls.js"),
  ]);
  const deviceId = await installation();
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await edit(async () => {
    if (currentOwner() !== owner || await getItem(owner, movie.id)) return;
    localStorage.setItem("myanflix-has-downloads", "1");
    await putItem({
      owner, id: movie.id, key, deviceId, quality, created: Date.now(), written: 0, bytes: 0, state: "queued",
      movie: { ...movie, actors: [], categories: [], posterUrl, coverUrl: null },
      // Saved piece by piece, with no wait, wherever pieces can be played back.
      ...(Hls.isSupported() && { pieces: [] }),
    });
  });
  broadcast();
  run(owner);
}

export async function change(item: DownloadItem, state: "queued" | "paused" | "removing") {
  await edit(async () => {
    const current = await getItem(item.owner, item.id);
    if (currentOwner() !== item.owner || !current || current.created !== item.created ||
        current.state === "removing" || (current.state === "ready" && state !== "removing")) return;
    await putItem({ ...current, state, error: undefined });
  });
  broadcast({ stop: state === "queued" ? undefined : item.id });
  run(item.owner);
}

async function release(item: DownloadItem) {
  if (currentOwner() !== item.owner || !navigator.onLine) return false;
  try {
    await downloadService.release(item.id, item.deviceId);
    return true;
  } catch {
    return false;
  }
}

async function processItem(item: DownloadItem) {
  const controller = new AbortController();
  active = { id: item.id, controller };
  const checkpoint = async () => {
    await edit(async () => {
      const current = await getItem(item.owner, item.id);
      if (current?.state !== "queued" || current.created !== item.created || currentOwner() !== item.owner) {
        controller.abort();
        return;
      }
      await putItem(item);
    });
    controller.signal.throwIfAborted();
    if (item.state === "queued" && item.written && item.written < item.bytes) {
      broadcast({ progress: { id: item.id, stage: "downloading" }, written: item.written });
    } else {
      broadcast();
    }
  };
  try {
    await transfer(item, controller.signal, checkpoint, (progress) => broadcast({ progress }));
  } catch (error) {
    if (controller.signal.aborted || currentOwner() !== item.owner || !navigator.onLine) return;
    item.state = "failed";
    item.error = failure(error);
    // A failed preparation may already have consumed a server slot.
    if (item.error !== "limit") await release(item);
    if (!controller.signal.aborted) await checkpoint();
  } finally {
    active = undefined;
    broadcast({ finished: item.id });
  }
}

async function drain(owner: string) {
  const attempted = new Set<string>();
  while (currentOwner() === owner) {
    const items = await listItems(owner);
    const removing = items.find((item) => item.state === "removing" && !attempted.has(item.id));
    if (removing) {
      attempted.add(removing.id);
      await eraseParts(removing);
      localStorage.removeItem("mf-position:" + owner + ":" + removing.id);
      if (await release(removing)) {
        await deleteItem(removing);
        broadcast();
      }
      continue;
    }
    if (!navigator.onLine) return;
    const next = items.filter((item) => item.state === "queued").sort((a, b) => a.created - b.created)[0];
    if (!next) return;
    await processItem(next);
  }
}

function run(owner: string) {
  // A tab closing releases this lock. A waiting tab picks up the last
  // committed offset and requests its own short-lived signed link.
  void navigator.locks.request("myanflix-transfer", () => drain(owner)).catch(() => broadcast());
}

export function startQueue(owner: string) {
  if (!supported()) return;
  channel = new BroadcastChannel("myanflix-downloads-" + owner);
  channel.onmessage = (event) => receive(event.data);
  const resume = () => { if (localStorage.getItem("myanflix-has-downloads")) run(owner); };
  const check = () => { if (currentOwner() !== owner) active?.controller.abort(); };
  window.addEventListener("storage", check);
  window.addEventListener("online", resume);
  resume();
  return () => {
    active?.controller.abort();
    channel?.close();
    channel = undefined;
    latest = undefined;
    window.removeEventListener("storage", check);
    window.removeEventListener("online", resume);
  };
}
