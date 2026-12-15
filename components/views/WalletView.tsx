"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useTopBarOverHero } from "@/components/layout/shell-context";
import { ChevronRightIcon, CloudOffIcon } from "@/components/system";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty/EmptyState";
import { ErrorState } from "@/components/empty/ErrorState";
import { LedgerRowSkeletons, MASKED_FIGURE, figure } from "@/components/wallet/LedgerRow";
import { DepositDialog, type DepositDialogProps } from "@/components/wallet/DepositDialog";
import { WithdrawDialog, type WithdrawDialogProps } from "@/components/wallet/WithdrawDialog";
import { WalletHeroArt } from "@/components/wallet/WalletHeroArt";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  ReceiptLineIcon,
  RetryIcon,
} from "@/components/wallet/icons";
import { WalletActivityList, WalletActivityTabs, type WalletActivity, type WalletSegment } from "@/components/wallet/WalletActivity";
import { useWalletBalanceVisibility } from "@/hooks/use-wallet-balance-visibility";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { shellText } from "@/lib/i18n/sections/shell";
import { walletText } from "@/lib/i18n/sections/wallet";
import { formatKyat } from "@/lib/currency";
import { cn } from "@/lib/utils";
import type { WalletSummary } from "@/services/api/paymentService";
import type { Transaction, Deposit, Withdrawal } from "@/types/transaction";

export interface WalletViewProps extends DepositDialogProps, WithdrawDialogProps {
  // Balance summary
  summary: WalletSummary | undefined;
  isSummaryLoading: boolean;
  isSummaryError: boolean;
  onRetrySummary: () => void;

  // Ledger lists
  transactions: Transaction[] | undefined;
  isTxnLoading: boolean;
  isTxnError: boolean;
  onRetryTransactions: () => void;
  deposits: Deposit[] | undefined;
  pendingDeposits: Deposit[] | undefined;
  isDepositsLoading: boolean;
  isDepositsError: boolean;
  onRetryDeposits: () => void;
  withdrawals: Withdrawal[] | undefined;
  isWithdrawalsLoading: boolean;
  isWithdrawalsError: boolean;
  onRetryWithdrawals: () => void;

  /** Money set aside for the user's PENDING withdrawals (the hero's amber line). */
  onHold: { amount: number; count: number } | null;
}

/** The wallet balance and the most recent rows from each ledger. */
export function WalletView(props: WalletViewProps) {
  useTopBarOverHero();
  const { t } = useLanguage();
  const w = useSection(walletText);
  const shell = useSection(shellText);
  const { hidden, toggleHidden } = useWalletBalanceVisibility();
  const [segment, setSegment] = useState<WalletSegment>("all");

  const balance = props.summary?.balance ?? 0;
  const awaiting = segment === "all" ? props.pendingDeposits ?? [] : [];
  const activity: WalletActivity = segment === "deposit"
    ? { segment, rows: props.deposits ?? [] }
    : segment === "withdraw" ? { segment, rows: props.withdrawals ?? [] }
    : { segment, rows: props.transactions ?? [] };
  const state = segment === "deposit"
    ? { loading: props.isDepositsLoading, failed: props.isDepositsError && !props.deposits, retry: props.onRetryDeposits, empty: t.wallet.noDeposits, icon: ArrowDownIcon }
    : segment === "withdraw"
      ? { loading: props.isWithdrawalsLoading, failed: props.isWithdrawalsError && !props.withdrawals, retry: props.onRetryWithdrawals, empty: t.wallet.noWithdrawals, icon: ArrowUpIcon }
      : { loading: props.isTxnLoading, failed: props.isTxnError && !props.transactions, retry: props.onRetryTransactions, empty: t.wallet.noTransactions, icon: ReceiptLineIcon };

  return (
    <>
      <section aria-labelledby="wallet-title" className="under-bar relative isolate desk:flex desk:min-h-[clamp(460px,38vw,540px)] desk:items-end">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[calc(var(--shell-bar-h)+320px)] overflow-hidden desk:inset-0 desk:h-auto">
          <WalletHeroArt className="mq-settle absolute inset-0" />
          <div className="absolute inset-0 hidden desk:block" style={{ background: "var(--mq-scrim-left)" }} />
          <div className="absolute inset-x-0 top-0 h-48" style={{ background: "var(--mq-scrim-top)" }} />
          <div className="absolute inset-x-0 bottom-0 h-1/2" style={{ background: "var(--mq-scrim-bottom)" }} />
        </div>

        <div className="mq-rise relative mx-auto grid w-full max-w-[640px] gap-y-6 px-gutter pt-[calc(var(--shell-bar-h)+clamp(24px,5vw,44px))] desk:max-w-[calc(1120px+2*var(--mq-gutter))] desk:grid-cols-[minmax(0,1fr)_auto] desk:items-end desk:gap-x-[clamp(16px,4vw,48px)] desk:pb-[clamp(28px,3.6vw,48px)]">
          <div className="min-w-0">
            <h1
              id="wallet-title"
              className="text-title text-fg desk:text-[clamp(32px,3vw,44px)]"
            >
              {t.wallet.title}
            </h1>

            {props.isSummaryLoading ? (
              <div className="mt-[22px]">
                <div aria-hidden>
                  <span className="mq-skeleton block h-3.5 w-[140px] rounded-[5px]" />
                  <span className="mq-skeleton mt-4 block h-[72px] w-[min(360px,80%)] rounded-[12px]" />
                  <span className="mq-skeleton mt-4 block h-3 w-[220px] rounded-[5px]" />
                </div>
                <p role="status" className="sr-only">
                  {w.loadingBalance}
                </p>
              </div>
            ) : props.isSummaryError && !props.summary ? (
              <div className="mt-[22px]">
                <p className="text-[15px] leading-[22px] font-semibold text-fg-body">{w.availableBalance}</p>
                <div role="alert" className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-3">
                  <span className="flex items-center gap-2.5 text-[22px] leading-7 font-extrabold text-fg">
                    <CloudOffIcon size={24} className="shrink-0 text-danger" />
                    {w.balanceError}
                  </span>
                  <Button variant="tonal" size="toolbar" onClick={props.onRetrySummary}>
                    <RetryIcon size={18} />
                    {t.common.retry}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-4 flex items-center gap-1.5">
                  <span id="wallet-balance-label" className="text-[15px] leading-[22px] font-semibold text-fg-body">
                    {w.availableBalance}
                  </span>
                  <button
                    type="button"
                    onClick={toggleHidden}
                    aria-pressed={hidden}
                    aria-label={hidden ? w.showBalance : w.hideBalance}
                    className="on-art flex size-9 items-center justify-center rounded-full text-fg outline-none transition-colors hover:bg-tonal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link"
                  >
                    {hidden ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                  </button>
                </div>
                <p
                  aria-live="polite"
                  aria-describedby="wallet-balance-label"
                  aria-label={hidden ? w.balanceHidden : undefined}
                  className="mt-1.5 flex flex-wrap items-baseline gap-x-2 nums"
                >
                  <span className="text-[clamp(38px,13vw,56px)] leading-none font-black tracking-[-0.04em] text-fg max-[359px]:wrap-anywhere desk:text-[clamp(52px,6.6vw,96px)] desk:wrap-anywhere">
                    {figure(balance, hidden)}
                  </span>
                  <span className="text-xl font-extrabold text-fg-muted desk:text-[clamp(22px,2vw,30px)]">Ks</span>
                </p>
                {props.isSummaryError && props.summary && (
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-pending">
                    {w.staleBalance}
                    <button type="button" className="cursor-pointer underline" onClick={props.onRetrySummary}>{t.common.retry}</button>
                  </p>
                )}
                {props.onHold && props.onHold.count > 0 && (
                  <p className="mt-3.5 flex items-center gap-2 text-[14px] leading-5 font-medium text-fg-body nums">
                    <span aria-hidden className="size-[7px] shrink-0 rounded-full bg-pending" />
                    {w.holdLine(hidden ? `${MASKED_FIGURE} Ks` : formatKyat(props.onHold.amount), props.onHold.count)}
                  </p>
                )}
              </>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 desk:grid-cols-[repeat(3,clamp(88px,10.5vw,136px))] desk:gap-2.5">
            <HeroTile onClick={() => props.onDepositOpenChange(true)} icon={<ArrowDownIcon size={22} />} label={t.wallet.deposit} primary />
            <HeroTile onClick={() => props.onWithdrawOpenChange(true)} icon={<ArrowUpIcon size={22} />} label={t.wallet.withdraw} />
            <Link
              href="/transactions"
              className="mq-press on-art flex min-h-17 min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl p-2 text-center text-fg outline-none hover:bg-tonal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link desk:min-h-[88px] desk:gap-2"
            >
              <ClockIcon size={22} />
              <span className="text-[13px] leading-5 font-extrabold desk:text-[15px]">{w.history}</span>
            </Link>
          </div>
        </div>
      </section>

      <div className="mq-rise relative mx-auto mt-7 w-full max-w-[640px] px-gutter pb-6 desk:mt-[clamp(28px,3vw,44px)] desk:max-w-[calc(1120px+2*var(--mq-gutter))]">
        <section aria-labelledby="wallet-recent" className="min-w-0 desk:rounded-[20px] desk:bg-surface desk:px-6 desk:pt-5 desk:pb-3.5">
          <div className="mb-1 flex min-h-11 flex-wrap items-center justify-between gap-x-3">
            <h2 id="wallet-recent" className="text-section-title text-fg">{t.wallet.recentTransactions}</h2>
            <Link href="/transactions" aria-label={w.seeAllTransactions}
              className="mq-link inline-flex min-h-11 items-center gap-0.5 rounded-md text-sm font-extrabold outline-none focus-visible:outline-2 focus-visible:outline-link">
              {shell.seeAll}<ChevronRightIcon size={16} aria-hidden />
            </Link>
          </div>
          <WalletActivityTabs id="wallet-recent" value={segment} onChange={setSegment} label={t.wallet.recentTransactions} />
          <div id="wallet-recent-panel" role="tabpanel" aria-labelledby={`wallet-recent-tab-${segment}`} className="mt-2">
            {state.loading ? (
              <div aria-busy="true">
                <LedgerRowSkeletons count={3} />
                <p role="status" className="sr-only">{w.loadingTransactions}</p>
              </div>
            ) : activity.rows.length || awaiting.length ? (
              <div key={segment} className="mq-rise">
                <WalletActivityList activity={activity} methods={props.paymentAccountTypes ?? []}
                  masked={hidden} pendingDeposits={awaiting} />
                {state.failed && <ErrorState onRetry={state.retry} title={w.listError} className="[&>div]:py-8" />}
              </div>
            ) : state.failed ? (
              <ErrorState onRetry={state.retry} title={w.listError} className="[&>div]:py-8" />
            ) : (
              <EmptyState icon={state.icon} title={state.empty} className="py-8"
                action={segment !== "withdraw" && (
                  <Button variant="play" size="cta" onClick={() => props.onDepositOpenChange(true)} aria-haspopup="dialog">
                    <ArrowDownIcon size={18} />{t.wallet.deposit}
                  </Button>
                )}
              />
            )}
          </div>
        </section>
      </div>

      <DepositDialog {...props} />
      <WithdrawDialog {...props} />
    </>
  );
}

/* ---------------------------------- bits ---------------------------------- */

/** A quick wallet action over the hero art. */
function HeroTile({
  onClick,
  icon,
  label,
  primary = false,
}: {
  onClick: () => void;
  icon: ReactNode;
  label: string;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className={cn(
        "mq-press flex min-h-17 min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl p-2 text-center outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link desk:min-h-[88px] desk:gap-2",
        primary ? "bg-play text-ink" : "on-art text-fg hover:bg-tonal-hover",
      )}
    >
      {icon}
      <span className="text-[13px] leading-5 font-extrabold desk:text-[15px]">{label}</span>
    </button>
  );
}
