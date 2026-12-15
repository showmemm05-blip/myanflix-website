"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock3, Dices, Plus } from "lucide-react";
import { ErrorState } from "@/components/empty/ErrorState";
import { Button } from "@/components/ui/button";
import { useThaiCurrentDraw } from "@/hooks/use-thai-lottery";
import { loginHref } from "@/lib/auth/return-to";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { formatKyat } from "@/lib/currency";
import { useSection } from "@/lib/i18n/sections/define";
import { lotteryText } from "@/lib/i18n/sections/lottery";
import { thaiLotteryText } from "@/lib/i18n/sections/thai-lottery";
import { createPurchaseKey } from "@/lib/lottery-purchase-key";
import { cn } from "@/lib/utils";
import { ApiError } from "@/services/api/apiClient";
import { lotteryService, type ThaiCurrentDraw, type ThaiPurchaseInput, type ThaiPurchaseLine } from "@/services/api/lotteryService";
import { paymentService } from "@/services/api/paymentService";
import { ThaiLotteryHeader, THAI_LOTTERY_PATH } from "./ThaiLotteryHeader";
import { ThaiNumberRows, ThaiReview } from "./ThaiReview";
import { ThaiTicket } from "./ThaiTicket";
import styles from "./thai-lottery.module.css";

const MAX_LINES = 50;
const NUMBER = /^\d{6}$/;
const confirmedRefusals = new Set([
  "LOTTERY_DRAW_NOT_FOUND", "LOTTERY_SALES_CLOSED", "LOTTERY_NUMBER_OFF_SALE",
  "LOTTERY_HOLDINGS_CHANGED", "LOTTERY_LIMIT_EXCEEDED", "LOTTERY_INSUFFICIENT_BALANCE", "LOTTERY_BAD_NUMBER",
]);

interface PendingPurchase {
  request: ThaiPurchaseInput;
  price: number;
}

function restorePurchase(slot: string | null): PendingPurchase | null {
  if (!slot) return null;
  try {
    const value = window.sessionStorage.getItem(slot);
    if (!value) return null;
    const saved: PendingPurchase = JSON.parse(value);
    const request = saved.request;
    if (!request || !Number.isSafeInteger(request.drawNo) || request.drawNo <= 0
      || !/^[a-f\d-]{36}$/i.test(request.idempotencyKey)
      || !Number.isFinite(saved.price) || saved.price <= 0
      || !Array.isArray(request.lines) || request.lines.length === 0 || request.lines.length > MAX_LINES
      || request.lines.some((line) => !NUMBER.test(line.number) || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 100)
      || new Set(request.lines.map((line) => line.number)).size !== request.lines.length) return null;
    return saved;
  } catch {
    return null;
  }
}

function countdown(milliseconds: number): string {
  const total = Math.max(0, Math.ceil(milliseconds / 1_000));
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map((value) => String(value).padStart(2, "0")).join(":");
}

function ThaiCheckout({ current, updatedAt, userId, balance }: {
  current: ThaiCurrentDraw;
  updatedAt: number;
  userId?: string;
  balance?: number;
}) {
  const { t, language } = useLanguage();
  const copy = useSection(thaiLotteryText);
  const labels = useSection(lotteryText);
  const router = useRouter();
  const client = useQueryClient();
  const draw = current.draw;
  const [observedAt, setObservedAt] = useState(0);
  const [digits, setDigits] = useState("");
  const [lines, setLines] = useState<ThaiPurchaseLine[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewLines, setReviewLines] = useState<ThaiPurchaseLine[]>([]);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const slot = userId ? `myanflix-thai-purchase:${userId}` : null;
  const [pending, setPending] = useState(() => restorePurchase(slot));

  useEffect(() => {
    if (draw?.status !== "open") return;
    const timer = window.setInterval(() => setObservedAt(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [draw?.status]);

  const serverTime = Date.parse(current.serverNow) + Math.max(0, observedAt - updatedAt);
  const remaining = draw ? Date.parse(draw.salesCloseAt) - serverTime : 0;
  const open = Boolean(draw?.status === "open" && remaining > 0);
  const price = draw?.ticketPrice ?? 0;
  const numberComplete = NUMBER.test(digits);
  const numbers = useMemo(() => {
    const saved = lines.map(({ number }) => number);
    if (numberComplete && !saved.includes(digits) && saved.length < MAX_LINES) saved.push(digits);
    return saved.sort();
  }, [digits, lines, numberComplete]);
  const stock = useQuery({
    queryKey: ["lottery", "thai-availability", draw?.drawNo, userId, numbers],
    queryFn: ({ signal }) => lotteryService.getThaiAvailability(draw!.drawNo, numbers, signal),
    enabled: Boolean(draw && open && !pending && numbers.length),
    staleTime: 5_000,
    refetchInterval: 15_000,
  });
  const availability = useMemo(
    () => new Map(stock.data?.items.map((item) => [item.number, item])),
    [stock.data],
  );
  const typed = availability.get(digits);
  const typedAvailable = Boolean(typed && !typed.offSale && typed.left > 0);
  const canAdd = open && !pending && typedAvailable && lines.length < MAX_LINES && !lines.some((line) => line.number === digits);
  const draft = typedAvailable && canAdd ? [...lines, { number: digits, quantity: 1 }] : lines;
  const displayed = pending?.request.lines ?? reviewLines;
  const displayedPrice = pending?.price ?? price;
  const displayedTotal = displayedPrice * displayed.reduce((sum, line) => sum + line.quantity, 0);
  const invalidSelection = displayed.some(({ number, quantity }) => {
    const item = availability.get(number);
    return !item || item.offSale || quantity > item.left;
  });
  const warning = pending ? copy.pending : !open ? copy.salesClosed
    : invalidSelection ? copy.unavailableSelection
    : balance !== undefined && balance < displayedTotal ? copy.short : null;
  const canConfirm = Boolean(slot && (pending || (displayed.length && open && !warning && balance !== undefined)));

  const purchase = useMutation({
    mutationFn: (attempt: PendingPurchase) => lotteryService.buyThaiTickets(attempt.request),
    onSuccess: (receipt) => {
      if (slot) window.sessionStorage.removeItem(slot);
      setPending(null);
      setReviewOpen(false);
      client.setQueryData(["lottery", "thai-purchase", userId, receipt.ref], receipt);
      void client.invalidateQueries({ queryKey: ["wallet-summary"] });
      void client.invalidateQueries({ queryKey: ["wallet-transactions"] });
      void client.invalidateQueries({ queryKey: ["lottery", "thai-availability"] });
      void client.invalidateQueries({ queryKey: ["lottery", "thai-purchases", userId] });
      setLines([]);
      setDigits("");
      router.replace(`${THAI_LOTTERY_PATH}/purchases/${encodeURIComponent(receipt.ref)}`);
    },
    onError: (failure) => {
      const code = failure instanceof ApiError ? failure.code : undefined;
      if (!code || !confirmedRefusals.has(code)) return;
      if (slot) window.sessionStorage.removeItem(slot);
      setPending(null);
      setError(code === "LOTTERY_SALES_CLOSED" ? copy.salesClosed
        : code === "LOTTERY_INSUFFICIENT_BALANCE" ? copy.short : copy.changed);
      void client.invalidateQueries({ queryKey: ["lottery", "current-draw"] });
      void client.invalidateQueries({ queryKey: ["lottery", "thai-availability"] });
      void client.invalidateQueries({ queryKey: ["wallet-summary"] });
    },
    onSettled: () => { sending.current = false; },
  });

  function confirmPurchase() {
    if (sending.current || !slot || !canConfirm) return;
    const attempt = pending ?? (draw ? {
      request: {
        drawNo: draw.drawNo,
        lines: displayed.map((line) => ({ ...line, expectedHeld: availability.get(line.number)?.held ?? 0 })),
        idempotencyKey: createPurchaseKey(),
      },
      price,
    } : null);
    if (!attempt) return;
    // Save the exact basket before sending it. A reload can check the original
    // purchase by replaying its key, even after the draw has closed.
    try {
      window.sessionStorage.setItem(slot, JSON.stringify(attempt));
    } catch {
      setError(copy.purchaseFailed);
      return;
    }
    sending.current = true;
    setError(null);
    setPending(attempt);
    purchase.mutate(attempt);
  }

  function changeLine(number: string, quantity: number) {
    if (pending || sending.current) return;
    const change = (rows: ThaiPurchaseLine[]) => quantity === 0
      ? rows.filter((line) => line.number !== number)
      : rows.map((line) => line.number === number ? { number, quantity } : line);
    setError(null);
    if (reviewOpen) {
      const next = change(reviewLines);
      setReviewLines(next);
      setLines(next);
      setDigits("");
    } else {
      setLines(change);
    }
  }

  function openReview() {
    if (pending) {
      setReviewOpen(true);
      return;
    }
    if (!open || !draft.length) return;
    if (!userId) {
      router.push(loginHref(THAI_LOTTERY_PATH));
      return;
    }
    setError(null);
    setReviewLines(draft);
    setReviewOpen(true);
  }

  function addNumber(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAdd) return;
    setLines((previous) => [...previous, { number: digits, quantity: 1 }]);
    setDigits("");
    input.current?.focus();
  }

  function quickPick() {
    const start = Math.floor(Math.random() * 1_000_000);
    const taken = new Set(lines.map(({ number }) => number));
    for (let offset = 0; offset <= lines.length; offset++) {
      const choice = String((start + offset) % 1_000_000).padStart(6, "0");
      if (taken.has(choice)) continue;
      setDigits(choice);
      break;
    }
  }

  const totalCount = draft.reduce((sum, row) => sum + row.quantity, 0);
  const locale = language === "mm" ? "my" : "en";
  const time = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Yangon" });
  const numberStatus = !numberComplete ? copy.numberHint : !open ? copy.salesClosed
    : lines.length >= MAX_LINES && !typed ? copy.maximum
    : stock.isError ? t.common.somethingWentWrong
    : !typed ? copy.checking : typedAvailable ? copy.available(typed.left) : copy.unavailable;

  return (
    <>
      <div className="app-content-width grid items-start gap-4 py-4 desk:grid-cols-[minmax(0,560px)_minmax(260px,380px)] desk:justify-center desk:gap-6 desk:py-8">
        <div className="grid min-w-0 gap-4">
          {draw ? (
            <section className={cn(styles.card, "p-4")}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--thai-line)] pb-2">
                <p className="text-xs font-black tracking-wider text-[var(--thai-indigo)] uppercase [:lang(my)_&]:tracking-normal">{copy.currentDraw}</p>
                <span className={cn("rounded px-2 py-1 text-xs font-bold", open ? "bg-[#e7f3eb] text-[#1b6e43]" : "bg-[#f7f1e3] text-[var(--thai-muted)]")}>
                  {labels.drawStatuses[draw.status === "open" && !open ? "closed" : draw.status]}
                </span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <h2 className="text-2xl font-black">{copy.draw(draw.drawNo)}</h2>
                <p className="text-right text-xs text-[var(--thai-muted)]"><strong className="block text-base text-[var(--thai-ink)]">{formatKyat(price)}</strong>{copy.perTicket}</p>
              </div>
              <time dateTime={draw.drawAt} className="block text-sm font-bold">{time.format(new Date(draw.drawAt))}</time>
              <p className="mt-1 text-xs text-[var(--thai-muted)]">
                {copy.closes} <time dateTime={draw.salesCloseAt}>{time.format(new Date(draw.salesCloseAt))}</time>
              </p>
              {open && (
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--thai-cream)] px-3 py-2">
                  <span className="flex items-center gap-2 text-sm font-semibold"><Clock3 size={16} aria-hidden />{copy.endsIn}</span>
                  <span className="font-mono text-lg font-bold text-[var(--thai-seal)]">{countdown(remaining)}</span>
                </div>
              )}
              {open && !pending ? (
                <form onSubmit={addNumber} className="mt-4 space-y-2.5 border-t border-[var(--thai-line)] pt-3.5">
                  <label htmlFor="thai-number" className="block text-sm font-bold">{copy.number}</label>
                  <ThaiTicket draw={draw} number={digits}>
                    <input id="thai-number" ref={input} type="text" inputMode="numeric" autoComplete="off" value={digits}
                      aria-describedby="thai-number-help" className="absolute inset-0 z-10 size-full cursor-text rounded-sm opacity-0"
                      onChange={(event) => {
                        const value = event.target.value.replace(/[၀-၉]/g, (digit) => String("၀၁၂၃၄၅၆၇၈၉".indexOf(digit)));
                        setDigits(value.replace(/\D/g, "").slice(0, 6));
                      }} />
                  </ThaiTicket>
                  <p id="thai-number-help" aria-live="polite" className="text-xs font-semibold text-[var(--thai-muted)]">{numberStatus}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="tonal" className={styles.secondary} onClick={quickPick}><Dices size={18} aria-hidden />{copy.quickPick}</Button>
                    <button type="button" disabled={!digits} className="min-h-10 cursor-pointer px-2 text-sm font-bold text-[var(--thai-indigo)] disabled:opacity-35"
                      onClick={() => { setDigits(""); input.current?.focus(); }}>{copy.clear}</button>
                    {stock.isError && <button type="button" className="cursor-pointer text-sm font-bold text-[var(--thai-indigo)]" onClick={() => void stock.refetch()}>{t.common.retry}</button>}
                  </div>
                  <Button type="submit" variant="tonal" size="block" className={cn(styles.secondary, "h-12 rounded-lg")} disabled={!canAdd}>
                    <Plus size={18} aria-hidden />{numberComplete ? copy.addNumber(digits) : copy.add}
                  </Button>
                </form>
              ) : !pending && (draw.status === "closed" || (draw.status === "open" && !open))
                && <p className="mt-4 text-sm text-[var(--thai-muted)]">{copy.salesClosed}</p>}
            </section>
          ) : <p className={cn(styles.card, "p-4 font-bold")}>{labels.noDraw}</p>}

          {open && !pending && <section className={cn(styles.card, "p-4")} aria-labelledby="thai-list">
            <h2 id="thai-list" className="mb-1 text-lg font-black">{copy.list}</h2>
            {lines.length ? <ThaiNumberRows lines={lines} availability={availability} price={price} onChange={changeLine} />
              : <p className="text-sm text-[var(--thai-muted)]">{copy.emptyList}</p>}
          </section>}
        </div>

        {(open || pending) && (
          <div className={cn(styles.buyBar, styles.card, "p-3 desk:self-start")}>
            <div className="mb-2 flex flex-wrap justify-between gap-x-3 gap-y-1 px-1 text-xs font-bold text-[var(--thai-muted)]">
              <span>{pending ? copy.pending : copy.summary(totalCount, formatKyat(price * totalCount))}</span>
              {!pending && balance !== undefined && <span>{copy.wallet} {formatKyat(balance)}</span>}
            </div>
            <Button type="button" variant="commit" size="block" className={cn(styles.primary, "h-12 rounded-lg")}
              onClick={openReview} disabled={!pending && !draft.length}>
              {pending ? copy.retryPurchase : copy.buy}
            </Button>
          </div>
        )}
      </div>
      <ThaiReview open={reviewOpen} onOpenChange={(value) => { if (!sending.current) setReviewOpen(value); }}
        drawNo={pending?.request.drawNo ?? draw?.drawNo ?? 0} lines={displayed} availability={availability} price={displayedPrice}
        balance={balance} busy={purchase.isPending} pending={Boolean(pending)} warning={purchase.isPending ? null : warning} error={error}
        disabled={!canConfirm} onChange={changeLine} onConfirm={confirmPurchase} />
    </>
  );
}

export function ThaiLottery() {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const query = useThaiCurrentDraw();
  const wallet = useQuery({
    queryKey: ["wallet-summary"],
    queryFn: () => paymentService.getWalletSummary(),
    enabled: Boolean(user),
    staleTime: 30_000,
  });
  return (
    <div className={cn(styles.paper, "min-h-svh")}>
      <ThaiLotteryHeader balance={wallet.data?.balance} />
      {!query.data ? (
        <div className="app-content-width py-6">
          {query.isError ? <ErrorState title={t.common.somethingWentWrong} onRetry={() => void query.refetch()} />
            : <div className="h-56 max-w-[560px] animate-pulse rounded-lg bg-[var(--thai-cream)]" />}
        </div>
      ) : !isLoading && <ThaiCheckout key={user?.id ?? "guest"} current={query.data} updatedAt={query.dataUpdatedAt}
        userId={user?.id} balance={wallet.data?.balance} />}
    </div>
  );
}
