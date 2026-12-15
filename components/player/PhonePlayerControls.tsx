"use client";

import type { ReactNode, RefObject } from "react";
import Link from "next/link";
import { Dialog } from "@base-ui/react/dialog";
import { Gauge, X } from "lucide-react";
import { EpisodeRail } from "@/components/player/EpisodeRail";
import { ScrubBar } from "@/components/player/ScrubBar";
import { hudButtonClass, SPEED_OPTIONS, SUBTITLES_OFF, type SubtitleTrackOption } from "@/components/player/PlayerControls";
import type { SubtitleStyleSettings } from "@/components/player/SubtitleOverlay";
import {
  BackChevronIcon, EpisodesIcon, ExitFullscreenIcon, FullscreenIcon, GearIcon, MutedIcon,
  NextEpisodeIcon, SelectedTick, SubtitlesIcon, VolumeIcon,
} from "@/components/player/player-icons";
import { useLanguage } from "@/lib/context/language-context";
import { formatTimecode } from "@/lib/format";
import { useSection } from "@/lib/i18n/sections/define";
import { playText } from "@/lib/i18n/sections/play";
import { cn } from "@/lib/utils";
import styles from "./player.module.css";

export type PhonePlayerPanel = "speed" | "quality" | "subtitles" | "episodes";

type SeekProps = Pick<React.ComponentProps<typeof ScrubBar>, "currentTime" | "duration" | "bufferedRanges" | "markers" | "onSeek" | "onScrubbingChange">;

export function PhonePlayerControls({ visible, playable, fullscreen, backHref, onBack, title, subtitle, muted, onToggleMute, onToggleFullscreen,
  onExit, onPanel, hasSubtitles, hasEpisodes, speed, quality, subtitleTag, onNextEpisode, seek }: {
  visible: boolean;
  playable: boolean;
  fullscreen: boolean;
  backHref: string;
  onBack?: () => void;
  title: string;
  subtitle: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onExit: () => void;
  onPanel: (panel: PhonePlayerPanel) => void;
  hasSubtitles: boolean;
  hasEpisodes: boolean;
  speed: number;
  quality: string;
  subtitleTag?: string;
  onNextEpisode?: () => void;
  seek: SeekProps;
}) {
  const { t } = useLanguage();
  const labels = t.player.controls;
  const copy = useSection(playText);
  const rateTag = speed !== 1 ? `${speed}x` : undefined;
  const qualityTag = quality !== "Auto" ? quality : undefined;

  function icon(label: string, onClick: () => void, glyph: ReactNode, tag?: string, showLabel = false) {
    return (
      <button type="button" onClick={onClick} aria-label={tag ? `${label}, ${tag}` : label}
        className={cn(hudButtonClass(), "pointer-events-auto relative", showLabel && "w-auto gap-1.5 px-2.5 text-sm font-bold")}>
        {glyph}
        {showLabel && <span>{label}</span>}
        {tag && <span className={cn("rounded bg-crimson px-0.5 text-[9px] leading-[14px] font-black nums", !showLabel && "absolute top-0.5 right-0")}>{tag}</span>}
      </button>
    );
  }

  const settings = icon(labels.speedAndQuality, () => onPanel("speed"), <GearIcon size={22} />, qualityTag ?? rateTag);
  const subtitles = hasSubtitles ? icon(labels.subtitles, () => onPanel("subtitles"), <SubtitlesIcon size={22} />, subtitleTag, fullscreen) : null;
  const episodes = hasEpisodes ? icon(t.player.episodes.title, () => onPanel("episodes"), <EpisodesIcon size={22} />, undefined, fullscreen) : null;
  const mute = icon(muted ? labels.unmute : labels.mute, onToggleMute, muted ? <MutedIcon size={22} /> : <VolumeIcon size={22} />);
  const expand = icon(fullscreen ? copy.phoneExitFullscreen : copy.phoneFullscreen, onToggleFullscreen,
    fullscreen ? <ExitFullscreenIcon size={20} /> : <FullscreenIcon size={20} />);

  return (
    <div inert={!visible} className={cn("pointer-events-none absolute inset-0 transition-opacity duration-200", !visible && "opacity-0")}>
      <div className={cn("absolute top-1 right-1 left-1 flex min-w-0 items-center gap-1", fullscreen && styles.phoneFullscreenTop)}>
        <Link href={backHref} onClick={(event) => { onExit(); if (onBack) { event.preventDefault(); onBack(); } }} aria-label={t.common.back} className={cn(hudButtonClass(), "pointer-events-auto")}>
          <BackChevronIcon size={24} />
        </Link>
        {fullscreen ? <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-extrabold">{title}</p>
          {subtitle && <p className="truncate text-xs font-semibold text-fg-body">{subtitle}</p>}
        </div> : <span className="flex-1" />}
        {playable && (fullscreen ? mute : <div className="flex items-center">{episodes}{subtitles}{settings}{mute}</div>)}
      </div>
      {playable && (
        <div className={cn("absolute right-1 bottom-1 left-3.5", fullscreen && styles.phoneFullscreenBottom)}>
          <div className="flex min-h-11 items-center gap-2.5">
            <span className="shrink-0 text-xs font-extrabold nums">{formatTimecode(seek.currentTime)}</span>
            <div className="pointer-events-auto min-w-8 flex-1"><ScrubBar {...seek} /></div>
            <span className="shrink-0 text-xs font-semibold text-fg-body nums">{formatTimecode(seek.duration)}</span>
            {!fullscreen && expand}
          </div>
          {fullscreen && (
            <div className="flex flex-wrap items-center justify-between">
              <div className="flex flex-wrap">
                {icon(labels.playbackSpeed, () => onPanel("speed"), <Gauge size={20} aria-hidden />, rateTag, true)}
                {icon(labels.quality, () => onPanel("quality"), <GearIcon size={20} />, qualityTag, true)}
                {subtitles}
              </div>
              <div className="ml-auto flex flex-wrap items-center">
                {episodes}
                {onNextEpisode && icon(labels.nextEpisode, onNextEpisode, <NextEpisodeIcon size={20} />, undefined, true)}
                {expand}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function PhonePlayerSheet({ panel, onChange, fullscreen, container, speed, setSpeed, quality, qualities, setQuality,
  tracks, track, setTrack, subtitleStyle, setSubtitleStyle, seriesId, episodeId, onUpgrade }: {
  panel: PhonePlayerPanel | null;
  onChange: (panel: PhonePlayerPanel | null) => void;
  fullscreen: boolean;
  container: RefObject<HTMLElement | null>;
  speed: number;
  setSpeed: (speed: number) => void;
  quality: string;
  qualities: string[];
  setQuality: (quality: string) => void;
  tracks: SubtitleTrackOption[];
  track: number;
  setTrack: (track: number) => void;
  subtitleStyle: SubtitleStyleSettings;
  setSubtitleStyle: (style: SubtitleStyleSettings) => void;
  seriesId?: string | null;
  episodeId: string;
  onUpgrade?: () => void;
}) {
  const { t } = useLanguage();
  const copy = useSection(playText);
  const labels = t.player.controls;
  const tabs = [
    { key: "speed", label: labels.playbackSpeed },
    { key: "quality", label: labels.quality },
    ...(tracks.length ? [{ key: "subtitles" as const, label: labels.subtitles }] : []),
  ] as const;
  const episodePanel = panel === "episodes";
  const option = (key: string | number, label: string, selected: boolean, onClick: () => void) => (
    <button type="button" key={key} aria-pressed={selected} onClick={onClick}
      className={cn("flex min-h-11 w-full items-center justify-between gap-2 rounded-[12px] px-3 text-left text-sm font-bold",
        selected ? "bg-tonal-soft text-fg" : "text-fg-body hover:bg-tonal-faint")}>
      {label}{selected && <SelectedTick />}
    </button>
  );

  return (
    <Dialog.Root open={panel !== null} onOpenChange={(open) => { if (!open) onChange(null); }}>
      <Dialog.Portal container={fullscreen ? container : undefined}>
        <Dialog.Backdrop className="fixed inset-0 z-[80] bg-overlay data-open:animate-in data-open:fade-in-0" />
        <Dialog.Popup className={cn(
          "fixed z-[81] flex flex-col overflow-hidden bg-popover text-fg shadow-e3 outline-none",
          fullscreen ? "inset-y-0 right-0 w-[min(365px,88vw)] data-open:animate-in data-open:slide-in-from-right"
            : "inset-x-0 bottom-0 max-h-[80dvh] min-h-[min(320px,80dvh)] rounded-t-[20px] data-open:animate-in data-open:slide-in-from-bottom",
        )}>
          {!fullscreen && <span aria-hidden className="mx-auto mt-2 mb-1 h-1 w-9 shrink-0 rounded-full bg-tonal-hover" />}
          <Dialog.Title className="sr-only">{episodePanel ? t.player.episodes.title : copy.playerSettings}</Dialog.Title>
          {episodePanel && seriesId ? (
            <div className="h-[min(520px,72dvh)] min-h-0 flex-1">
              <EpisodeRail seriesId={seriesId} currentEpisodeId={episodeId} onClose={() => onChange(null)} />
            </div>
          ) : (
            <>
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-hairline px-4">
                <div className="flex flex-wrap gap-x-4">
                  {tabs.map(({ key, label }) => (
                    <button type="button" key={key} aria-pressed={panel === key} onClick={() => onChange(key)}
                      className={cn("min-h-11 border-b-[3px] px-0.5 text-sm font-bold",
                        panel === key ? "border-crimson text-fg" : "border-transparent text-fg-muted")}>{label}</button>
                  ))}
                </div>
                <Dialog.Close aria-label={t.common.close} className="grid size-9 shrink-0 place-items-center rounded-full bg-tonal-soft"><X size={18} aria-hidden /></Dialog.Close>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
                {panel === "speed" && (
                  <div className="mt-1 grid grid-cols-3 gap-2">
                    {SPEED_OPTIONS.map((rate) => (
                      <button key={rate} type="button" aria-pressed={speed === rate} onClick={() => setSpeed(rate)}
                        className={cn("min-h-12 rounded-[12px] text-base font-extrabold nums", speed === rate ? "bg-play text-ink" : "bg-raised")}>{rate}x</button>
                    ))}
                  </div>
                )}
                {panel === "quality" && (
                  <>
                    {qualities.map((value) => option(value, value === "Auto" ? copy.qualityAuto : value, quality === value, () => setQuality(value)))}
                    {onUpgrade && <button type="button" onClick={onUpgrade} className="mt-2 w-full rounded-xl bg-gold/10 px-3 py-2.5 text-left text-sm font-bold text-gold">
                      {copy.upgradeQuality}
                    </button>}
                  </>
                )}
                {panel === "subtitles" && (
                  <>
                    {option(SUBTITLES_OFF, labels.subtitlesOff, track === SUBTITLES_OFF, () => setTrack(SUBTITLES_OFF))}
                    {tracks.map((entry) => option(entry.id, entry.label, track === entry.id, () => setTrack(entry.id)))}
                    {track !== SUBTITLES_OFF && (
                      <div className="mt-2 space-y-2 border-t border-hairline pt-2">
                        <div className="text-sm font-bold">{labels.subtitleSize}</div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {([{ size: "small", label: labels.subtitleSizeSmall }, { size: "medium", label: labels.subtitleSizeMedium },
                            { size: "large", label: labels.subtitleSizeLarge }] as const).map(({ size, label }) =>
                            option(size, label, subtitleStyle.size === size, () => setSubtitleStyle({ ...subtitleStyle, size })))}
                        </div>
                        <div className="text-sm font-bold">{labels.subtitleBackground}</div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {option("on", labels.subtitleBackgroundOn, subtitleStyle.background, () => setSubtitleStyle({ ...subtitleStyle, background: true }))}
                          {option("off", labels.subtitleBackgroundOff, !subtitleStyle.background, () => setSubtitleStyle({ ...subtitleStyle, background: false }))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
