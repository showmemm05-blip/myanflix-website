import { createLocalLoader, type LoaderClass } from "./localHls";
import { canPlay, PART_BYTES } from "./policy";
import { currentOwner, savedExpiry } from "./session";
import { readPart, readPiece, type DownloadItem } from "./storage";

export interface LocalSource {
  item: DownloadItem;
  url: string;
  /** Set for a title saved as pieces: the player library reads them through it. */
  loader?: LoaderClass;
  close: () => void;
}

// Each playback has a fresh, in-memory capability. The worker only routes
// requests back to the requesting tab. A copied URL cannot open the file.
export function openPlayback(item: DownloadItem): LocalSource {
  const url = "/downloads/media/" + crypto.randomUUID();
  let open = true;
  const allowed = () => open && canPlay(currentOwner(), item, savedExpiry(item.owner), Date.now());
  if (item.pieces?.length) {
    // Read by this tab itself, so no worker is involved.
    if (!allowed()) throw new Error("Unavailable");
    const base = location.origin + url + "/";
    const read = async (asked: string) => {
      const name = asked.startsWith(base) ? asked.slice(base.length) : "";
      const index = /^(\d+)\.ts$/.exec(name)?.[1];
      if (!allowed() || (name !== "index.m3u8" && index === undefined)) throw new Error("Unavailable");
      const data = index === undefined ? item.playlist! : await readPiece(item, Number(index));
      if (!allowed()) throw new Error("Unavailable");
      return data;
    };
    return { url: base + "index.m3u8", item, loader: createLocalLoader(read), close: () => { open = false; } };
  }
  if (!navigator.serviceWorker.controller || !allowed()) throw new Error("Unavailable");

  async function respond(event: MessageEvent) {
    const port = event.ports[0];
    const { type, path, offset } = event.data ?? {};
    if (!port || type !== "myanflix-part" || path !== url) return;
    try {
      if (!allowed()) return port.postMessage(null);
      if (offset === null) return port.postMessage({ size: item.bytes, part: PART_BYTES });
      const bytes = await readPart(item, offset);
      if (!allowed()) return port.postMessage(null);
      port.postMessage(bytes, [bytes]);
    } catch {
      port.postMessage(null);
    } finally { port.close(); }
  }
  navigator.serviceWorker.addEventListener("message", respond);
  return { url, item, close: () => {
    open = false;
    navigator.serviceWorker.removeEventListener("message", respond);
  } };
}

export function attachCaptions(video: HTMLVideoElement, item: DownloadItem) {
  const elements = (item.captions ?? []).map((caption) => {
    const track = document.createElement("track");
    track.kind = "subtitles";
    track.label = caption.label;
    track.srclang = caption.language;
    track.src = URL.createObjectURL(new Blob([caption.vtt], { type: "text/vtt" }));
    video.append(track);
    return track;
  });
  return () => {
    for (const track of elements) {
      URL.revokeObjectURL(track.src);
      track.remove();
    }
  };
}
