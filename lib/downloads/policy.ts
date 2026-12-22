// Aligned with the cache server's slices. Only one slice is in flight at a time.
export const PART_BYTES = 4 * 1024 * 1024;
export const UUID = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const kbps = { "1080p": 5128, "720p": 2928, "480p": 1528, "360p": 928 };
export type Quality = keyof typeof kbps;
export function isQuality(label: string): label is Quality {
  return Object.hasOwn(kbps, label);
}

// Based on the transcoder defaults. The prepared MP4 supplies the exact size.
export function estimatedBytes(minutes: number, quality: Quality) {
  return minutes * 60 * kbps[quality] * 125;
}

export function sizeLabel(bytes: number) {
  return bytes >= 1e9 ? (bytes / 1e9).toFixed(2) + " GB" : (bytes / 1e6).toFixed(1) + " MB";
}

export function sessionOwner(token: string | null): string | null {
  // Local library selector only. Only the API can grant a download.
  try {
    const payload = token?.split(".")[1];
    if (!payload) return null;
    const { sub } = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof sub === "string" && UUID.test(sub) ? sub : null;
  } catch {
    return null;
  }
}

export function canPlay(owner: string | null, item: { owner: string; state: string; bytes: number; written: number }, expiry: number, now: number) {
  return owner === item.owner && item.state === "ready" && item.bytes > 0 &&
    item.written === item.bytes && Number.isFinite(expiry) && expiry > now;
}

export function validRange(status: number, contentRange: string | null, start: number, end: number, total: number) {
  if (start < 0 || start > end || end >= total) return false;
  return (status === 206 && contentRange === "bytes " + start + "-" + end + "/" + total) ||
    (status === 200 && start === 0 && end === total - 1 && total <= PART_BYTES);
}

/**
 * A locked stream playlist as the server sends it, turned into the pieces to
 * fetch and the playlist to play them from once they are saved unlocked.
 */
export function parsePlaylist(text: string) {
  const names: string[] = [];
  const local: string[] = [];
  let iv: string | undefined;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXT-X-KEY:")) {
      const match = /^#EXT-X-KEY:METHOD=AES-128,URI="lock\.key",IV=0x([0-9a-f]{32})$/.exec(line);
      if (!match || iv) return null;
      iv = match[1];
    } else if (/^#EXT-X-(MAP|BYTERANGE)/.test(line)) {
      return null;
    } else if (line.startsWith("#")) {
      local.push(line);
    } else {
      // Only a plain file next to the playlist: never another path or host.
      if (!/^[\w-]+\.ts$/.test(line)) return null;
      local.push(names.length + ".ts");
      names.push(line);
    }
  }
  if (!iv || !names.length || local[0] !== "#EXTM3U" || !local.includes("#EXT-X-ENDLIST")) return null;
  return { names, iv, playlist: local.join("\n") + "\n" };
}

export function asVtt(raw: string): string | null {
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (text.startsWith("WEBVTT")) return text + "\n";
  if (!/^\d{2}:\d{2}:\d{2}[,.]\d{3}\s+-->/m.test(text)) return null;
  return "WEBVTT\n\n" + text.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2") + "\n";
}
