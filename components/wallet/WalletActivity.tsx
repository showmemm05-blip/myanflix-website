"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { walletText } from "@/lib/i18n/sections/wallet";
import type { PaymentAccountType } from "@/types/payment-account";
import type { Deposit, Transaction, Withdrawal } from "@/types/transaction";
import { dayKey, dayLabel, maskAccountNumber, moneyDate, moneyTime } from "./format";
import { ArrowDownIcon, ArrowUpIcon } from "./icons";
import { LedgerRow } from "./LedgerRow";
import { MethodLogo } from "./MethodTileGrid";
import { TransactionRow } from "./TransactionRow";

export type WalletSegment = "all" | "deposit" | "withdraw";
export type WalletActivity =
  | { segment: "all"; rows: readonly Transaction[] }
  | { segment: "deposit"; rows: readonly Deposit[] }
  | { segment: "withdraw"; rows: readonly Withdrawal[] };

export function WalletActivityTabs({ id, value, onChange, label, segmented, className }: {
  id: string;
  value: WalletSegment;
  onChange: (value: WalletSegment) => void;
  label: string;
  segmented?: boolean;
  className?: string;
}) {
  const { t } = useLanguage();
  const w = useSection(walletText);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const tabs = [
    { id: "all", label: w.tabAll },
    { id: "deposit", label: t.wallet.deposit },
    { id: "withdraw", label: w.withdrawalTab },
  ] as const;

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
      case "ArrowRight": next = (index + 1) % tabs.length; break;
      case "Home": next = 0; break;
      case "End": next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    onChange(tabs[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div role="tablist" aria-label={label} className={cn(segmented
      ? "grid grid-cols-3 gap-0.5 rounded-xl bg-raised p-0.5"
      : "flex flex-wrap gap-x-2", className)}>
      {tabs.map((tab, index) => {
        const selected = tab.id === value;
        return (
          <button key={tab.id} ref={(element) => { refs.current[index] = element; }} type="button" role="tab"
            id={`${id}-tab-${tab.id}`} aria-controls={`${id}-panel`} aria-selected={selected}
            tabIndex={selected ? 0 : -1} onClick={() => onChange(tab.id)} onKeyDown={(event) => handleKey(event, index)}
            className="group flex min-h-11 min-w-0 cursor-pointer items-center justify-center rounded-xl text-sm outline-none focus-visible:outline-2 focus-visible:outline-link">
            <span className={cn(
              "flex items-center justify-center wrap-anywhere text-center leading-5",
              segmented ? "min-h-11 w-full rounded-[10px] px-1.5 py-1.5" : "min-h-8.5 rounded-full px-3.5 py-1.5",
              selected ? "bg-play font-extrabold text-ink" : "font-semibold text-fg-muted group-hover:text-fg",
              !segmented && !selected && "bg-raised",
            )}>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const DIVIDER = "[&+&]:before:absolute [&+&]:before:inset-x-2.5 [&+&]:before:top-0 [&+&]:before:left-[68px] [&+&]:before:h-px [&+&]:before:bg-hairline";

export function WalletActivityList({ activity, methods, masked, pendingDeposits = [], table = false }: {
  activity: WalletActivity;
  methods: readonly PaymentAccountType[];
  masked: boolean;
  pendingDeposits?: readonly Deposit[];
  table?: boolean;
}) {
  const { t, language } = useLanguage();
  const w = useSection(walletText);

  function renderRows<T extends { id: string; createdAt: string }>(rows: readonly T[], render: (row: T) => ReactNode) {
    const seen = new Set<string>();
    const uniqueRows = rows.filter((row) => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });

    if (table) {
      return (
        <div className="overflow-x-auto rounded-[20px] bg-surface p-3">
          <table className="w-full min-w-[600px] border-collapse text-left" aria-label={t.transactions.title}>
            <thead className="text-xs font-extrabold tracking-wide text-fg-faint uppercase [&:lang(my)]:tracking-normal">
              <tr>
                <th scope="col" className="w-[34%] px-3 py-3">{w.colTransaction}</th>
                <th scope="col" className="w-[16%] px-3 py-3">{w.colType}</th>
                <th scope="col" className="w-[20%] px-3 py-3">{w.colDate}</th>
                <th scope="col" className="w-[14%] px-3 py-3">{w.colStatus}</th>
                <th scope="col" className="px-3 py-3 text-right">{w.colAmount}</th>
              </tr>
            </thead>
            <tbody>{uniqueRows.map(render)}</tbody>
          </table>
        </div>
      );
    }

    const groups = new Map<string, { date: string; items: T[] }>();
    for (const row of uniqueRows) {
      const key = dayKey(row.createdAt);
      const group = groups.get(key);
      if (group) group.items.push(row);
      else groups.set(key, { date: row.createdAt, items: [row] });
    }
    return Array.from(groups, ([key, { date, items }]) => (
      <section key={key} className="mt-4 first:mt-2">
        <h3 className="pb-1 text-[13px] leading-5 font-bold text-fg-faint nums">{dayLabel(date, language, w)}</h3>
        <ul className="m-0 list-none p-0">{items.map(render)}</ul>
      </section>
    ));
  }

  const depositRow = (deposit: Deposit, dated = false) => {
    const logo = methods.find((method) =>
      deposit.paymentMethod === method.label || deposit.paymentMethod.startsWith(`${method.label} - `),
    )?.logoUrl;
    const time = moneyTime(deposit.createdAt, language);
    return (
      <LedgerRow key={deposit.id} as="li" className={DIVIDER} tone={logo ? "logo" : "inflow"}
        leading={logo ? <MethodLogo logoUrl={logo} label={deposit.paymentMethod} size={44} /> : <ArrowDownIcon size={20} />}
        title={deposit.paymentMethod}
        meta={table ? t.wallet.ref(deposit.reference) : `${t.wallet.ref(deposit.reference)} · ${dated ? `${moneyDate(deposit.createdAt, language)} · ` : ""}${time}`}
        amount={deposit.amount} credit status={deposit.status} masked={masked}
        note={deposit.status === "REJECTED" ? deposit.rejectionReason : null}
        columns={table ? { type: t.transactions.rowDeposit, date: `${moneyDate(deposit.createdAt, language)} · ${time}` } : undefined}
      />
    );
  };

  if (activity.segment === "deposit") return renderRows(activity.rows, (row) => depositRow(row));

  if (activity.segment === "withdraw") {
    return renderRows(activity.rows, (withdrawal) => {
      const type = methods.find((method) => method.value === withdrawal.accountType);
      const label = type?.label ?? withdrawal.accountType;
      const destination = withdrawal.bankName ? `${label} · ${withdrawal.bankName}` : label;
      const time = moneyTime(withdrawal.createdAt, language);
      const account = `${destination} · ${maskAccountNumber(withdrawal.accountNumber)}`;
      return (
        <LedgerRow key={withdrawal.id} as="li" className={DIVIDER} tone={type?.logoUrl ? "logo" : "outflow"}
          leading={type?.logoUrl ? <MethodLogo logoUrl={type.logoUrl} label={label} size={44} /> : <ArrowUpIcon size={20} />}
          title={withdrawal.accountName}
          meta={table ? account : `${account} · ${time}`}
          amount={withdrawal.amount} credit={false} status={withdrawal.status} masked={masked}
          note={withdrawal.status === "REJECTED" ? withdrawal.rejectionReason : null}
          columns={table ? { type: t.transactions.rowWithdrawal, date: `${moneyDate(withdrawal.createdAt, language)} · ${time}` } : undefined}
        />
      );
    });
  }

  return (
    <>
      {pendingDeposits.length > 0 && (
        <section className="mt-2">
          <h3 className="flex items-center gap-2 pb-1 text-[13px] leading-5 font-extrabold text-pending">
            <span aria-hidden className="size-1.5 rounded-full bg-pending" />{w.awaitingApproval}
          </h3>
          <ul className="m-0 list-none p-0">{pendingDeposits.map((row) => depositRow(row, true))}</ul>
        </section>
      )}
      {renderRows(activity.rows, (transaction) => (
        <TransactionRow key={transaction.id} as="li" className={DIVIDER} transaction={transaction} masked={masked} table={table} />
      ))}
    </>
  );
}
