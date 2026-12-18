"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { ErrorState } from "@/components/empty/ErrorState";
import { Artwork } from "@/components/system/Artwork";
import { Button } from "@/components/ui/button";
import { MoneyDialog, MoneyDialogBody, MoneyDialogFooter, MoneyDialogHeader } from "@/components/wallet/MoneyDialog";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { formatKyat } from "@/lib/currency";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { lotteryText } from "@/lib/i18n/sections/lottery";
import { useSection } from "@/lib/i18n/sections/define";
import { createPurchaseKey } from "@/lib/lottery-purchase-key";
import { cn } from "@/lib/utils";
import { lotteryService, type LuckyCampaign } from "@/services/api/lotteryService";
import { paymentService } from "@/services/api/paymentService";
import { LuckyHeader } from "./LuckyHeader";
import { drawDate, ticketLabel } from "./lucky-draw-format";

const DRAW_PATH = "/lottery/lucky-draw";
const MAX_TICKETS = 100;

function PrizeSummary({ draw }: { draw: LuckyCampaign }) {
  const labels = useSection(lotteryText);
  return (
    <div className="flex items-center gap-3 rounded-[14px] border border-gold/18 bg-surface p-2.5">
      <div className="relative size-16 shrink-0 overflow-hidden rounded-lg">
        <Artwork src={draw.pictureUrl} seed={draw.name} sizes="64px" variant="landscape" />
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 font-extrabold text-fg">{draw.name}</p>
        <p className="mt-1 text-sm text-fg-muted"><span className="font-bold text-gold">{formatKyat(draw.price)}</span> · {labels.perTicket}</p>
      </div>
    </div>
  );
}

function TicketNumberBoard({ draw, sold, selected, toggle, busy }: {
  draw: LuckyCampaign;
  sold: Set<number>;
  selected: Set<number>;
  toggle: (number: number) => void;
  busy: boolean;
}) {
  const labels = useSection(lotteryText);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [anchor, setAnchor] = useState(0);
  const taller = useMediaQuery("(min-height: 780px)");
  const tall = useMediaQuery("(min-height: 920px)");
  const pageSize = tall ? 40 : taller ? 30 : 25;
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
  const pages = Math.ceil(count / pageSize);
  const page = Math.max(0, Math.min(Math.floor(anchor / pageSize), pages - 1));
  const at = (index: number) => matches ? matches[index] : first + index;
  const label = (number: number) => ticketLabel(number, last);
  const pageLabel = (index: number) => `${label(at(index * pageSize))} – ${label(at(Math.min((index + 1) * pageSize, count) - 1))}`;
  const numbers = Array.from({ length: Math.max(0, Math.min(pageSize, count - page * pageSize)) }, (_, index) => at(page * pageSize + index));

  return (
    <section className="mt-5 mb-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-section-title">{labels.chooseNumbers}</h2>
        <div className="flex items-center gap-2 text-xs text-fg-muted nums">
          <span>{pages ? page + 1 : 0} / {pages}</span>
          <Button size="icon-bar" variant="tonal" aria-label={labels.searchNumber} aria-expanded={searchOpen}
            onClick={() => { setSearchOpen((open) => !open); setSearch(""); setAnchor(0); }}>
            {searchOpen ? <X aria-hidden /> : <Search aria-hidden className="text-gold" />}
          </Button>
        </div>
      </div>
      {searchOpen && (
        <input className="app-search-pill w-full px-4 text-fg" type="search" inputMode="numeric" maxLength={6}
          aria-label={labels.searchNumber} placeholder={labels.searchNumber} autoFocus value={search}
          onChange={(event) => { setSearch(event.target.value.replace(/[^0-9]/g, "")); setAnchor(0); }} />
      )}
      {pages > 0 && (
        <div className="flex items-center gap-2">
          <Button variant="tonal" size="icon-round" aria-label={labels.previousRange} disabled={page === 0} onClick={() => setAnchor((page - 1) * pageSize)}>
            <ChevronLeft aria-hidden />
          </Button>
          <div className="relative min-w-0 flex-1">
            <select aria-label={labels.numberRange} value={page} onChange={(event) => setAnchor(Number(event.target.value) * pageSize)}
              className="h-11 w-full appearance-none rounded-xl border border-gold/24 bg-surface px-8 text-center text-sm font-bold text-gold nums">
              {Array.from({ length: pages }, (_, index) => <option key={index} value={index}>{pageLabel(index)}</option>)}
            </select>
            <ChevronDown aria-hidden size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-gold" />
          </div>
          <Button variant="tonal" size="icon-round" aria-label={labels.nextRange} disabled={page === pages - 1} onClick={() => setAnchor((page + 1) * pageSize)}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      )}
      {numbers.length > 0 ? (
        <div className="rounded-[16px] border border-gold/18 bg-surface p-2">
          <div className="grid grid-cols-5 justify-items-center gap-1.5">
            {numbers.map((number) => {
              const taken = sold.has(number);
              const picked = selected.has(number);
              return (
                <button key={number} type="button" aria-label={label(number)} aria-pressed={picked}
                  disabled={taken || busy}
                  className={cn(
                    "mq-press grid aspect-square w-full max-w-[47px] place-items-center rounded-full border text-[clamp(10px,2.9vw,14px)] font-black nums",
                    taken ? "cursor-not-allowed border-hairline bg-ground text-fg-faint line-through"
                      : picked ? "cursor-pointer border-gold bg-gold text-gold-ink"
                      : "cursor-pointer border-gold/35 bg-[#211d15] text-gold hover:border-gold",
                  )}
                  onClick={() => toggle(number)}>{label(number)}</button>
              );
            })}
          </div>
          <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-fg-muted">
            <li className="flex items-center gap-1.5"><span className="size-2 rounded-full border border-gold/65" />{labels.available}</li>
            <li className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-gold" />{labels.picked}</li>
            <li className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-fg-faint" />{labels.sold}</li>
          </ul>
        </div>
      ) : <p className="p-4 text-center text-sm text-fg-muted">{labels.noNumbers}</p>}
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
  const sold = useMemo(() => new Set(draw?.numbers), [draw?.numbers]);
  const selected = useMemo(() => new Set(picked), [picked]);
  const total = (draw?.price ?? 0) * picked.length;
  const conflict = picked.some((n) => sold.has(n));
  const warning = conflict ? labels.removeSold : balance !== undefined && balance < total ? labels.walletShort : null;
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
    <div className="app-hub mq-rise max-desk:flex max-desk:min-h-svh max-desk:flex-col max-desk:pb-0!">
      <div className="app-content-width">
        <LuckyHeader back={DRAW_PATH} balance={balance} />
      </div>
      <div className="app-content-width max-w-[624px] max-desk:flex max-desk:flex-1 max-desk:flex-col">
        {isLoading ? <div className="mq-skeleton h-48 rounded-[18px]" />
          : !user ? <Link className="app-search-pill inline-flex items-center px-4 text-sm font-bold"
            href={`/login?next=${encodeURIComponent(`${DRAW_PATH}/${id}`)}`}>{t.nav.signIn}</Link>
          : !draw ? detail.isError ? <ErrorState title={t.common.somethingWentWrong} onRetry={() => void detail.refetch()} /> : <div className="mq-skeleton h-48 rounded-[18px]" />
          : <>
            <PrizeSummary draw={draw} />
            {draw.status === "active" ? (
              <>
                <TicketNumberBoard draw={draw} selected={selected} sold={sold} toggle={toggle} busy={buy.isPending} />
                <div className="sticky bottom-0 z-10 mt-auto rounded-t-[16px] border border-gold/18 bg-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
                  {(message || warning) && <p role="status" className="mb-2 text-sm text-gold">{message || warning}</p>}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs text-fg-muted">{labels.ticketsPicked(picked.length)}</p>
                      <strong className="text-lg text-gold nums">{formatKyat(total)}</strong>
                    </div>
                    <Button variant="gold" size="cta" disabled={!picked.length || buy.isPending} onClick={() => setReview(true)}>{labels.reviewTickets}</Button>
                  </div>
                </div>
                <MoneyDialog open={review} onOpenChange={(open) => { if (!confirming.current) setReview(open); }} size="sm">
                  <MoneyDialogHeader title={labels.reviewTickets} subtitle={labels.ticketsPicked(picked.length)} closeDisabled={buy.isPending} />
                  <MoneyDialogBody className="gap-3 max-desk:gap-3">
                    <ul className="flex flex-wrap gap-2">
                      {picked.map((number) => {
                        const label = ticketLabel(number, draw.last);
                        return (
                          <li key={number}>
                            <button type="button" disabled={buy.isPending} onClick={() => toggle(number)} aria-label={labels.removeTicket(label)}
                              className="flex min-h-9 cursor-pointer items-center gap-1 rounded-lg bg-gold/12 px-2 text-sm font-bold text-gold nums">
                              #{label}<X size={14} aria-hidden />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <dl className="space-y-2 border-t border-hairline pt-3 text-sm">
                      <div className="flex items-center justify-between gap-2"><dt>{labels.reviewTotal}</dt><dd className="font-bold text-gold nums">{formatKyat(total)}</dd></div>
                      {balance !== undefined && balance >= total && (
                        <div className="flex items-center justify-between gap-2"><dt>{labels.afterPurchase}</dt><dd className="text-fg-muted nums">{formatKyat(balance - total)}</dd></div>
                      )}
                    </dl>
                    {(message || warning) && <p role="status" className="text-sm text-gold">{message || warning}</p>}
                  </MoneyDialogBody>
                  <MoneyDialogFooter>
                    <Button variant="gold" size="block" disabled={!canBuy} busy={buy.isPending} onClick={confirmPurchase}>
                      <Check aria-hidden />{labels.buyTickets}
                    </Button>
                  </MoneyDialogFooter>
                </MoneyDialog>
              </>
            ) : (
              <section className="mt-4 rounded-[16px] border border-gold/18 bg-surface p-4">
                <h2 className="text-section-title">
                  {draw.winningNumber === null ? labels.salesEnded : labels.winningTicket}
                </h2>
                {draw.winningNumber !== null && <p className="mt-2 text-4xl font-black text-gold nums">#{ticketLabel(draw.winningNumber, draw.last)}</p>}
                {draw.drawnAt && <p className="mt-2 text-sm text-fg-muted">{drawDate(draw.drawnAt, language)}</p>}
                {(draw.owned?.length ?? 0) > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {draw.owned?.map((number) => <li key={number} className="rounded-md bg-gold/10 px-2 py-1 text-sm font-bold text-gold">#{ticketLabel(number, draw.last)}</li>)}
                  </ul>
                )}
              </section>
            )}
          </>}
      </div>
    </div>
  );
}
