import { withWalletIntent } from "./walletIntent";
import { apiClient, type RequestSignalOptions } from "./apiClient";
import { profileService } from "./profileService";
import type { PaginatedResponse, PaginationParams } from "@/types/api";
import type {
  Deposit,
  DepositStatus,
  Transaction,
  Withdrawal,
  WithdrawalStatus,
} from "@/types/transaction";

export interface WalletSummary {
  balance: number;
  totalDeposited: number;
  totalSpent: number;
}

export interface FinanceSettings {
  minDepositAmount: number;
  maxDepositAmount: number;
  minWithdrawalAmount: number;
  maxWithdrawalAmount: number;
}

interface BackendTransaction {
  id: string;
  userId: string;
  type: Transaction["type"];
  amount: number;
  status: Transaction["status"];
  movieId: string | null;
  movieTitle: string | null;
  createdAt: string;
}

function mapTransaction(t: BackendTransaction): Transaction {
  return {
    id: t.id,
    type: t.type,
    movieId: t.movieId,
    movieTitle: t.movieTitle,
    amount: t.amount,
    status: t.status,
    createdAt: t.createdAt,
  };
}

export const paymentService = {
  /** /wallet only returns balance — total deposited/spent come from the richer /users/me aggregate. */
  async getWalletSummary(): Promise<WalletSummary> {
    const profile = await profileService.getProfile();
    return {
      balance: profile.walletBalance,
      totalDeposited: profile.totalDeposited,
      totalSpent: profile.totalSpent,
    };
  },

  async getTransactions(pagination: PaginationParams = {}, options: RequestSignalOptions = {}): Promise<PaginatedResponse<Transaction>> {
    const res = await apiClient.get<PaginatedResponse<BackendTransaction>>("/wallet/transactions", {
      ...options,
      params: pagination,
    });
    return { ...res, items: res.items.map(mapTransaction) };
  },

  /**
   * Submits a deposit request — this only creates a PENDING record; the
   * balance does not move until an admin approves it (see the wallet page's
   * realtime handling for the approval/rejection update).
   */
  requestDeposit(
    amount: number,
    method: string,
    reference: string,
    accountName?: string,
    paymentAccountId?: string,
  ): Promise<Deposit> {
    return apiClient.post<Deposit>("/deposits", {
      amount,
      paymentMethod: method,
      accountName,
      reference,
      paymentAccountId,
    });
  },

  async getMyDeposits(
    query: PaginationParams & { status?: DepositStatus; dateFrom?: string } = {},
    options: RequestSignalOptions = {},
  ): Promise<PaginatedResponse<Deposit>> {
    return apiClient.get<PaginatedResponse<Deposit>>("/deposits/me", { ...options, params: query });
  },

  /**
   * Submits a withdrawal request — this only creates a PENDING record; the
   * amount is set aside from the balance at once and returned if an admin
   * rejects it (see the wallet page's realtime handling for the update).
   *
   * Every withdrawal carries the account's 6-digit withdrawal code; the
   * server checks it after the amount and balance checks and before any
   * money moves. A missing/wrong/locked code comes back as an ApiError with
   * a WITHDRAWAL_CODE_* `code` (see lib/withdrawal-code.ts).
   */
  requestWithdrawal(requestUserId: string | undefined, input: {
    amount: number;
    accountType: string;
    accountName: string;
    accountNumber: string;
    /** Only sent for bank-transfer account types; omitted entirely otherwise. */
    bankName?: string;
    withdrawalCode: string;
  }): Promise<Withdrawal & { balanceAfter: number }> {
    const { amount, accountType, accountName, accountNumber, bankName, withdrawalCode } = input;
    return withWalletIntent(requestUserId, "withdrawal", (idempotencyKey) => apiClient.post<Withdrawal & { balanceAfter: number }>("/withdrawals", {
      idempotencyKey,
      requestUserId,
      amount,
      accountType,
      accountName,
      accountNumber,
      ...(bankName ? { bankName } : {}),
      withdrawalCode,
    }));
  },

  async getMyWithdrawals(
    query: PaginationParams & { status?: WithdrawalStatus; dateFrom?: string } = {},
    options: RequestSignalOptions = {},
  ): Promise<PaginatedResponse<Withdrawal>> {
    return apiClient.get<PaginatedResponse<Withdrawal>>("/withdrawals/me", { ...options, params: query });
  },

  getSettings(): Promise<FinanceSettings> {
    return apiClient.get<FinanceSettings>("/finance-settings");
  },
};
