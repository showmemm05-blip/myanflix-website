import { withWalletIntent } from "./walletIntent";
import { apiClient } from "./apiClient";
import type { SubscriptionPlan, SubscriptionStatus } from "@/types/subscription";

export const subscriptionService = {
  getPlans() {
    return apiClient.get<SubscriptionPlan[]>("/subscription-plans");
  },

  getMyStatus() {
    return apiClient.get<SubscriptionStatus>("/subscriptions/me");
  },

  subscribe(planId: string, requestUserId: string | undefined, expectedExpiryMs: number) {
    return withWalletIntent(requestUserId, "subscription", (idempotencyKey) =>
      apiClient.post<{ id: string; expiresAt: string; balanceAfter: number }>("/subscriptions/subscribe", { planId, idempotencyKey, requestUserId, expectedExpiryMs }),
    );
  },
};
