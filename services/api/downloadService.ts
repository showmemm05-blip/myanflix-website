import { apiClient, REQUEST_TIMEOUT_MS } from "./apiClient";
import type { Quality } from "@/lib/downloads/policy";

type Grant = { expiresAt: string } & (
  | { state: "preparing"; preparation?: { phase: string; percent?: number } }
  | { state: "ready"; url: string; version: string; bytes: number }
);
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
