"use client";

import Link from "next/link";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Check, ChevronRight } from "lucide-react";
import { ErrorState } from "@/components/empty/ErrorState";
import { Button, buttonVariants } from "@/components/ui/button";
import { loginHref } from "@/lib/auth/return-to";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { formatKyat } from "@/lib/currency";
import { useSection } from "@/lib/i18n/sections/define";
import { thaiLotteryText } from "@/lib/i18n/sections/thai-lottery";
import { cn } from "@/lib/utils";
import { lotteryService, type ThaiPurchase } from "@/services/api/lotteryService";
import { ThaiLotteryHeader, THAI_LOTTERY_PATH } from "./ThaiLotteryHeader";
import { ThaiTicket } from "./ThaiTicket";
import styles from "./thai-lottery.module.css";

const purchasePath = `${THAI_LOTTERY_PATH}/purchases`;

function Receipt({ purchase }: { purchase: ThaiPurchase }) {
  const copy = useSection(thaiLotteryText);
  const { language } = useLanguage();
  const draw = useQuery({
    queryKey: ["lottery", "thai-draw", purchase.drawNo],
    queryFn: ({ signal }) => lotteryService.getThaiDraw(purchase.drawNo, signal),
  });
  return (
    <div className="space-y-4">
      <section className={cn(styles.card, "p-4")} aria-labelledby="thai-receipt">
        <span className="mb-2 grid size-10 place-items-center rounded-full bg-[#e7f3eb] text-[#1b6e43]"><Check size={22} aria-hidden /></span>
        <h2 id="thai-receipt" className="text-section-title">{copy.printed}</h2>
        <p className="mt-1 font-mono text-sm">{purchase.ref}</p>
        <dl className="mt-3 grid gap-2 border-t border-[var(--thai-line)] pt-3 text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <dt>{copy.draw(purchase.drawNo)}</dt>
            <dd><time dateTime={purchase.createdAt}>{new Intl.DateTimeFormat(language === "mm" ? "my" : "en", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Yangon" }).format(new Date(purchase.createdAt))}</time></dd>
          </div>
          <div className="flex justify-between gap-2"><dt>{copy.total}</dt><dd className="font-bold nums">{copy.summary(purchase.tickets.length, formatKyat(purchase.total))}</dd></div>
        </dl>
      </section>
      <ul className="grid gap-3">
        {purchase.tickets.map((ticket, index) => (
          <li key={ticket.ticketNo} className={cn(styles.card, "space-y-2 p-3")}>
            {draw.data && index < 8 && <ThaiTicket draw={draw.data} number={ticket.number} ticketId={ticket.ticketNo} />}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-mono text-lg nums">{ticket.number}</strong>
              <span className="text-xs font-bold text-[var(--thai-muted)]">{ticket.ticketNo}</span>
            </div>
          </li>
        ))}
      </ul>
      <Link href={THAI_LOTTERY_PATH} className={cn(buttonVariants({ variant: "commit", size: "block" }), styles.primary, "rounded-lg")}>
        {copy.buyAnother}
      </Link>
    </div>
  );
}

function PurchaseHistory({ userId }: { userId: string }) {
  const { t } = useLanguage();
  const copy = useSection(thaiLotteryText);
  const query = useInfiniteQuery({
    queryKey: ["lottery", "thai-purchases", userId],
    queryFn: ({ pageParam, signal }) => lotteryService.getThaiPurchases(pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (page) => page.page * page.pageSize < page.total ? page.page + 1 : undefined,
  });
  if (query.isPending) return <div className="h-36 animate-pulse rounded-lg bg-[var(--thai-cream)]" />;
  if (query.isError && !query.data) return <ErrorState title={t.common.somethingWentWrong} onRetry={() => void query.refetch()} />;
  const purchases = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <>
      {purchases.length ? (
        <ul className={cn(styles.card, "divide-y divide-[var(--thai-line)]")}>
          {purchases.map((purchase) => (
            <li key={purchase.ref}>
              <Link href={`${purchasePath}/${encodeURIComponent(purchase.ref)}`} className="flex items-center justify-between gap-2 p-4">
                <div className="min-w-0">
                  <p className="font-bold">{copy.draw(purchase.drawNo)} <span className="text-xs text-[var(--thai-muted)]">{purchase.ref}</span></p>
                  <p className="mt-1 text-sm text-[var(--thai-muted)] nums">{copy.summary(purchase.tickets.length, formatKyat(purchase.total))}</p>
                </div>
                <ChevronRight size={19} aria-hidden className="shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-[var(--thai-muted)]">{copy.noTickets}</p>}
      {query.hasNextPage && <Button variant="tonal" className={cn(styles.secondary, "mx-auto mt-4 flex")}
        busy={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{copy.loadMore}</Button>}
    </>
  );
}

function ReceiptRoute({ userId, receiptRef }: { userId: string; receiptRef: string }) {
  const { t } = useLanguage();
  const receipt = useQuery({
    queryKey: ["lottery", "thai-purchase", userId, receiptRef],
    queryFn: ({ signal }) => lotteryService.getThaiPurchase(receiptRef, signal),
    staleTime: 30_000,
  });
  if (receipt.isPending) return <div className="h-36 animate-pulse rounded-lg bg-[var(--thai-cream)]" />;
  if (!receipt.data) return <ErrorState title={t.common.somethingWentWrong} onRetry={() => void receipt.refetch()} />;
  return <Receipt purchase={receipt.data} />;
}

export function ThaiTickets({ receiptRef }: { receiptRef?: string }) {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const copy = useSection(thaiLotteryText);
  return (
    <div className={cn(styles.paper, "min-h-svh")}>
      <ThaiLotteryHeader title={receiptRef ? copy.receipt : copy.tickets} back={receiptRef ? purchasePath : THAI_LOTTERY_PATH} />
      <div className={cn("app-content-width py-5", receiptRef && "max-w-[600px]")}>
        {isLoading ? <div className="h-36 animate-pulse rounded-lg bg-[var(--thai-cream)]" />
          : user ? receiptRef ? <ReceiptRoute userId={user.id} receiptRef={receiptRef} /> : <PurchaseHistory userId={user.id} />
          : <Link href={loginHref(receiptRef ? `${purchasePath}/${encodeURIComponent(receiptRef)}` : purchasePath)}
            className={cn(buttonVariants({ variant: "commit" }), styles.primary)}>{t.nav.signIn}</Link>}
      </div>
    </div>
  );
}
