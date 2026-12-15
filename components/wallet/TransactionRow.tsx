"use client";

import type { ComponentType, ElementType } from "react";

import { LedgerRow, type LedgerTone } from "@/components/wallet/LedgerRow";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CrownOutlineIcon,
  FilmIcon,
  RefundIcon,
  TicketIcon,
  WalletLineIcon,
} from "@/components/wallet/icons";
import { useLanguage } from "@/lib/context/language-context";
import type { TranslationShape } from "@/lib/i18n/translations";
import { moneyDate, moneyTime } from "./format";
import type { Transaction, TransactionType } from "@/types/transaction";

/**
 * Everything a transaction knows about how it looks — one map for both money
 * screens (the wallet's recent list and the /transactions ledger).
 */
const KIND: Record<
  TransactionType,
  { icon: ComponentType<{ size?: number }>; tone: LedgerTone; credit: boolean }
> = {
  PURCHASE: { icon: FilmIcon, tone: "buy", credit: false },
  SUBSCRIPTION: { icon: CrownOutlineIcon, tone: "sub", credit: false },
  DEPOSIT: { icon: ArrowDownIcon, tone: "inflow", credit: true },
  REFUND: { icon: RefundIcon, tone: "inflow", credit: true },
  WITHDRAWAL: { icon: ArrowUpIcon, tone: "outflow", credit: false },
  ADJUSTMENT_CREDIT: { icon: WalletLineIcon, tone: "adj", credit: true },
  ADJUSTMENT_DEBIT: { icon: WalletLineIcon, tone: "adj", credit: false },
  LOTTERY_PURCHASE: { icon: TicketIcon, tone: "buy", credit: false },
  LOTTERY_PRIZE: { icon: ArrowDownIcon, tone: "inflow", credit: true },
};

/** Icon, tile colour, direction and the row label for a transaction type. */
export function transactionKind(type: TransactionType, t: TranslationShape) {
  const label: Record<TransactionType, string> = {
    PURCHASE: t.transactions.rowPurchase,
    SUBSCRIPTION: t.transactions.rowSubscription,
    DEPOSIT: t.transactions.rowDeposit,
    REFUND: t.transactions.rowRefund,
    WITHDRAWAL: t.transactions.rowWithdrawal,
    ADJUSTMENT_CREDIT: t.transactions.rowAdjustment,
    ADJUSTMENT_DEBIT: t.transactions.rowAdjustment,
    LOTTERY_PURCHASE: t.transactions.rowLotteryPurchase,
    LOTTERY_PRIZE: t.transactions.rowLotteryPrize,
  };
  return { ...KIND[type], label: label[type] };
}

/** THE transaction row (the wallet's "Recent transactions" list). */
export function TransactionRow({
  transaction,
  as,
  masked,
  className,
  table,
}: {
  transaction: Transaction;
  /** `li` when the caller wraps the rows in a real list. */
  as?: ElementType;
  masked?: boolean;
  className?: string;
  table?: boolean;
}) {
  const { t, language } = useLanguage();
  const kind = transactionKind(transaction.type, t);
  const Icon = kind.icon;
  const time = moneyTime(transaction.createdAt, language);
  const status = transaction.type === "WITHDRAWAL" && transaction.status === "FAILED" ? "REFUNDED" : transaction.status;
  return (
    <LedgerRow
      as={as}
      className={className}
      leading={<Icon size={20} />}
      tone={kind.tone}
      title={transaction.movieTitle ?? kind.label}
      meta={table ? undefined : transaction.movieTitle ? `${kind.label} · ${time}` : time}
      amount={transaction.amount}
      credit={kind.credit}
      status={status}
      masked={masked}
      columns={table ? { type: kind.label, date: `${moneyDate(transaction.createdAt, language)} · ${time}` } : undefined}
    />
  );
}
