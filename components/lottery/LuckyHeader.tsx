"use client";

import Link from "next/link";
import { Gift, Wallet } from "lucide-react";
import { formatKyat } from "@/lib/currency";
import { lotteryText } from "@/lib/i18n/sections/lottery";
import { useSection } from "@/lib/i18n/sections/define";
import { LotteryBack } from "./LotteryHub";

export function LuckyHeader({ back, balance }: { back?: string; balance?: number }) {
  const labels = useSection(lotteryText);
  return (
    <header className="mb-4 flex min-h-11 items-center justify-between gap-2">
      <LotteryBack href={back} />
      <h1 className="flex items-center gap-1.5 text-title text-gold max-desk:text-lg max-desk:leading-tight max-desk:tracking-normal">
        <Gift size={20} aria-hidden className="shrink-0" />{labels.luckyDraw}
      </h1>
      {balance !== undefined ? (
        <Link
          href="/wallet"
          className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-gold/25 bg-surface px-2.5 text-xs font-bold text-gold nums"
        >
          <Wallet size={15} aria-hidden />{formatKyat(balance)}
        </Link>
      ) : <span aria-hidden className="w-11" />}
    </header>
  );
}
