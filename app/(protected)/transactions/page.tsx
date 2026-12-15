"use client";

import { useDeferredValue, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { TransactionsView, type HistoryFilters } from "@/components/views/TransactionsView";
import { transactionKind } from "@/components/wallet/TransactionRow";
import type { WalletActivity, WalletSegment } from "@/components/wallet/WalletActivity";
import { useWalletBalanceVisibility } from "@/hooks/use-wallet-balance-visibility";
import { useLanguage } from "@/lib/context/language-context";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { paymentAccountService } from "@/services/api/paymentAccountService";
import { paymentService } from "@/services/api/paymentService";
import type { PaginatedResponse } from "@/types/api";
import type { TransactionType, TransactionTypeFilter } from "@/types/transaction";

const PAGE_SIZE = 30;
const DEFAULT_FILTERS: HistoryFilters = { status: "all", days: 0, since: null, type: "all" };

function nextPage(page: PaginatedResponse<unknown>) {
  return page.items.length && page.page * page.limit < page.total ? page.page + 1 : undefined;
}

function requestFilters({ status, since }: HistoryFilters) {
  const requestStatus = status === "PENDING" || status === "APPROVED" || status === "REJECTED" ? status : undefined;
  return { status: requestStatus, dateFrom: since ?? undefined };
}

function matchType(type: TransactionType, filter: TransactionTypeFilter) {
  if (filter === "all" || filter === type) return true;
  if (filter === "ADJUSTMENTS") return type === "ADJUSTMENT_CREDIT" || type === "ADJUSTMENT_DEBIT";
  return filter === "LOTTERY" && (type === "LOTTERY_PURCHASE" || type === "LOTTERY_PRIZE");
}

function normalizeSearch(value: string) {
  return value.trim().toLocaleLowerCase().replace(/[၀-၉]/g, (digit) => String(digit.charCodeAt(0) - 0x1040));
}

function matchesSearch(term: string, amount: number, ...texts: (string | null | undefined)[]) {
  if (!term) return true;
  if (texts.some((text) => text && normalizeSearch(text).includes(term))) return true;
  // Numeric input can contain grouping separators such as "10,000" or "10 000".
  return /^\d[\d,.\s]*$/.test(term) && String(Number(amount)).replace(/\D/g, "").includes(term.replace(/\D/g, ""));
}

export default function TransactionsPage() {
  const { t } = useLanguage();
  const { hidden } = useWalletBalanceVisibility();
  const desktop = useMediaQuery("(min-width: 45rem)");
  const [segment, setSegment] = useState<WalletSegment>("all");
  const [search, setSearch] = useState("");
  const [filtersBySegment, setFiltersBySegment] = useState<Record<WalletSegment, HistoryFilters>>({
    all: DEFAULT_FILTERS, deposit: DEFAULT_FILTERS, withdraw: DEFAULT_FILTERS,
  });
  const term = useDeferredValue(normalizeSearch(search));
  const filters = desktop ? DEFAULT_FILTERS : filtersBySegment[segment];
  const depositFilters = requestFilters(desktop ? DEFAULT_FILTERS : filtersBySegment.deposit);
  const withdrawalFilters = requestFilters(desktop ? DEFAULT_FILTERS : filtersBySegment.withdraw);
  const transactions = useInfiniteQuery({
    queryKey: ["wallet-transactions", "history"],
    queryFn: ({ pageParam, signal }) => paymentService.getTransactions({ page: pageParam, limit: PAGE_SIZE }, { signal }),
    enabled: segment === "all",
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const deposits = useInfiniteQuery({
    queryKey: ["deposits", "mine", "history", depositFilters],
    queryFn: ({ pageParam, signal }) => paymentService.getMyDeposits({ ...depositFilters, page: pageParam, limit: PAGE_SIZE }, { signal }),
    enabled: segment === "deposit",
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const withdrawals = useInfiniteQuery({
    queryKey: ["withdrawals", "mine", "history", withdrawalFilters],
    queryFn: ({ pageParam, signal }) => paymentService.getMyWithdrawals({ ...withdrawalFilters, page: pageParam, limit: PAGE_SIZE }, { signal }),
    enabled: segment === "withdraw",
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
  const methods = useQuery({
    queryKey: ["payment-accounts", "types"],
    queryFn: () => paymentAccountService.getTypes(),
    enabled: segment !== "all",
  });

  const active = segment === "all" ? transactions : segment === "deposit" ? deposits : withdrawals;
  const loaded = active.data?.pages.reduce((count, page) => count + page.items.length, 0) ?? 0;
  const total = active.data?.pages[0]?.total ?? 0;
  const since = filters.since ? Date.parse(filters.since) : null;
  const ledgerNeedsMatching = segment === "all" && (filters.status !== "all" || filters.type !== "all" || since !== null);
  let activity: WalletActivity;
  if (segment === "deposit") {
    const rows = deposits.data?.pages.flatMap((page) => page.items) ?? [];
    activity = { segment, rows: rows.filter((row) => matchesSearch(term, row.amount, row.paymentMethod, row.reference, row.accountName)) };
  } else if (segment === "withdraw") {
    const rows = withdrawals.data?.pages.flatMap((page) => page.items) ?? [];
    activity = {
      segment,
      rows: rows.filter((row) => matchesSearch(term, row.amount, row.accountName, row.accountNumber, row.accountType,
        row.bankName, methods.data?.find((method) => method.value === row.accountType)?.label)),
    };
  } else {
    const rows = transactions.data?.pages.flatMap((page) => page.items) ?? [];
    activity = {
      segment,
      rows: rows.filter((row) =>
        matchType(row.type, filters.type) &&
        (filters.status === "all" || filters.status === row.status) &&
        (since === null || Date.parse(row.createdAt) >= since) &&
        (!term || matchesSearch(term, row.amount, row.movieTitle, transactionKind(row.type, t).label)),
      ),
    };
  }
  const oldest = transactions.data?.pages.at(-1)?.items.at(-1);
  const rangeCovered = segment === "all" && since !== null && oldest && Date.parse(oldest.createdAt) < since;
  const hasMore = Boolean(active.hasNextPage && !rangeCovered);
  const clientMatching = Boolean(term) || ledgerNeedsMatching;

  return (
    <TransactionsView
      desktop={desktop}
      segment={segment}
      onSegmentChange={setSegment}
      search={search}
      onSearchChange={setSearch}
      filters={filters}
      onFiltersChange={(next) => setFiltersBySegment((previous) => ({ ...previous, [segment]: next }))}
      onClear={() => {
        setSearch("");
        if (!desktop) setFiltersBySegment((previous) => ({ ...previous, [segment]: DEFAULT_FILTERS }));
      }}
      activity={activity}
      methods={methods.data ?? []}
      masked={hidden}
      loading={!active.data && active.isPending && !active.isError}
      failed={!active.data && active.isError}
      onRetry={() => void active.refetch()}
      summary={active.data
        ? clientMatching
          ? { loaded, total, partial: hasMore }
          : { loaded, total, partial: false }
        : undefined}
      hasMore={hasMore}
      loadingMore={active.isFetchingNextPage}
      loadMoreError={active.isFetchNextPageError}
      loadOnScroll={!term && (segment !== "all" || (filters.type === "all" && filters.status === "all"))}
      onLoadMore={() => { if (!active.isFetching) void active.fetchNextPage({ cancelRefetch: false }); }}
    />
  );
}
