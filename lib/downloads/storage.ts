import type { Movie } from "@/types/movie";
import { PART_BYTES, type Quality } from "./policy";

export type DownloadError = "storage" | "network" | "premium" | "limit" | "unavailable" | "failed";
export interface DownloadItem {
  id: string;
  owner: string;
  deviceId: string;
  movie: Movie;
  quality: Quality;
  created: number;
  state: "queued" | "paused" | "ready" | "failed" | "removing";
  error?: DownloadError;
  written: number;
  bytes: number;
  version?: string;
  captions?: { label: string; language: string; vtt: string }[];
  missingCaptions?: boolean;
  key: CryptoKey;
  /**
   * Set on a title saved as the video's own pieces: each saved piece's size.
   * Older downloads are one MP4 and do not have it.
   */
  pieces?: number[];
  /** The playlist those pieces play from. */
  playlist?: string;
}

export function supported() {
  return window.isSecureContext && !!navigator.storage?.getDirectory && !!navigator.serviceWorker &&
    !!navigator.locks && !!window.BroadcastChannel && !!window.FileSystemFileHandle?.prototype.createWritable && !!window.indexedDB && !!window.caches && !!crypto.subtle;
}

let connection: Promise<IDBDatabase> | undefined;
function open() {
  return connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("myanflix-downloads", 1);
    request.onupgradeneeded = () => {
      const items = request.result.createObjectStore("items", { keyPath: ["owner", "id"] });
      items.createIndex("owner", "owner");
      request.result.createObjectStore("device");
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = undefined; };
      resolve(db);
    };
  }).catch((error) => { connection = undefined; throw error; });
}

async function transaction<T>(name: string, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(name, mode);
    const request = run(tx.objectStore(name));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}

export const listItems = (owner: string): Promise<DownloadItem[]> =>
  transaction("items", "readonly", (s) => s.index("owner").getAll(owner));
export const getItem = (owner: string, id: string): Promise<DownloadItem | undefined> =>
  transaction("items", "readonly", (s) => s.get([owner, id]));
export const putItem = (item: DownloadItem) => transaction("items", "readwrite", (s) => s.put(item));
export const deleteItem = (item: DownloadItem) =>
  transaction("items", "readwrite", (s) => s.delete([item.owner, item.id]));

export async function installation() {
  return navigator.locks.request("myanflix-device", async () => {
    const existing = await transaction<string | undefined>("device", "readonly", (s) => s.get("id"));
    if (existing) return existing;
    const id = crypto.randomUUID();
    await transaction("device", "readwrite", (s) => s.put(id, "id"));
    return id;
  });
}

async function folder() {
  return (await navigator.storage.getDirectory()).getDirectoryHandle("myanflix", { create: true });
}

function directory(item: DownloadItem) {
  return [item.owner, item.id].join("-");
}
export async function eraseParts(item: DownloadItem) {
  try {
    await (await folder()).removeEntry(directory(item), { recursive: true });
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "NotFoundError")) throw error;
  }
}

function aad(item: DownloadItem, name: number | string) {
  return new TextEncoder().encode([item.owner, item.id, item.version, name].join("/"));
}

// Each part commits separately. This avoids copying an entire multi-GB movie
// to a temporary file every time a transfer is resumed or checkpointed.
async function seal(item: DownloadItem, name: number | string, bytes: ArrayBuffer) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({
    name: "AES-GCM", iv, additionalData: aad(item, name),
  }, item.key, bytes);
  const dir = await (await folder()).getDirectoryHandle(directory(item), { create: true });
  const file = await dir.getFileHandle(String(name), { create: true });
  const writer = await file.createWritable();
  try {
    await writer.write(new Blob([iv, sealed]));
    await writer.close();
  } catch (error) {
    await writer.abort().catch(() => undefined);
    throw error;
  }
}

async function unseal(item: DownloadItem, name: number | string, length: number) {
  const dir = await (await folder()).getDirectoryHandle(directory(item));
  const file = await (await dir.getFileHandle(String(name))).getFile();
  if (file.size !== length + 28) throw new Error();
  const data = new Uint8Array(await file.arrayBuffer());
  return crypto.subtle.decrypt({
    name: "AES-GCM", iv: data.subarray(0, 12), additionalData: aad(item, name),
  }, item.key, data.subarray(12));
}

/** One MP4 part, named by where it starts. */
export const writePart = (item: DownloadItem, bytes: ArrayBuffer) => seal(item, item.written, bytes);

export async function readPart(item: DownloadItem, offset: number) {
  if (!Number.isSafeInteger(offset) || offset < 0 || offset >= item.bytes || offset % PART_BYTES) throw new Error();
  return unseal(item, offset, Math.min(PART_BYTES, item.bytes - offset));
}

/** The next video piece. Its size goes into `item.pieces` once this returns. */
export const writePiece = (item: DownloadItem, bytes: ArrayBuffer) => seal(item, "p" + item.pieces!.length, bytes);

export async function readPiece(item: DownloadItem, index: number) {
  const length = item.pieces?.[index];
  if (!length) throw new Error();
  return unseal(item, "p" + index, length);
}
