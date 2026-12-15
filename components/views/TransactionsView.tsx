"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import { EmptyState } from "@/components/empty/EmptyState";
import { ErrorState } from "@/components/empty/ErrorState";
import { ChevronDownIcon, ChevronLeftIcon, Modal, SearchField } from "@/components/system";
import { Button } from "@/components/ui/button";
import { ArrowDownIcon, ArrowUpIcon, ReceiptLineIcon } from "@/components/wallet/icons";
import { LedgerRowSkeletons } from "@/components/wallet/LedgerRow";
import { WalletActivityList, WalletActivityTabs, type WalletActivity, type WalletSegment } from "@/components/wallet/WalletActivity";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { walletText } from "@/lib/i18n/sections/wallet";
import { cn } from "@/lib/utils";
import type { PaymentAccountType } from "@/types/payment-account";
import type { DepositStatus, TransactionStatus, TransactionTypeFilter } from "@/types/transaction";

type Days = 0 | 7 | 30 | 90;
type HistoryStatus = "all" | TransactionStatus | DepositStatus;

export interface HistoryFilters {
  status: HistoryStatus;
  days: Days;
  since: string | null;
  type: TransactionTypeFilter;
}

type FilterName = "status" | "date" | "type";

function filterOptions<T extends number | string>(
  id: FilterName, title: string, options: [T, string][], selected: T, change: (next: T) => void, defaultLabel?: string,
) {
  return {
    id, title,
    label: defaultLabel ?? options.find(([value]) => selected === value)?.[1] ?? title,
    choices: options.map(([value, label]) => ({ key: String(value), label, selected: value === selected, choose: () => change(value) })),
  };
}

export function TransactionsView({
  desktop,
  segment,
  onSegmentChange,
  search,
  onSearchChange,
  filters,
  onFiltersChange,
  onClear,
  activity,
  methods,
  masked,
  loading,
  failed,
  onRetry,
  summary,
  hasMore,
  loadingMore,
  loadMoreError,
  loadOnScroll,
  onLoadMore,
}: {
  desktop: boolean;
  segment: WalletSegment;
  onSegmentChange: (segment: WalletSegment) => void;
  search: string;
  onSearchChange: (search: string) => void;
  filters: HistoryFilters;
  onFiltersChange: (filters: HistoryFilters) => void;
  onClear: () => void;
  activity: WalletActivity;
  methods: readonly PaymentAccountType[];
  masked: boolean;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  summary?: { loaded: number; total: number; partial: boolean };
  hasMore: boolean;
  loadingMore: boolean;
  loadMoreError: boolean;
  loadOnScroll: boolean;
  onLoadMore: () => void;
}) {
  const { t } = useLanguage();
  const w = useSection(walletText);
  const [open, setOpen] = useState<FilterName | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const button = nextRef.current;
    if (!button || !loadOnScroll || !hasMore || loadingMore || loadMoreError || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      onLoadMore();
    }, { rootMargin: "160px" });
    observer.observe(button);
    return () => observer.disconnect();
  }, [loadOnScroll, hasMore, loadingMore, loadMoreError, onLoadMore]);

  const statuses: [HistoryStatus, string][] = [["all", w.tabAll], ["PENDING", t.status.pending]];
  if (segment === "all") statuses.push(["COMPLETED", t.status.completed], ["FAILED", w.failedOrRefunded]);
  else statuses.push(["APPROVED", t.status.approved], ["REJECTED", t.status.rejected]);

  const groups = [
    filterOptions("status", w.status, statuses, filters.status,
      (status) => onFiltersChange({ ...filters, status }), filters.status === "all" ? w.anyStatus : undefined),
    filterOptions<Days>("date", w.filterDate, [[0, w.allTime], [7, w.lastDays(7)], [30, w.lastDays(30)], [90, w.lastDays(90)]], filters.days, (days) => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - (days - 1));
      onFiltersChange({ ...filters, days, since: days ? start.toISOString() : null });
    }),
  ];
  if (segment === "all") {
    groups.push(filterOptions<TransactionTypeFilter>("type", w.typeGroup, [
      ["all", w.tabAll],
      ["DEPOSIT", t.transactions.typeDeposit],
      ["WITHDRAWAL", t.transactions.typeWithdrawal],
      ["PURCHASE", t.transactions.typePurchase],
      ["SUBSCRIPTION", t.transactions.typeSubscription],
      ["REFUND", t.transactions.typeRefund],
      ["ADJUSTMENTS", t.transactions.typeAdjustment],
      ["LOTTERY", t.transactions.typeLottery],
    ], filters.type, (type) => onFiltersChange({ ...filters, type }), filters.type === "all" ? w.anyType : undefined));
  }
  const activeFilter = desktop ? undefined : groups.find((group) => group.id === open);
  const filtered = Boolean(search.trim()) || filters.status !== "all" || filters.days !== 0 || filters.type !== "all";
  const empty = segment === "all" ? { title: t.wallet.noTransactions, icon: ReceiptLineIcon }
    : segment === "deposit" ? { title: t.wallet.noDeposits, icon: ArrowDownIcon }
    : { title: t.wallet.noWithdrawals, icon: ArrowUpIcon };

  return (
    <div className="mx-auto w-full max-w-[760px] px-gutter pb-8 desk:max-w-[calc(1120px+2*var(--mq-gutter))] desk:pt-[clamp(20px,2.4vw,36px)]">
      <div className="max-desk:sticky max-desk:top-[var(--shell-bar-h)] max-desk:z-30 max-desk:-mx-gutter max-desk:border-b max-desk:border-hairline max-desk:bg-ground/88 max-desk:px-gutter max-desk:pt-3 max-desk:pb-2 max-desk:backdrop-blur-xl desk:grid desk:grid-cols-[minmax(0,1fr)_minmax(280px,0.75fr)] desk:items-center desk:gap-x-6 desk:gap-y-5">
        <div className="desk:flex desk:items-center desk:gap-3">
          <Link href="/wallet" aria-label={t.common.back} className="app-search-pill grid size-11 shrink-0 place-items-center">
            <ChevronLeftIcon size={21} aria-hidden />
          </Link>
          <h1 className="mt-2 text-title text-fg desk:mt-0">{w.history}</h1>
        </div>
        <SearchField className="app-search-pill mt-3 mb-3 h-11 text-sm desk:my-0" aria-label={w.searchTransactions}
          placeholder={w.searchHistory} value={search} onChange={(event) => onSearchChange(event.target.value)} />
        <WalletActivityTabs id="wallet-history" segmented value={segment} onChange={(next) => { setOpen(null); onSegmentChange(next); }}
          label={t.transactions.title} className="desk:max-w-[420px]" />
      </div>

      <div className="mt-4 desk:hidden">
        <div aria-label={w.filters} className="mq-rail -mx-gutter flex gap-2 overflow-x-auto px-gutter pb-1">
          {groups.map((group) => (
            <button key={group.id} type="button" aria-haspopup="dialog" onClick={() => setOpen(group.id)}
              className={cn(
                "flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-link",
                group.choices[0].selected ? "bg-raised text-fg" : "bg-play font-extrabold text-ink",
              )}>
              {group.label}<ChevronDownIcon size={14} aria-hidden />
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-sm text-fg-muted nums">
          {summary && (summary.partial
            ? w.loadedMatches(summary.loaded, summary.total)
            : w.resultCount(filtered ? activity.rows.length : summary.total))}
        </p>
        {filtered && (
          <Button variant="text" className="h-8 px-0 text-sm" onClick={onClear}>
            {desktop ? t.browse.clearSearch : w.clearFilters}
          </Button>
        )}
      </div>

      <section id="wallet-history-panel" role="tabpanel" aria-labelledby={`wallet-history-tab-${segment}`} className="mt-2">
        {loading ? (
          <div aria-busy="true"><LedgerRowSkeletons /><span role="status" className="sr-only">{w.loadingTransactions}</span></div>
        ) : failed ? (
          <ErrorState title={w.listError} onRetry={onRetry} />
        ) : activity.rows.length ? (
          <WalletActivityList activity={activity} methods={methods} masked={masked} table={desktop} />
        ) : (
          <EmptyState icon={empty.icon} title={filtered ? w.noMatchesTitle : empty.title}
            description={filtered ? w.noMatchesBody : undefined} className="py-10" />
        )}
        {hasMore && (
          <div className="mt-4 flex justify-center">
            <Button ref={nextRef} variant="tonal" size="toolbar" disabled={loadingMore}
              onClick={onLoadMore}>
              {loadingMore ? w.loadingTransactionsLine : loadMoreError ? t.common.retry : w.loadMore}
            </Button>
          </div>
        )}
      </section>

      <Modal open={Boolean(activeFilter)} onOpenChange={(next) => { if (!next) setOpen(null); }}
        title={activeFilter?.title ?? w.filters} size="sm">
        <div role="group" aria-label={activeFilter?.title} className="grid gap-1">
          {activeFilter?.choices.map((option) => (
            <button key={option.key} type="button" aria-pressed={option.selected}
              onClick={() => { option.choose(); setOpen(null); }}
              className={cn("min-h-11 cursor-pointer rounded-xl px-3 py-2 text-left text-sm font-semibold",
                option.selected ? "bg-play text-ink" : "bg-raised text-fg hover:bg-raised-hover")}>
              {option.label}
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
