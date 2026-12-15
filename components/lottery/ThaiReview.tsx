"use client";

import Link from "next/link";
import { Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MoneyDialog, MoneyDialogBody, MoneyDialogFooter, MoneyDialogHeader } from "@/components/wallet/MoneyDialog";
import { useLanguage } from "@/lib/context/language-context";
import { formatKyat } from "@/lib/currency";
import { useSection } from "@/lib/i18n/sections/define";
import { thaiLotteryText } from "@/lib/i18n/sections/thai-lottery";
import { cn } from "@/lib/utils";
import type { ThaiAvailability, ThaiPurchaseLine } from "@/services/api/lotteryService";
import styles from "./thai-lottery.module.css";

export function ThaiNumberRows({ lines, availability, price, locked, onChange }: {
  lines: ThaiPurchaseLine[];
  availability: ReadonlyMap<string, ThaiAvailability>;
  price: number;
  locked?: boolean;
  onChange: (number: string, quantity: number) => void;
}) {
  const copy = useSection(thaiLotteryText);
  return (
    <ul className="divide-y divide-[var(--thai-line)]">
      {lines.map(({ number, quantity }) => {
        const stock = availability.get(number);
        const max = stock?.offSale ? 0 : stock?.left ?? 0;
        return (
          <li key={number} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 py-2.5">
            <div className="min-w-0">
              <strong className="block font-mono text-lg tracking-wider">{number}</strong>
              <p className="text-xs text-[var(--thai-muted)] nums">{formatKyat(price * quantity)}</p>
              {!locked && stock && quantity > max && <p className="text-xs font-semibold text-[var(--thai-seal)]">{copy.unavailable}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button type="button" variant="ghost" size="icon-bar" className={styles.secondary}
                disabled={locked || quantity <= 1} onClick={() => onChange(number, quantity - 1)} aria-label={copy.less(number)}>
                <Minus size={16} aria-hidden />
              </Button>
              <span className="w-7 text-center text-sm font-bold nums">{quantity}</span>
              <Button type="button" variant="ghost" size="icon-bar" className={styles.secondary}
                disabled={locked || quantity >= max} onClick={() => onChange(number, quantity + 1)} aria-label={copy.more(number)}>
                <Plus size={16} aria-hidden />
              </Button>
              <button type="button" onClick={() => onChange(number, 0)} aria-label={copy.remove(number)} disabled={locked}
                className="grid size-10 cursor-pointer place-items-center rounded-full text-[var(--thai-muted)] hover:bg-[var(--thai-cream)] disabled:opacity-35">
                <X size={19} aria-hidden />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ThaiReview({ open, onOpenChange, drawNo, lines, availability, price, balance, busy, pending, warning, error, disabled, onChange, onConfirm }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  drawNo: number;
  lines: ThaiPurchaseLine[];
  availability: ReadonlyMap<string, ThaiAvailability>;
  price: number;
  balance?: number;
  busy: boolean;
  pending: boolean;
  warning: string | null;
  error: string | null;
  disabled: boolean;
  onChange: (number: string, quantity: number) => void;
  onConfirm: () => void;
}) {
  const { t } = useLanguage();
  const copy = useSection(thaiLotteryText);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const total = price * count;
  return (
    <MoneyDialog open={open} onOpenChange={onOpenChange} className={styles.paper} size="sm">
      <MoneyDialogHeader title={copy.confirm} subtitle={copy.draw(drawNo)} closeDisabled={busy} />
      <MoneyDialogBody className="gap-3 max-desk:gap-3">
        {lines.length ? <ThaiNumberRows lines={lines} availability={availability} price={price} locked={pending || busy} onChange={onChange} />
          : <p className="text-sm text-[var(--thai-muted)]">{copy.emptyList}</p>}
        <dl className="space-y-2 border-t border-[var(--thai-line)] pt-3 text-sm">
          <div className="flex items-center justify-between gap-2"><dt>{copy.total}</dt><dd className="text-xl font-black nums">{formatKyat(total)}</dd></div>
          {balance !== undefined && !pending && <div className="flex justify-between gap-2"><dt>{copy.wallet}</dt><dd className="nums">{formatKyat(balance)}</dd></div>}
          {balance !== undefined && balance >= total && !pending && <div className="flex justify-between gap-2"><dt>{copy.after}</dt><dd className="nums">{formatKyat(balance - total)}</dd></div>}
        </dl>
        {(error || warning) && <p role="status" className="rounded-lg bg-[#fbeDEA] px-3 py-2 text-sm font-semibold text-[var(--thai-seal)]">{error || warning}</p>}
        {!pending && balance !== undefined && balance < total && <Link href="/wallet?deposit=1" className="text-sm font-bold text-[var(--thai-indigo)]">{copy.addMoney}</Link>}
      </MoneyDialogBody>
      <MoneyDialogFooter className="[&>div]:flex! [&>div]:flex-col">
        <Button variant="commit" className={cn(styles.primary, "rounded-lg")} size="block" busy={busy} disabled={disabled} onClick={onConfirm}>
          {pending ? copy.retryPurchase : copy.pay(formatKyat(total))}
        </Button>
        <Button variant="ghost" className={styles.secondary} disabled={busy} onClick={() => onOpenChange(false)}>{t.common.cancel}</Button>
      </MoneyDialogFooter>
    </MoneyDialog>
  );
}
