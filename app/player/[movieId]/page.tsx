"use client";

import { use } from "react";
import { VideoPlayer } from "@/components/player/VideoPlayer";

export default function PlayerPage({ params }: { params: Promise<{ movieId: string }> }) {
  const { movieId } = use(params);
  return <VideoPlayer key={movieId} movieId={movieId} />;
}
