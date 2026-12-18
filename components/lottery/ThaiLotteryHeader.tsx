"use client";

import Link from "next/link";
import { ChevronLeft, Ticket, Wallet } from "lucide-react";
import { useLanguage } from "@/lib/context/language-context";
import { formatKyat } from "@/lib/currency";
import { useSection } from "@/lib/i18n/sections/define";
import { thaiLotteryText } from "@/lib/i18n/sections/thai-lottery";
import { lotteryText } from "@/lib/i18n/sections/lottery";

export const THAI_LOTTERY_PATH = "/lottery/thai";

export function ThaiLotteryHeader({ title, back = "/lottery", balance }: {
  title?: string;
  back?: string;
  balance?: number;
}) {
  const { t } = useLanguage();
  const lottery = useSection(lotteryText);
  const copy = useSection(thaiLotteryText);
  return (
    <header className="border-b border-[var(--thai-line)]">
      <div className="app-content-width flex min-h-[60px] items-center gap-2 py-1.5">
        <Link href={back} aria-label={t.common.back} className="grid size-10 shrink-0 place-items-center rounded-full border border-[var(--thai-line)] bg-white">
          <ChevronLeft size={21} aria-hidden />
        </Link>
        <h1 className="min-w-0 flex-1 text-title max-desk:text-lg max-desk:leading-tight max-desk:tracking-normal">{title ?? lottery.thaiLottery}</h1>
        {balance !== undefined && <Link href="/wallet" aria-label={`${copy.wallet} ${formatKyat(balance)}`}
          className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--thai-line)] bg-[var(--thai-cream)] px-2.5 text-xs font-bold nums">
          <Wallet size={15} aria-hidden />{formatKyat(balance)}
        </Link>}
        {back === "/lottery" && <Link href={`${THAI_LOTTERY_PATH}/purchases`} aria-label={copy.tickets}
          className="grid size-10 shrink-0 place-items-center rounded-full border border-[var(--thai-line)] bg-white">
          <Ticket size={18} aria-hidden />
        </Link>}
      </div>
    </header>
  );
}
