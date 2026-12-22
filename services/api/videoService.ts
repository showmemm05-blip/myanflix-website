import { apiClient, API_ORIGIN } from "./apiClient";

export const videoService = {
  /**
   * Resolves the HLS master playlist URL for a movie — throws if not purchased or not ready yet.
   * With `lock`, the video pieces come locked and `key` opens them.
   */
  async getStreamInfo(movieId: string, lock: boolean): Promise<{ playlistUrl: string; key?: string }> {
    const { playlistUrl, key } = await apiClient.get<{ playlistUrl: string; key?: string }>(
      `/videos/${movieId}/stream${lock ? "?lock=1" : ""}`,
    );
    return { playlistUrl: playlistUrl.startsWith("http") ? playlistUrl : `${API_ORIGIN}${playlistUrl}`, key };
  },
};
