"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search, Wallet, X } from "lucide-react";
import { ErrorState } from "@/components/empty/ErrorState";
import { Artwork } from "@/components/system/Artwork";
import { Button } from "@/components/ui/button";
import { MoneyDialog, MoneyDialogBody, MoneyDialogFooter, MoneyDialogHeader } from "@/components/wallet/MoneyDialog";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { formatKyat } from "@/lib/currency";
import { lotteryText } from "@/lib/i18n/sections/lottery";
import { useSection } from "@/lib/i18n/sections/define";
import { createPurchaseKey } from "@/lib/lottery-purchase-key";
import { cn } from "@/lib/utils";
import { lotteryService, type LuckyCampaign } from "@/services/api/lotteryService";
import { paymentService } from "@/services/api/paymentService";
import { LuckyHeader } from "./LuckyHeader";
import styles from "./lucky-draw.module.css";
import { drawDate, ticketLabel } from "./lucky-draw-format";
import { DrawStats, GoldFrame, Overline, RemoveTicket, Ticket } from "./lucky-ui";

const DRAW_PATH = "/lottery/lucky-draw";
const MAX_TICKETS = 100;
/** Numbers shown under one range tab. */
const RANGE = 100;

function TicketNumberBoard({ draw, offset, sold, selected, toggle, busy }: {
  draw: LuckyCampaign;
  offset: number;
  sold: Set<number>;
  selected: Set<number>;
  toggle: (number: number) => void;
  busy: boolean;
}) {
  const labels = useSection(lotteryText);
  const [search, setSearch] = useState("");
  const [range, setRange] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const { first, last } = draw;
  const matches = useMemo(() => {
    if (!search) return null;
    const result: number[] = [];
    for (let n = first; n <= last; n++) {
      if (ticketLabel(n, last).includes(search)) result.push(n);
    }
    return result;
  }, [first, last, search]);

  const count = matches?.length ?? last - first + 1;
  const ranges = Math.ceil(count / RANGE);
  const current = Math.max(0, Math.min(range, ranges - 1));
  const many = ranges > 5;
  const at = (index: number) => matches ? matches[index] : first + index;
  const label = (number: number) => ticketLabel(number, last);
  const numbers = Array.from({ length: Math.max(0, Math.min(RANGE, count - current * RANGE)) }, (_, index) => at(current * RANGE + index));
  const full = selected.size >= MAX_TICKETS;

  // Keep the chosen range in view without moving the page.
  useEffect(() => {
    const box = strip.current;
    const tab = box?.children[current] as HTMLElement | undefined;
    if (box && tab) box.scrollTo({ left: tab.offsetLeft - (box.clientWidth - tab.clientWidth) / 2, behavior: "smooth" });
  }, [current]);

  function show(index: number) {
    setRange(index);
  }

  /** Adds one number at random from those still for sale. */
  function surprise() {
    const free: number[] = [];
    for (let n = first; n <= last; n++) {
      if (!sold.has(n) && !selected.has(n)) free.push(n);
    }
    if (!free.length) return;
    const n = free[Math.floor(Math.random() * free.length)];
    toggle(n);
    setSearch("");
    setRange(Math.floor((n - first) / RANGE));
  }

  const arrow = "hidden size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-hairline-strong text-gold hover:border-gold disabled:cursor-default disabled:opacity-40 desk:grid";

  return (
    <section className="mt-3 mb-4 space-y-3">
      <DrawStats draw={draw} offset={offset} boxed />
      {ranges > 1 && (
        <div className="flex items-center gap-2">
          {many && (
            <button type="button" className={arrow} aria-label={labels.previousRange} disabled={current === 0} onClick={() => show(current - 1)}>
              <ChevronLeft size={18} aria-hidden />
            </button>
          )}
          <div ref={strip} role="group" aria-label={labels.numberRange}
            className="relative flex min-w-0 flex-1 overflow-x-auto border-b border-hairline [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {Array.from({ length: ranges }, (_, index) => {
              const start = at(index * RANGE);
              const end = at(Math.min((index + 1) * RANGE, count) - 1);
              const on = index === current;
              return (
                <button key={index} type="button" aria-current={on ? "true" : undefined} onClick={() => show(index)}
                  className={cn("-mb-px min-h-11 cursor-pointer border-b-2 px-1 text-[13px] font-bold whitespace-nowrap nums",
                    many ? "w-[88px] shrink-0" : "flex-1",
                    on ? "border-gold text-gold" : "border-transparent text-fg-muted hover:text-fg")}>
                  {start}–{end}
                </button>
              );
            })}
          </div>
          {many && (
            <button type="button" className={arrow} aria-label={labels.nextRange} disabled={current === ranges - 1} onClick={() => show(current + 1)}>
              <ChevronRight size={18} aria-hidden />
            </button>
          )}
        </div>
      )}
      <div className="flex gap-2.5">
        <label className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-[12px] border border-hairline-strong px-3.5 focus-within:border-gold">
          <Search size={16} aria-hidden className="shrink-0 text-fg-muted" />
          <input type="text" inputMode="numeric" maxLength={6} value={search} aria-label={labels.searchNumber} placeholder={labels.findNumber}
            className="w-full min-w-0 bg-transparent text-base text-fg outline-none placeholder:text-fg-muted"
            onChange={(event) => { setSearch(event.target.value.replace(/[^0-9]/g, "")); setRange(0); }} />
          {search && (
            <button type="button" aria-label={labels.clearSearch} className="shrink-0 cursor-pointer text-fg-muted" onClick={() => { setSearch(""); setRange(0); }}>
              <X size={16} aria-hidden />
            </button>
          )}
        </label>
        <button type="button" disabled={full || busy} onClick={surprise}
          className="mq-press min-h-12 shrink-0 cursor-pointer rounded-[12px] border border-gold px-4 text-sm font-extrabold text-gold disabled:cursor-default disabled:opacity-40">
          {labels.pickForMe}
        </button>
      </div>
      {numbers.length > 0 ? (
        <div className="grid grid-cols-5 gap-2 desk:grid-cols-10">
          {numbers.map((number) => {
            const taken = sold.has(number);
            const picked = selected.has(number);
            return (
              <button key={number} type="button" aria-label={taken ? `${label(number)} · ${labels.sold}` : label(number)} aria-pressed={picked}
                disabled={(taken && !picked) || busy}
                className={cn("mq-press h-12 rounded-[10px] border text-sm font-extrabold nums",
                  taken ? cn("text-fg-faint line-through", picked ? "cursor-pointer border-gold" : "cursor-not-allowed border-transparent")
                    : picked ? "cursor-pointer border-gold bg-gold text-gold-ink"
                    : "cursor-pointer border-hairline-strong text-fg hover:border-gold")}
                onClick={() => toggle(number)}>{label(number)}</button>
            );
          })}
        </div>
      ) : <p className="p-4 text-center text-sm text-fg-muted">{labels.noNumbers}</p>}
      <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-fg-muted">
        <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[4px] border border-hairline-strong" />{labels.available}</li>
        <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[4px] bg-gold" />{labels.picked}</li>
        <li className="flex items-center gap-1.5"><span aria-hidden className="text-fg-faint line-through nums">000</span>{labels.sold}</li>
      </ul>
    </section>
  );
}

export function LuckyNumbers({ id }: { id: string }) {
  const { user, isLoading } = useAuth();
  const { t, language } = useLanguage();
  const labels = useSection(lotteryText);
  const router = useRouter();
  const client = useQueryClient();
  const [picked, setPicked] = useState<number[]>([]);
  const [review, setReview] = useState(false);
  const [message, setMessage] = useState("");
  const intent = useRef<{ key: string; numbers: number[] } | null>(null);
  const confirming = useRef(false);
  const detail = useQuery({
    queryKey: ["lottery", "lucky-draw", user?.id, id],
    queryFn: ({ signal }) => lotteryService.getLuckyDraw(id, signal),
    enabled: !isLoading && Boolean(user),
    refetchInterval: (query) => query.state.data?.status === "active" ? 5_000 : false,
  });
  const wallet = useQuery({
    queryKey: ["wallet-summary"],
    queryFn: () => paymentService.getWalletSummary(),
    enabled: Boolean(user),
    staleTime: 30_000,
  });
  const draw = detail.data;
  const balance = wallet.data?.balance;
  const offset = detail.data ? Date.parse(detail.data.serverTime) - detail.dataUpdatedAt : 0;
  const sold = useMemo(() => new Set(draw?.numbers), [draw?.numbers]);
  const selected = useMemo(() => new Set(picked), [picked]);
  const total = (draw?.price ?? 0) * picked.length;
  const conflict = picked.some((n) => sold.has(n));
  const short = balance !== undefined && balance < total;
  const warning = conflict ? labels.removeSold : short ? labels.walletShort : null;
  const buy = useMutation({
    mutationFn: ({ key, numbers }: { key: string; numbers: number[] }) => lotteryService.buyLuckyTickets(id, numbers, key),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["lottery", "lucky-draw", user?.id] });
      void client.invalidateQueries({ queryKey: ["wallet-summary"] });
      void client.invalidateQueries({ queryKey: ["wallet-transactions"] });
      setReview(false);
      router.replace(`${DRAW_PATH}?tab=mine`);
    },
    onError: () => {
      setMessage(labels.purchaseUnconfirmed);
      void detail.refetch();
      void wallet.refetch();
    },
    onSettled: () => { confirming.current = false; },
  });
  const canBuy = draw?.status === "active" && picked.length > 0 && balance !== undefined && balance >= total && !conflict;
  const active = draw?.status === "active";
  const won = draw !== undefined && draw.winningNumber !== null && (draw.owned ?? []).includes(draw.winningNumber);

  function toggle(number: number) {
    if (confirming.current) return;
    if (picked.length >= MAX_TICKETS && !selected.has(number)) {
      setMessage(labels.maxTickets);
      return;
    }
    intent.current = null;
    setMessage("");
    setPicked((values) => values.includes(number) ? values.filter((value) => value !== number) : [...values, number]);
    if (picked.length === 1 && selected.has(number)) setReview(false);
  }

  function confirmPurchase() {
    if (!canBuy || confirming.current) return;
    confirming.current = true;
    intent.current ??= { key: createPurchaseKey(), numbers: picked };
    buy.mutate(intent.current);
  }

  return (
    <div className={cn("app-content-width mq-rise flex flex-1 flex-col max-desk:pb-0!", styles.page)}>
      <div className="mx-auto flex w-full max-w-[760px] flex-1 flex-col">
        <LuckyHeader back={DRAW_PATH} title={draw?.name} subtitle={active ? labels.chooseYourNumbers : undefined} balance={balance} />
        {isLoading ? <div className="mq-skeleton h-48 rounded-[18px]" />
          : !user ? <Link className="app-search-pill inline-flex items-center self-start px-4 text-sm font-bold"
            href={`/login?next=${encodeURIComponent(`${DRAW_PATH}/${id}`)}`}>{t.nav.signIn}</Link>
          : !draw ? detail.isError ? <ErrorState title={t.common.somethingWentWrong} onRetry={() => void detail.refetch()} /> : <div className="mq-skeleton h-48 rounded-[18px]" />
          : active ? (
            <>
              <TicketNumberBoard draw={draw} offset={offset} selected={selected} sold={sold} toggle={toggle} busy={buy.isPending} />
              <div className="sticky bottom-0 z-10 mt-auto -mx-gutter border-t border-gold/38 bg-surface px-gutter pt-3 pb-[max(12px,env(safe-area-inset-bottom))] desk:mx-0 desk:rounded-t-[16px] desk:border-x desk:px-4">
                <div className="flex min-h-10 items-center gap-2.5">
                  {picked.length ? (
                    <>
                      <span className="shrink-0 text-xs font-bold text-fg-muted">{labels.picked}</span>
                      <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none]">
                        {[...picked].reverse().map((number) => {
                          const label = ticketLabel(number, draw.last);
                          return <RemoveTicket key={number} text={label} label={labels.removeTicket(label)} sold={sold.has(number)} disabled={buy.isPending} onClick={() => toggle(number)} />;
                        })}
                      </div>
                    </>
                  ) : <span className="text-sm text-fg-muted">{labels.tapToChoose}</span>}
                </div>
                {(message || warning) && <p role="status" className="mt-2 text-sm text-gold">{message || warning}</p>}
                <div className="mt-2 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[13px] text-fg-muted">{labels.ticketsPicked(picked.length)}</p>
                    <strong className="text-[22px] leading-8 font-extrabold text-gold nums">{formatKyat(total)}</strong>
                  </div>
                  <Button variant="gold" size="cta" className="w-[140px] desk:w-[220px]" disabled={!picked.length || buy.isPending} onClick={() => setReview(true)}>{labels.continue}</Button>
                </div>
              </div>
              <MoneyDialog open={review} onOpenChange={(open) => { if (!confirming.current) setReview(open); }} size="sm">
                <MoneyDialogHeader title={labels.reviewTickets} subtitle={labels.ticketsPicked(picked.length)} closeDisabled={buy.isPending} />
                <MoneyDialogBody className="gap-3 max-desk:gap-3">
                  <div className="flex items-center gap-3">
                    <div className="relative size-10 shrink-0 overflow-hidden rounded-lg">
                      <Artwork src={draw.pictureUrl} seed={draw.name} sizes="40px" variant="landscape" />
                    </div>
                    <p className="line-clamp-2 min-w-0 flex-1 font-bold text-fg">{draw.name}</p>
                    <p className="shrink-0 text-[13px] text-fg-muted">{formatKyat(draw.price)} {labels.each}</p>
                  </div>
                  <p className="text-[13px] text-fg-muted">{labels.tapToRemove}</p>
                  <div className="flex flex-wrap gap-2">
                    {[...picked].sort((a, b) => a - b).map((number) => {
                      const label = ticketLabel(number, draw.last);
                      return <RemoveTicket key={number} text={label} label={labels.removeTicket(label)} sold={sold.has(number)} disabled={buy.isPending} onClick={() => toggle(number)} />;
                    })}
                  </div>
                  <div className="flex items-center gap-2 border-t border-hairline pt-3 text-sm">
                    <Wallet size={17} aria-hidden className="shrink-0 text-gold" />
                    <span className="min-w-0 flex-1 text-fg-muted">{short ? labels.amountShort : labels.afterPurchase}</span>
                    <strong className="text-fg nums">{balance === undefined ? "—" : formatKyat(Math.abs(balance - total))}</strong>
                  </div>
                  {(message || warning) && <p role="status" className="text-sm text-gold">{message || warning}</p>}
                </MoneyDialogBody>
                <MoneyDialogFooter>
                  <Button variant="gold" size="block" disabled={!canBuy} busy={buy.isPending} onClick={confirmPurchase}>
                    {labels.confirmPurchase} · {formatKyat(total)}
                  </Button>
                </MoneyDialogFooter>
              </MoneyDialog>
            </>
          ) : (
            <section className="space-y-4">
              <div className="relative aspect-[16/9] overflow-hidden rounded-[14px] desk:aspect-[2.2]">
                <Artwork src={draw.pictureUrl} seed={draw.name} sizes="(max-width: 719px) 100vw, 760px" variant="landscape" />
              </div>
              <GoldFrame>
                <Overline gold>
                  {won ? labels.yourWinningTicket
                    : draw.winningNumber !== null ? labels.winningTicket
                    : draw.status === "scheduled" ? labels.upcoming
                    : labels.salesEnded}
                </Overline>
                {draw.winningNumber !== null && <p className="text-6xl leading-[1.15] font-extrabold tracking-[0.06em] text-gold nums">{ticketLabel(draw.winningNumber, draw.last)}</p>}
                {draw.drawnAt && <p className="text-[13px] text-fg-muted">{drawDate(draw.drawnAt, language)}</p>}
              </GoldFrame>
              {(draw.owned?.length ?? 0) > 0 && (
                <div className="space-y-2">
                  <Overline>{labels.yourNumbers}</Overline>
                  <div className="flex flex-wrap gap-2">
                    {draw.owned?.map((number) => <Ticket key={number} text={ticketLabel(number, draw.last)} />)}
                  </div>
                </div>
              )}
            </section>
          )}
      </div>
    </div>
  );
}
