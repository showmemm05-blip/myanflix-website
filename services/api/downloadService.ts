import { apiClient, REQUEST_TIMEOUT_MS } from "./apiClient";
import type { Quality } from "@/lib/downloads/policy";

type Grant = { expiresAt: string } & (
  | { state: "preparing"; preparation?: { phase: string; percent?: number } }
  | { state: "ready"; lockedUrl: string; lockKey: string; version: string; bytes: number }
);
type PieceGrant = { url: string; key: string; version: string; expiresAt: string };
export type Caption = { label: string; language: string; url: string };
interface Options {
  qualities: { label: string }[];
  subtitles: Caption[];
}
interface Slots {
  items: { movieId: string; deviceId: string; movie: { title: string }; createdAt:string }[];
  limit: number;
}

export const downloadService = {
  options(movieId: string, signal: AbortSignal) {
    return apiClient.get<Options>("/videos/" + encodeURIComponent(movieId) + "/stream", { signal });
  },
  slots(signal: AbortSignal) {
    return apiClient.get<Slots>("/downloads/me", { signal });
  },
  /** A locked stream link and its key, for saving the video piece by piece. */
  grant(movieId: string, deviceId: string, quality: Quality, signal: AbortSignal) {
    return apiClient.post<PieceGrant>("/downloads/" + encodeURIComponent(movieId) + "/grant?lock=1", { deviceId, quality }, {
      signal, timeout: REQUEST_TIMEOUT_MS,
    });
  },
  /** How big each quality is. */
  sizes(movieId: string, signal: AbortSignal) {
    return apiClient.get<{ qualities: { quality: string; bytes: number }[] }>(
      "/downloads/" + encodeURIComponent(movieId) + "/options", { signal });
  },
  /** An MP4 the server builds first: only for browsers that cannot play pieces. */
  prepare(movieId: string, deviceId: string, quality: Quality, signal: AbortSignal) {
    return apiClient.post<Grant>("/downloads/" + encodeURIComponent(movieId), { deviceId, quality }, {
      signal, timeout: REQUEST_TIMEOUT_MS,
    });
  },
  release(movieId: string, deviceId: string) {
    return apiClient.delete("/downloads/" + encodeURIComponent(movieId) + "/" + encodeURIComponent(deviceId), {
      timeout: REQUEST_TIMEOUT_MS,
    });
  },
};
