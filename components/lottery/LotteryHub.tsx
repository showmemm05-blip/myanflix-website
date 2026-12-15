"use client";

import Link from "next/link";
import { ChevronLeft, Dice5, Box, Gift, Ticket } from "lucide-react";
import { SectionCard } from "@/components/system/SectionCard";
import { useLanguage } from "@/lib/context/language-context";
import { lotteryText } from "@/lib/i18n/sections/lottery";
import { useSection } from "@/lib/i18n/sections/define";
import { mediaText } from "@/lib/i18n/sections/media";
import { shellText } from "@/lib/i18n/sections/shell";
import { useThaiCurrentDraw } from "@/hooks/use-thai-lottery";

export function LotteryHub() {
  const { t } = useLanguage();
  const labels = useSection(lotteryText);
  const media = useSection(mediaText);
  const shell = useSection(shellText);
  const draw = useThaiCurrentDraw();
  const current = draw.data?.draw;
  const line = current ? labels.drawLine(current.drawNo, labels.drawStatuses[current.status])
    : draw.isPending ? null : draw.isError ? "—" : labels.noDraw;
  return (
    <div className="app-content-width app-hub mq-rise">
      <h1 className="sr-only">{shell.lottery}</h1>
      <h2 className="mb-2.5 text-sm font-bold text-fg-body">{labels.chooseGame}</h2>
      <div className="app-hub-grid">
        <SectionCard tone="thai" title={labels.thaiLottery} line={line} icon={<Ticket size={22} />} href="/lottery/thai" />
        <SectionCard title="2D" line={media.comingSoonTag} soon={shell.soon} icon={<Dice5 size={22} />} />
        <SectionCard title="3D" line={media.comingSoonTag} soon={shell.soon} icon={<Box size={22} />} />
        <SectionCard tone="lucky" title={labels.luckyDraw} line={labels.browseDraws} icon={<Gift size={22} />} href="/lottery/lucky-draw" />
      </div>
      {draw.isError && <button type="button" className="mt-3 min-h-11 cursor-pointer text-sm font-bold text-link" onClick={() => void draw.refetch()}>
        {t.common.retry}
      </button>}
    </div>
  );
}

export function LotteryBack({ href = "/lottery" }: { href?: string }) {
  const { t } = useLanguage();
  return (
    <Link href={href} className="app-search-pill inline-grid size-11 shrink-0 place-items-center text-fg" aria-label={t.common.back}>
      <ChevronLeft size={22} aria-hidden />
    </Link>
  );
}

