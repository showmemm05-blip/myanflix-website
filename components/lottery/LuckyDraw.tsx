"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChevronRight } from "lucide-react";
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
import styles from "./lucky-draw.module.css";
import { drawDate, ticketLabel } from "./lucky-draw-format";
import { DrawStats, GoldFrame, Overline, Ticket, useClosedReason, useTimeLeft } from "./lucky-ui";

const drawPath = "/lottery/lucky-draw";

function FeaturedCard({ draw, offset, details }: { draw: LuckyCampaign; offset: number; details: () => void }) {
  const labels = useSection(lotteryText);
  const closed = useClosedReason()(draw);
  return (
    <article className="overflow-hidden rounded-[18px] border border-gold/38 bg-surface desk:grid desk:grid-cols-[1.25fr_1fr]">
      <button type="button" onClick={details} aria-label={`${labels.prizeDetails}: ${draw.name}`}
        className="relative block aspect-[2.2] w-full cursor-pointer overflow-hidden desk:aspect-auto desk:min-h-[320px]">
        <Artwork src={draw.pictureUrl} seed={draw.name} sizes="(max-width: 719px) 100vw, 55vw" variant="landscape" />
      </button>
      <div className="flex flex-col justify-center gap-4 p-5 desk:p-8">
        <div>
          <Overline gold>{labels.featuredDraw}</Overline>
          <h2 className="mt-1 text-2xl leading-8 font-extrabold text-fg">{draw.name}</h2>
          {draw.description && <p className="mt-2 line-clamp-3 text-sm text-fg-muted max-desk:hidden">{draw.description}</p>}
        </div>
        <DrawStats draw={draw} offset={offset} />
        {closed
          ? <Button variant="gold" size="block" disabled>{closed}</Button>
          : <Button render={<Link href={`${drawPath}/${draw.id}`} />} nativeButton={false} variant="gold" size="block">{labels.chooseNumbers}</Button>}
      </div>
    </article>
  );
}

function DrawRow({ draw, offset, details }: { draw: LuckyCampaign; offset: number; details: () => void }) {
  const labels = useSection(lotteryText);
  const time = useTimeLeft(draw.endsAt, offset);
  return (
    <li className="border-b border-hairline">
      <button type="button" onClick={details} className="mq-press flex w-full cursor-pointer items-center gap-3 py-3 text-left">
        <span className="relative size-[70px] shrink-0 overflow-hidden rounded-xl">
          <Artwork src={draw.pictureUrl} seed={draw.name} sizes="70px" variant="landscape" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-bold text-fg">{draw.name}</span>
          <span className="mt-0.5 block text-[13px] text-fg-muted">{time.ended ? labels.ended : labels.endsInTime(time.duration)}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-extrabold text-gold nums">{formatKyat(draw.price)}</span>
          <span className="block text-[13px] text-fg-muted">{labels.each}</span>
        </span>
      </button>
    </li>
  );
}

/** One draw in My Tickets or Past draws: a win, still open, or finished. */
function TicketRow({ draw, offset }: { draw: LuckyCampaign; offset: number }) {
  const { language } = useLanguage();
  const labels = useSection(lotteryText);
  const time = useTimeLeft(draw.endsAt, offset);
  const owned = draw.owned ?? [];
  const winning = draw.winningNumber;
  const label = (number: number) => ticketLabel(number, draw.last);

  if (isWinner(draw) && winning !== null) {
    return (
      <li className="py-2">
        <Link href={`${drawPath}/${draw.id}`} className="mq-press block">
          <GoldFrame>
            <Overline gold>{labels.yourWinningTicket}</Overline>
            <p className="text-6xl leading-[1.15] font-extrabold tracking-[0.06em] text-gold nums">{label(winning)}</p>
            <p className="text-lg font-extrabold text-fg">{draw.name}</p>
            {draw.drawnAt && <p className="text-[13px] text-fg-muted">{drawDate(draw.drawnAt, language)}</p>}
            {owned.length > 1 && <p className="text-[13px] text-fg-muted">{labels.yourNumbers} {owned.map(label).join(", ")}</p>}
            <span className="mt-2 text-sm font-bold text-gold">{labels.viewRecord}</span>
          </GoldFrame>
        </Link>
      </li>
    );
  }

  const announced = draw.status === "announced";
  const status = announced
    ? winning === null ? labels.winnerAnnounced
      : labels.winningNumber(label(winning)) + (owned.length ? ` · ${labels.notWon}` : "")
    : draw.status === "ended" ? labels.awaitingResult
    : draw.status === "scheduled" ? labels.upcoming
    : time.ended ? labels.ended : labels.endsInTime(time.duration);
  const few = owned.length <= 2;
  const tickets = owned.length > 0 && (
    <span className="flex flex-wrap gap-2">
      {owned.map((number) => <Ticket key={number} text={label(number)} faint={announced} />)}
    </span>
  );
  return (
    <li className="border-b border-hairline">
      <Link href={`${drawPath}/${draw.id}`} className="mq-press block py-3">
        <span className="flex items-center gap-3">
          {!announced && (
            <span className="relative size-[70px] shrink-0 overflow-hidden rounded-xl">
              <Artwork src={draw.pictureUrl} seed={draw.name} sizes="70px" variant="landscape" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 font-bold text-fg">{draw.name}</span>
            <span className="mt-0.5 block text-[13px] text-fg-muted">{status}</span>
          </span>
          {few && tickets}
        </span>
        {!few && <span className="mt-2.5 block">{tickets}</span>}
      </Link>
    </li>
  );
}

function isWinner(draw: LuckyCampaign) {
  return draw.status === "announced" && draw.winningNumber !== null && (draw.owned ?? []).includes(draw.winningNumber);
}

export function LuckyDraw() {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const labels = useSection(lotteryText);
  const params = useSearchParams();
  const mine = params.get("tab") === "mine";
  const [past, setPast] = useState(false);
  const [prizeId, setPrizeId] = useState<string | null>(null);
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
  const draws = list.data?.pages.flatMap((page) => page.items) ?? [];
  const offset = list.data ? Date.parse(list.data.pages[0].serverTime) - list.dataUpdatedAt : 0;
  const prize = scope === "active" ? draws.find((draw) => draw.id === prizeId) : undefined;
  const closedReason = useClosedReason();
  const prizeClosed = prize ? closedReason(prize) : null;
  // My Tickets reads wins first, then draws still open, then finished ones.
  const won = draws.filter(isWinner);
  const running = draws.filter((draw) => !isWinner(draw) && draw.status !== "announced");
  const finished = draws.filter((draw) => !isWinner(draw) && draw.status === "announced");
  const rows = (items: LuckyCampaign[]) => items.map((draw) => <TicketRow key={draw.id} draw={draw} offset={offset} />);

  return (
    <div className={cn("app-content-width mq-rise", styles.page)}>
      <div className="mx-auto max-w-[920px]">
        <LuckyHeader balance={wallet.data?.balance} />
        <nav aria-label={labels.luckyDraw} className="mb-4 grid grid-cols-2 border-b border-hairline">
          {[{ label: labels.activeDraws, on: !mine, href: drawPath }, { label: labels.myTickets, on: mine, href: `${drawPath}?tab=mine` }].map(({ label, on, href }) => (
            <Link key={href} href={href} aria-current={on ? "page" : undefined} onClick={() => setPast(false)}
              className={cn("-mb-px grid min-h-12 place-items-center border-b-2 px-2 text-center text-[15px] font-bold", on ? "border-gold text-gold" : "border-transparent text-fg-muted hover:text-fg")}>
              {label}
            </Link>
          ))}
        </nav>
        {isLoading ? <div className="mq-skeleton h-48 rounded-[18px]" />
          : !user ? <Link href={`/login?next=${encodeURIComponent(drawPath)}`} className="app-search-pill inline-flex items-center gap-2 px-4 text-sm font-bold">{t.nav.signIn}<ArrowUpRight size={16} /></Link>
          : list.isError && !list.data ? <ErrorState title={t.common.somethingWentWrong} onRetry={() => void list.refetch()} />
          : list.isPending ? <div className="mq-skeleton h-48 rounded-[18px]" />
          : !draws.length ? <p className="py-8 text-center text-fg-muted">{mine ? labels.noTickets : past ? labels.noPastDraws : labels.noCampaigns}</p>
          : mine ? (
            <div className="space-y-5">
              {won.length > 0 && <ul>{rows(won)}</ul>}
              {[{ title: labels.activeTickets, items: running }, { title: labels.pastDraws, items: finished }].map(({ title, items }) => items.length > 0 && (
                <section key={title}>
                  <Overline>{title}</Overline>
                  <ul className="desk:grid desk:grid-cols-2 desk:gap-x-8">{rows(items)}</ul>
                </section>
              ))}
            </div>
          ) : past ? (
            <section>
              <Overline className="mb-1">{labels.pastDraws}</Overline>
              <ul>{rows(draws)}</ul>
            </section>
          ) : (
            <>
              <FeaturedCard draw={draws[0]} offset={offset} details={() => setPrizeId(draws[0].id)} />
              {draws.length > 1 && (
                <section className="mt-5">
                  <Overline>{labels.openDraws}</Overline>
                  <ul className="desk:grid desk:grid-cols-2 desk:gap-x-8">
                    {draws.slice(1).map((draw) => <DrawRow key={draw.id} draw={draw} offset={offset} details={() => setPrizeId(draw.id)} />)}
                  </ul>
                </section>
              )}
            </>
          )}
        {list.hasNextPage && (
          <Button className="mt-4" variant="tonal" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>{labels.loadMore}</Button>
        )}
        {user && !mine && (
          <button type="button" onClick={() => setPast((value) => !value)}
            className="mt-2 flex min-h-13 w-full cursor-pointer items-center justify-between gap-2 text-left text-[15px] font-bold text-gold">
            {past ? labels.backToActive : labels.pastAndResults}
            <ChevronRight size={18} aria-hidden />
          </button>
        )}
      </div>
      <MoneyDialog open={prize !== undefined} onOpenChange={(open) => { if (!open) setPrizeId(null); }} size="sm">
        <MoneyDialogHeader title={labels.prizeDetails} />
        {prize && (
          <>
            <MoneyDialogBody className="gap-3 max-desk:gap-3">
              <h2 className="text-section-title">{prize.name}</h2>
              {prize.description && <p className="text-sm text-fg-muted">{prize.description}</p>}
              <DrawStats draw={prize} offset={offset} boxed />
            </MoneyDialogBody>
            <MoneyDialogFooter>
              {prizeClosed
                ? <Button variant="gold" size="block" disabled>{prizeClosed}</Button>
                : <Button render={<Link href={`${drawPath}/${prize.id}`} />} nativeButton={false} variant="gold" size="block">{labels.chooseNumbers}</Button>}
            </MoneyDialogFooter>
          </>
        )}
      </MoneyDialog>
    </div>
  );
}
