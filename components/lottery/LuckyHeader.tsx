"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useLanguage } from "@/lib/context/language-context";
import { formatKyat } from "@/lib/currency";
import { lotteryText } from "@/lib/i18n/sections/lottery";
import { useSection } from "@/lib/i18n/sections/define";

export function LuckyHeader({ back = "/lottery", title, subtitle, balance }: {
  back?: string;
  title?: string;
  subtitle?: string;
  balance?: number;
}) {
  const { t } = useLanguage();
  const labels = useSection(lotteryText);
  return (
    <header className="mb-4 flex min-h-12 items-center gap-3">
      <Link href={back} aria-label={t.common.back}
        className="mq-press grid size-11 shrink-0 place-items-center rounded-full border border-hairline-strong text-fg hover:border-gold/60">
        <ChevronLeft size={22} aria-hidden />
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="line-clamp-2 text-xl leading-7 font-extrabold text-fg">{title ?? labels.luckyDraw}</h1>
        {subtitle && <p className="text-sm text-fg-muted">{subtitle}</p>}
      </div>
      {balance !== undefined && (
        <Link href="/wallet" className="shrink-0 text-right">
          <span className="block text-xs font-bold text-gold">{labels.balance}</span>
          <span className="block text-[15px] font-extrabold text-fg nums">{formatKyat(balance)}</span>
        </Link>
      )}
    </header>
  );
}
