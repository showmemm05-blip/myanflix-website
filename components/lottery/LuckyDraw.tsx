"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, Clock3, Trophy } from "lucide-react";
import { ErrorState } from "@/components/empty/ErrorState";
import { Artwork } from "@/components/system/Artwork";
import { Button } from "@/components/ui/button";
import { MoneyDialog, MoneyDialogBody, MoneyDialogFooter, MoneyDialogHeader } from "@/components/wallet/MoneyDialog";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { formatKyat } from "@/lib/currency";
import { lotteryText } from "@/lib/i18n/sections/lottery";
import { useSection } from "@/lib/i18n/sections/define";
import { cn } from "@/lib/utils";
import { lotteryService, type LuckyCampaign, type LuckyScope } from "@/services/api/lotteryService";
import { paymentService } from "@/services/api/paymentService";
import { LuckyHeader } from "./LuckyHeader";
import { drawDate, ticketLabel } from "./lucky-draw-format";

const drawPath = "/lottery/lucky-draw";
const panel = "overflow-hidden rounded-[18px] border border-gold/18 bg-surface";

function DrawCard({ draw, featured, open }: { draw: LuckyCampaign; featured: boolean; open: () => void }) {
  const labels = useSection(lotteryText);
  return (
    <button type="button" onClick={open} className={cn(panel, "mq-press cursor-pointer text-left shadow-[0_5px_18px_#0005]", featured && "max-desk:col-span-2")}>
      <div className={cn("relative aspect-[4/3] overflow-hidden", featured && "max-desk:aspect-[16/9]")}>
        <Artwork src={draw.pictureUrl} seed={draw.name} sizes="(max-width: 719px) 90vw, 31vw" variant="landscape" />
      </div>
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="min-w-0">
          <h2 className={cn("line-clamp-2 font-bold text-fg", featured && "text-lg")}>{draw.name}</h2>
          <p className="mt-0.5 text-xs text-fg-muted"><span className="font-bold text-gold">{formatKyat(draw.price)}</span> · {labels.perTicket}</p>
        </div>
        {featured && <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gold/10 text-gold"><ArrowRight size={16} aria-hidden /></span>}
      </div>
    </button>
  );
}

function MyTicketCard({ draw }: { draw: LuckyCampaign }) {
  const { language } = useLanguage();
  const labels = useSection(lotteryText);
  const owned = draw.owned ?? [];
  const won = draw.winningNumber !== null && owned.includes(draw.winningNumber);
  const status = draw.status === "announced" ? labels.winnerAnnounced
    : draw.status === "ended" ? labels.salesEnded : labels.liveDraw;
  return (
    <Link href={`${drawPath}/${draw.id}`} className={cn(panel, "mq-press block p-3", won && "border-gold/65")}>
      <div className="flex items-center gap-3">
        <div className="relative size-[70px] shrink-0 overflow-hidden rounded-xl">
          <Artwork src={draw.pictureUrl} seed={draw.name} sizes="70px" variant="landscape" />
        </div>
        <div className="min-w-0">
          <h3 className="font-bold text-fg">{draw.name}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-gold">
            {won && <Trophy size={14} aria-hidden />}{won ? labels.youWon : status}
          </p>
          {draw.status === "active" && <p className="mt-1 text-xs text-fg-muted">{labels.endsAt(drawDate(draw.endsAt, language))}</p>}
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {owned.map((number) => (
          <li key={number} className={cn("rounded-md px-2.5 py-1.5 text-xs font-extrabold text-ink nums", number === draw.winningNumber ? "bg-gold" : "bg-[#e7ddc7]")}>
            #{ticketLabel(number, draw.last)}
          </li>
        ))}
      </ul>
      {draw.winningNumber !== null && (
        <p className="mt-3 border-t border-hairline pt-3 text-xs text-fg-muted">
          {labels.winningTicket} <strong className="ml-1 text-lg text-gold">#{ticketLabel(draw.winningNumber, draw.last)}</strong>
        </p>
      )}
    </Link>
  );
}

export function LuckyDraw() {
  const { user, isLoading } = useAuth();
  const { t, language } = useLanguage();
  const labels = useSection(lotteryText);
  const params = useSearchParams();
  const mine = params.get("tab") === "mine";
  const [past, setPast] = useState(false);
  const [prize, setPrize] = useState<LuckyCampaign | null>(null);
  const scope: LuckyScope = mine ? "mine" : past ? "results" : "active";
  const list = useInfiniteQuery({
    queryKey: ["lottery", "lucky-draw", user?.id, scope],
    enabled: !isLoading && Boolean(user),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => lotteryService.getLuckyDraws(scope, pageParam, signal),
    getNextPageParam: (last, pages) => last.more ? pages.length + 1 : undefined,
    staleTime: 15_000,
    refetchInterval: 15_000,
  });
  const wallet = useQuery({
    queryKey: ["wallet-summary"],
    queryFn: () => paymentService.getWalletSummary(),
    enabled: Boolean(user),
    staleTime: 30_000,
  });
  const campaigns = list.data?.pages.flatMap((page) => page.items) ?? [];
  const ticketSections = mine ? [
    { title: labels.runningDraws, draws: campaigns.filter((draw) => draw.status !== "announced") },
    { title: labels.results, draws: campaigns.filter((draw) => draw.status === "announced") },
  ] : [];

  return (
    <div className="app-content-width app-hub mq-rise max-w-[1080px]">
      <LuckyHeader balance={wallet.data?.balance} />
      <nav aria-label={labels.luckyDraw} className="mb-4 grid grid-cols-2 gap-1 rounded-[14px] bg-surface p-1">
        {[{ label: labels.activeDraws, on: !mine, href: drawPath }, { label: labels.myTickets, on: mine, href: `${drawPath}?tab=mine` }].map(({ label, on, href }) => (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} onClick={() => setPast(false)}
            className={cn("grid min-h-10 place-items-center rounded-[10px] border px-2 text-center text-sm font-bold", on ? "border-gold/80 bg-gold/9 text-gold" : "border-transparent text-fg-muted")}>
            {label}
          </Link>
        ))}
      </nav>
      {isLoading ? <div className="mq-skeleton h-48 rounded-[18px]" />
        : !user ? <Link href={`/login?next=${encodeURIComponent(drawPath)}`} className="app-search-pill inline-flex items-center gap-2 px-4 text-sm font-bold">{t.nav.signIn}<ArrowUpRight size={16} /></Link>
        : list.isError && !list.data ? <ErrorState title={t.common.somethingWentWrong} onRetry={() => void list.refetch()} />
        : list.isPending ? <div className="mq-skeleton h-48 rounded-[18px]" />
        : !campaigns.length ? <p className="py-4 text-center text-fg-muted">{mine ? labels.noTickets : past ? labels.noPastDraws : labels.noCampaigns}</p>
        : mine ? ticketSections.map(({ title, draws }) => draws.length > 0 && (
          <section key={title} className="mb-5 space-y-2.5">
            <h2 className="text-section-title">{title}</h2>
            <div className="grid gap-2.5 desk:grid-cols-2">{draws.map((draw) => <MyTicketCard key={draw.id} draw={draw} />)}</div>
          </section>
        )) : (
          <div className="grid grid-cols-2 gap-3 desk:grid-cols-3 desk:gap-5">
            {campaigns.map((draw, index) => past
              ? <MyTicketCard key={draw.id} draw={draw} />
              : <DrawCard key={draw.id} draw={draw} featured={index === 0} open={() => setPrize(draw)} />)}
          </div>
        )}
      {list.hasNextPage && (
        <Button className="mt-4" variant="tonal" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>{labels.loadMore}</Button>
      )}
      {user && !mine && (
        <Button className="mx-auto mt-4 flex" variant="ghost" onClick={() => setPast((value) => !value)}>
          {past ? labels.activeDraws : labels.pastDraws}
        </Button>
      )}
      <MoneyDialog open={prize !== null} onOpenChange={(open) => { if (!open) setPrize(null); }} size="sm">
        <MoneyDialogHeader title={labels.prizeDetails} />
        {prize && (
          <>
            <MoneyDialogBody className="gap-3 max-desk:gap-3">
              <h2 className="text-section-title">{prize.name}</h2>
              {prize.description && <p className="text-sm text-fg-muted">{prize.description}</p>}
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-2"><dt>{labels.perTicket}</dt><dd className="font-extrabold">{formatKyat(prize.price)}</dd></div>
                <div className="flex justify-between gap-2"><dt>{labels.available}</dt><dd className="font-extrabold">{Math.max(0, prize.last - prize.first + 1 - prize.sold)} / {prize.last - prize.first + 1}</dd></div>
              </dl>
              <p className="flex items-center gap-2 text-sm text-gold"><Clock3 size={16} aria-hidden />{labels.endsAt(drawDate(prize.endsAt, language))}</p>
            </MoneyDialogBody>
            <MoneyDialogFooter>
              <Button render={<Link href={`${drawPath}/${prize.id}`} />} nativeButton={false} variant="gold" size="block">{labels.chooseNumbers}</Button>
            </MoneyDialogFooter>
          </>
        )}
      </MoneyDialog>
    </div>
  );
}
