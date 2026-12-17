"use client";

import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/system/Modal";
import { useAuth } from "@/lib/context/auth-context";
import { useSubscription } from "@/lib/context/subscription-context";
import { useSection } from "@/lib/i18n/sections/define";
import { downloadsText } from "@/lib/i18n/sections/downloads";
import { estimatedBytes, isQuality, sizeLabel, type Quality } from "@/lib/downloads/policy";
import { getItem, installation, supported } from "@/lib/downloads/storage";
import { downloadService } from "@/services/api/downloadService";
import { cn } from "@/lib/utils";
import type { Movie } from "@/types/movie";

export function DownloadButton({ movie, onUpgrade, compact = false }: {
  movie: Movie; onUpgrade: () => void; compact?: boolean;
}) {
  const { user } = useAuth();
  const { isSubscribed } = useSubscription();
  const text = useSection(downloadsText);
  const [open, setOpen] = useState(false);
  if (!user) return null;

  return <>
    <Button variant="tonal" size="icon-hero" className={cn("shrink-0", compact && "size-10 rounded-full")}
      aria-haspopup="dialog" aria-label={text.download + " · " + movie.title} title={text.download}
      onClick={() => isSubscribed ? setOpen(true) : onUpgrade()}>
      <Download size={21} />
    </Button>
    {open && <QualityDialog owner={user.id} movie={movie} onClose={() => setOpen(false)} />}
  </>;
}

function QualityDialog({ owner, movie, onClose }: { owner: string; movie: Movie; onClose: () => void }) {
  const router = useRouter();
  const d = useSection(downloadsText);
  const [picked, setPicked] = useState<Quality>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const available = supported();
  const { data, isError, isPending, refetch } = useQuery({
    enabled: available,
    queryKey: ["web-download", owner, movie.id],
    gcTime: 0, retry: false,
    queryFn: async ({ signal }) => {
      const saved = await getItem(owner, movie.id);
      if (saved) return { saved: true as const };
      const [info, { items, limit }, device] = await Promise.all([
        downloadService.options(movie.id, signal), downloadService.slots(signal), installation(),
      ]);
      const qualities = info.qualities.map((q) => q.label).filter(isQuality);
      const blocked = items.length >= limit && !items.some((x) => x.movieId === movie.id && x.deviceId === device);
      const slots = (await Promise.all(items.map(async (item) =>
        item.deviceId !== device || !(await getItem(owner, item.movieId)) ? item : null
      ))).filter((item) => item !== null);
      return { saved: false as const, qualities, blocked, used: items.length, limit, slots };
    },
  });
  const qualities = data && !data.saved ? data.qualities : [];
  const quality = picked ?? (qualities.includes("720p") ? "720p" : qualities[0]);
  const blocked = data && !data.saved && data.blocked;
  async function submit() {
    if (!data || busy) return;
    if (!data.saved) {
      if (blocked || !quality) return;
      setBusy(true);
      try {
        const { enqueue } = await import("@/lib/downloads/queue");
        await enqueue(owner, movie, quality);
      } catch (err) {
        setError(err instanceof DOMException && err.name === "QuotaExceededError" ? d.storage : d.failed);
        setBusy(false);
        return;
      }
    }
    onClose();
    router.push("/downloads");
  }

  return <Modal open onOpenChange={(value) => { if (!value) onClose(); }} size="sm" dismissible={!busy}
    title={data?.saved ? d.title : d.quality} subtitle={movie.title}
    footer={<Button variant="commit" size="cta" className="w-full" onClick={submit}
      disabled={busy || (!data?.saved && (!quality || !!blocked))}>
      {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
      {busy ? d.installing : data?.saved ? d.title : d.download}
    </Button>}>
    {!available ? <p>{d.unsupported}</p> : isError ? <p role="alert">{d.unavailable}</p> :
      isPending ? <LoaderCircle className="animate-spin" /> : data.saved ? <p>{d.device}</p> :
        <div className="space-y-2">
          <p className="mb-4 text-sm text-fg-muted">{d.device} · {d.usage(data.used, data.limit)}</p>
          {data.slots.length > 0 && <details className="mb-3 text-sm" open={blocked || undefined}>
            <summary className="cursor-pointer text-fg-muted">{d.remote} ({data.slots.length})</summary>
            {data.slots.map((slot) => <div key={slot.deviceId + slot.movieId} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0 truncate">{slot.movie.title} · {new Date(slot.createdAt).toLocaleDateString()}</span>
              <button type="button" className="shrink-0 font-bold text-link" disabled={busy} onClick={async () => {
                if (!window.confirm(slot.movie.title + "\n" + d.releaseConfirm)) return;
                setBusy(true);
                setError("");
                try {
                  await downloadService.release(slot.movieId, slot.deviceId);
                  await refetch();
                } catch { setError(d.failed); } finally { setBusy(false); }
              }}>{d.release}</button>
            </div>)}
          </details>}
          {blocked ? <p role="alert">{d.limit}</p> : qualities.length === 0 ? <p>{d.unavailable}</p> :
            qualities.map((label) => <button key={label} type="button" aria-pressed={quality === label}
              onClick={() => setPicked(label)} disabled={busy}
              className={cn("flex min-h-12 w-full cursor-pointer items-center justify-between rounded-xl border px-4 font-bold",
                quality === label ? "border-crimson bg-crimson/10" : "border-hairline bg-surface")}>
              {label}
              {movie.duration > 0 && <span className="text-sm font-normal text-fg-muted">≈ {sizeLabel(estimatedBytes(movie.duration, label))}</span>}
            </button>)}
        </div>}
    {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
  </Modal>;
}
