"use client";

import { Music } from "lucide-react";

import { useTopBarOverHero } from "@/components/layout/shell-context";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";

export function MusicView() {
  const m = useSection(mediaText);
  useTopBarOverHero();

  return (
    <section aria-labelledby="h-music"
      className="app-music-hero under-bar relative isolate flex min-h-[clamp(520px,46vw,680px)] items-end overflow-hidden bg-ground px-gutter pb-[clamp(40px,5vw,80px)]">
      <MusicArt />
      <div aria-hidden className="absolute inset-0" style={{ background: "var(--mq-scrim-left)" }} />
      <div aria-hidden className="absolute inset-x-0 top-0 h-[220px]" style={{ background: "var(--mq-scrim-top)" }} />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[46%]" style={{ background: "var(--mq-scrim-bottom)" }} />
      <div className="mq-rise relative max-w-[640px]">
        <span className="grid size-14 place-items-center rounded-full bg-white/12 backdrop-blur-md">
          <Music size={26} aria-hidden />
        </span>
        <h1 id="h-music" className="mt-3.5 text-display text-fg text-balance">{m.musicHeroTitle}</h1>
        <p className="mt-3.5 text-body text-fg-muted">{m.musicHeroBody}</p>
      </div>
    </section>
  );
}

/** The hero art: a vinyl record over an equaliser skyline, in the info blue. */
function MusicArt() {
  const bars = [120, 190, 150, 260, 210, 300, 240, 180, 280, 220, 160, 250, 200, 140, 230, 170, 270, 190, 130, 210];
  return (
    <svg
      aria-hidden
      focusable={false}
      className="absolute inset-0 size-full"
      viewBox="0 0 1440 810"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="1440" height="810" fill="var(--mq-surface)" />
      <rect width="1440" height="810" fill="var(--mq-info)" opacity="0.06" />
      <circle cx="1010" cy="330" r="300" fill="var(--mq-info)" opacity="0.08" />
      <g>
        <circle cx="1010" cy="330" r="230" fill="var(--mq-ground)" />
        {[210, 186, 162, 138, 114].map((r) => (
          <circle key={r} cx="1010" cy="330" r={r} fill="none" stroke="var(--mq-fg)" strokeOpacity="0.06" strokeWidth="2" />
        ))}
        <circle cx="1010" cy="330" r="78" fill="var(--mq-info)" />
        <circle cx="1010" cy="330" r="10" fill="var(--mq-ground)" />
      </g>
      <g fill="var(--mq-info)" fillOpacity="0.18">
        {bars.map((h, i) => (
          <rect key={i} x={i * 74} y={810 - h} width="58" height={h} rx="6" />
        ))}
      </g>
    </svg>
  );
}
