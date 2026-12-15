"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { subscriptionService } from "@/services/api/subscriptionService";
import { notificationService } from "@/services/api/notificationService";
import { useAuth } from "@/lib/context/auth-context";
import { useLanguage } from "@/lib/context/language-context";
import { pickSection } from "@/lib/i18n/sections/define";
import { walletText } from "@/lib/i18n/sections/wallet";
import { ApiError } from "@/services/api/apiClient";
import type { SubscriptionPlan, SubscriptionStatus } from "@/types/subscription";
import type { AppUser } from "@/types/user";

interface SubscriptionContextValue {
  isSubscribed: boolean;
  expiresAt: string | null;
  planName: string | null;
  durationDays: number | null;
  isLoading: boolean;
  subscribe: (planId: string) => Promise<{ balanceAfter: number }>;
  refresh: () => Promise<void>;
}

const EMPTY_STATUS: SubscriptionStatus = {
  isActive: false,
  expiresAt: null,
  planId: null,
  planName: null,
  durationDays: null,
};

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, refreshProfile } = useAuth();
  const queryClient = useQueryClient();
  const { language } = useLanguage();
  // What GET /subscriptions/me last said, and for which profile it was asked.
  // Only refresh() fills it; a newer profile (refreshProfile, a new sign-in)
  // takes over again, because it carries the same live answer.
  const [fetched, setFetched] = useState<{ forUser: AppUser; status: SubscriptionStatus } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // The status the profile (GET /users/me, already loaded by the auth
  // context) carries: the backend computes isSubscribed/expiresAt there with
  // the same rule as /subscriptions/me (an unexpired subscription row), so no
  // second request is needed on every page load. Signed out = not subscribed.
  const status: SubscriptionStatus = useMemo(() => {
    if (!isAuthenticated || !user) return EMPTY_STATUS;
    if (fetched && fetched.forUser === user) return fetched.status;
    return {
      ...EMPTY_STATUS,
      isActive: user.isSubscribed,
      expiresAt: user.subscriptionExpiresAt,
    };
  }, [isAuthenticated, user, fetched]);

  /** Asks /subscriptions/me again (after a purchase, or when a caller wants it). */
  const loadStatus = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setFetched(null);
      return;
    }
    setIsLoading(true);
    try {
      const result = await subscriptionService.getMyStatus();
      setFetched({ forUser: user, status: result });
    } catch {
      setFetched({ forUser: user, status: EMPTY_STATUS });
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, user]);

  const subscribe = useCallback(
    async (planId: string) => {
      let plan: SubscriptionPlan | undefined;
      let receipt: { balanceAfter: number };
      try {
        const plans =
          queryClient.getQueryData<SubscriptionPlan[]>(["subscription-plans"]) ??
          (await subscriptionService.getPlans());
        plan = plans.find((p) => p.id === planId);
        const expectedExpiryMs = status.expiresAt ? Date.parse(status.expiresAt) : 0;
        receipt = await subscriptionService.subscribe(planId, user?.id, expectedExpiryMs);
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) void loadStatus();
        toast.error(err instanceof ApiError ? err.message : pickSection(walletText, language).subscriptionFailed);
        throw err;
      }

      // A confirmed purchase stays successful if a subsequent local write
      // or profile refresh fails. Retrying the purchase would renew twice.
      const w = pickSection(walletText, language);
      toast.success(w.subscribedTitle, {
        description: plan ? w.subscribedToPlan(plan.name) : w.premiumActive,
      });
      await Promise.allSettled([
        loadStatus(),
        refreshProfile(),
        queryClient.invalidateQueries({ queryKey: ["wallet-summary"] }),
        Promise.resolve().then(() => notificationService.push({
          type: "SUBSCRIPTION",
          title: w.subscribedTitle,
          message: plan ? w.subscribedToPlan(plan.name) : w.premiumActive,
        })),
      ]);
      return receipt;
    },
    [language, loadStatus, refreshProfile, queryClient, user?.id, status.expiresAt],
  );

  const value = useMemo(
    () => ({
      isSubscribed: status.isActive,
      expiresAt: status.expiresAt,
      planName: status.planName,
      durationDays: status.durationDays,
      isLoading,
      subscribe,
      refresh: loadStatus,
    }),
    [status, isLoading, subscribe, loadStatus],
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}

export function useSubscription() {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error("useSubscription must be used within SubscriptionProvider");
  return ctx;
}
