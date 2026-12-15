"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, CircleCheck, Download, Film, Pause, Play, RotateCw, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageLoader } from "@/components/loading/Spinner";
import { VideoPlayer } from "@/components/player/VideoPlayer";
import { Button } from "@/components/ui/button";
import { Artwork } from "@/components/system/Artwork";
import { Modal } from "@/components/system/Modal";
import { useLanguage } from "@/lib/context/language-context";
import { useAuth } from "@/lib/context/auth-context";
import { useSection } from "@/lib/i18n/sections/define";
import { downloadsText } from "@/lib/i18n/sections/downloads";
import { change, subscribe } from "@/lib/downloads/queue";
import { listItems, supported, type DownloadItem } from "@/lib/downloads/storage";
import { openPlayback, type LocalSource } from "@/lib/downloads/playback";
import { currentOwner, savedExpiry } from "@/lib/downloads/session";
import { sizeLabel } from "@/lib/downloads/policy";
import type { Progress } from "@/lib/downloads/transfer";
import { onTokensChanged } from "@/lib/auth/token-store";
import { cn } from "@/lib/utils";

function useDownloadAccount() {
  const { user, isLoading, sessionUnreachable } = useAuth();
  const [session, setSession] = useState<{ owner: string | null; expiry: number; offline: boolean; available: boolean }>();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      clearTimeout(timer);
      const owner = currentOwner();
      const expiry = owner ? savedExpiry(owner) : 0;
      setSession({ owner, expiry: expiry > Date.now() ? expiry : 0, offline: !navigator.onLine, available: supported() });
      if (expiry > Date.now()) timer = setTimeout(check, Math.min(expiry - Date.now() + 1, 2_000_000_000));
    }
    check();
    const stop = onTokensChanged(check);
    window.addEventListener("myanflix-expiry", check);
    window.addEventListener("storage", check);
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      stop();
      window.removeEventListener("myanflix-expiry", check);
      window.removeEventListener("storage", check);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [user]);
  if (!session || (isLoading && !session.offline && !sessionUnreachable)) return null;
  const verified = user ? user.id === session.owner && user.status === "ACTIVE" : isLoading && (session.offline || sessionUnreachable);
  const expiry = user && !user.isSubscribed ? 0 : session.expiry;
  return { ...session, owner: verified ? session.owner : null, expiry };
}

export function DownloadsView() {
  const session = useDownloadAccount();
  const d = useSection(downloadsText);
  const { t } = useLanguage();
  if (!session) return <PageLoader />;
  if (!session.available || !session.owner) {
    return <AppShell><div className="app-content-width py-10">
      <h1 className="mb-4 text-title">{d.title}</h1>
      {!session.available ? <p>{d.unsupported}</p> : <Link href="/login?next=/downloads" className="mq-link">{d.signIn}</Link>}
      <Link href="/" className="mt-6 block text-sm">{t.common.back}</Link>
    </div></AppShell>;
  }
  return <Library key={session.owner} owner={session.owner} expiry={session.expiry} />;
}

function Library({ owner, expiry }: { owner: string; expiry: number }) {
  const { t } = useLanguage();
  const d = useSection(downloadsText);
  const [items, setItems] = useState<DownloadItem[]>();
  const [progress, setProgress] = useState<Progress>();
  const [source, setSource] = useState<LocalSource>();
  const [confirm, setConfirm] = useState<DownloadItem>();
  const [completedOnly, setCompletedOnly] = useState<boolean>();
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    let revision = 0;
    async function refresh() {
      const current = ++revision;
      try {
        const rows = await listItems(owner);
        if (live && current === revision) setItems(rows.sort((a, b) => b.created - a.created));
      } catch { if (live) setError(d.storage); }
    }
    void refresh();
    const stop = subscribe(({ progress, written }) => {
      if (!progress) {
        void refresh();
        return;
      }
      setProgress(progress);
      // Avoid loading every saved title and all its subtitle tracks on each slice.
      if (written) {
        setItems((rows) => rows?.map((row) => row.id === progress.id && row.state === "queued" ? { ...row, written } : row));
      }
    });
    return () => { live = false; stop(); };
  }, [owner, d.storage]);

  useEffect(() => () => source?.close(), [source]);
  const current = items?.find((item) => item.id === source?.item.id && item.created === source.item.created);
  const playing = current?.state === "ready" && expiry > 0;
  useEffect(() => {
    if (!source || playing) return;
    source.close();
    const clear = window.setTimeout(() => setSource(undefined), 0);
    return () => clearTimeout(clear);
  }, [source, playing]);

  function play(item: DownloadItem) {
    try {
      setError("");
      setSource(openPlayback(item));
      window.scrollTo(0, 0);
    } catch { setError(d.playback); }
  }

  function update(item: DownloadItem, state: "queued" | "paused" | "removing") {
    setError("");
    void change(item, state).catch(() => setError(d.failed));
  }

  if (source && playing) return <main id="main-content">
    <VideoPlayer key={source.url} movieId={source.item.id} local={source} onBack={() => setSource(undefined)} />
  </main>;

  const ready = (items ?? []).filter((item) => item.state === "ready");
  const active = (items ?? []).filter((item) => item.state !== "ready");
  const showReady = completedOnly ?? (ready.length > 0 && !active.length);
  const groups = showReady ? [ready] : [active, ready];
  const control = "grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-tonal text-fg hover:bg-raised disabled:opacity-40";
  return <AppShell>
    <div className="app-content-width max-w-[1080px] space-y-5 py-4 desk:py-8">
      <header className="flex items-center gap-3">
        <Link href="/profile" aria-label={t.common.back} className="app-search-pill grid size-11 shrink-0 place-items-center"><ChevronLeft size={22} /></Link>
        <h1 className="text-xl font-black desk:text-title">{d.title}</h1>
      </header>
      <div className="flex gap-1 rounded-full bg-surface p-1 desk:w-fit">
        {[d.active, d.completed].map((label, i) => <button type="button" key={label}
          aria-pressed={showReady === !!i} onClick={() => setCompletedOnly(!!i)}
          className={cn("min-h-10 min-w-0 flex-1 cursor-pointer rounded-full px-1 text-sm font-bold desk:whitespace-nowrap desk:px-6",
            showReady === !!i ? "bg-raised text-fg" : "text-fg-muted")}>
          {label} ({i ? ready.length : active.length})
        </button>)}
      </div>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!expiry && <p className="text-gold">{d.premium}</p>}
      {!items && !error && <PageLoader />}
      {items && groups.every((group) => !group.length) && <div className="rounded-2xl bg-surface px-4 py-14 text-center">
        <Download className="mx-auto mb-4 text-fg-muted" />
        <h2 className="font-bold">{d.empty}</h2><p className="mt-2 text-sm text-fg-muted">{d.emptyBody}</p>
      </div>}
      {groups.map((group) => group.length > 0 && <section key={group[0].state === "ready" ? "ready" : "active"}>
        {!showReady && group === ready && <h2 className="mb-3 text-lg font-black">{d.completed}</h2>}
        <div className="grid gap-3 desk:grid-cols-2">
          {group.map((item) => {
            const done = item.state === "ready";
            const running = item.state === "queued";
            const info = running && progress?.id === item.id ? progress : undefined;
            const pct = item.bytes ? Math.floor(100 * item.written / item.bytes) : 0;
            const status = item.error ? d[item.error] : info?.stage === "preparing" ?
              d.preparing + (info.percent == null ? "…" : " · " + info.percent + "%") :
              info ? d.active : item.state === "paused" ? d.paused : item.state === "removing" ? d.removing : d.queued;
            return <article key={item.id} className="flex items-center gap-3 rounded-2xl bg-surface p-3 desk:p-4">
              <div className="relative grid h-20 w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-raised text-fg-muted">
                {item.movie.posterUrl ? <Artwork src={item.movie.posterUrl} seed={item.movie.title} sizes="56px" /> : <Film size={22} />}
                {done && <CircleCheck size={18} className="absolute right-1 bottom-1 rounded-full bg-background text-money" />}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="line-clamp-2 break-words text-sm font-extrabold desk:text-base">{item.movie.title}</h3>
                <p className="mt-1 text-xs text-fg-muted">{item.movie.seriesId && "S" + item.movie.seasonNumber + " E" + item.movie.episodeNumber + " · "}
                  {item.quality}{item.bytes > 0 && " · " + (done ? "" : sizeLabel(item.written) + " / ") + sizeLabel(item.bytes)}</p>
                {done ? <button className="mt-1 flex min-h-9 cursor-pointer items-center gap-1 text-sm font-bold disabled:opacity-40"
                  type="button" onClick={() => play(item)} disabled={!expiry}><Play size={15} fill="currentColor" />{d.play}</button> :
                  <><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label={item.movie.title} aria-valuenow={pct}>
                    <div className="h-full rounded-full bg-money transition-[width]" style={{ width: pct + "%" }} />
                  </div>
                  <p className="mt-2 text-xs text-fg-muted">{pct}% · {status}</p></>}
                {item.missingCaptions && <p className="text-xs text-fg-muted">{d.captions}</p>}
              </div>
              {item.state !== "removing" && <div className="flex shrink-0 flex-col gap-1 desk:flex-row">
                {!done && <button type="button" className={control} disabled={!running && !expiry}
                  aria-label={running ? d.pause : item.error ? d.retry : d.resume}
                  onClick={() => update(item, running ? "paused" : "queued")}>
                  {running ? <Pause size={17} /> : item.error ? <RotateCw size={17} /> : <Play size={17} />}
                </button>}
                <button type="button" className={control} aria-label={done ? d.remove : d.cancel} onClick={() => setConfirm(item)}>
                  {done ? <Trash2 size={17} /> : <X size={17} />}
                </button>
              </div>}
            </article>;
          })}
        </div>
      </section>)}
      <Modal open={!!confirm} onOpenChange={(open) => { if (!open) setConfirm(undefined); }} size="sm"
        title={confirm?.state === "ready" ? d.remove : d.cancel} subtitle={confirm?.movie.title}
        footer={<>
          <Button size="cta" variant="tonal" onClick={() => setConfirm(undefined)}>{d.close}</Button>
          <Button size="cta" variant="danger" onClick={() => { if (confirm) update(confirm, "removing"); setConfirm(undefined); }}>
            {confirm?.state === "ready" ? d.remove : d.cancel}
          </Button>
        </>}>{d.removeBody}</Modal>
    </div>
  </AppShell>;
}
