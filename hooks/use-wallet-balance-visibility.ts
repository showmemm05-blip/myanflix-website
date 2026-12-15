"use client";

import { useSyncExternalStore } from "react";
import { useAuth } from "@/lib/context/auth-context";

const CHANGE = "myanflix:wallet-balance-visibility";
const memory = new Map<string, boolean>();

function subscribe(callback: () => void) {
  window.addEventListener(CHANGE, callback);
  return () => window.removeEventListener(CHANGE, callback);
}

export function useWalletBalanceVisibility() {
  const { user } = useAuth();
  const key = `myanflix:wallet-amounts-hidden:${user?.id ?? ""}`;
  const hidden = useSyncExternalStore(subscribe, () => {
    try {
      return sessionStorage.getItem(key) === "1";
    } catch {
      return memory.get(key) ?? false;
    }
  }, () => false);

  return {
    hidden,
    toggleHidden() {
      const next = !hidden;
      try {
        sessionStorage.setItem(key, next ? "1" : "0");
      } catch {
        memory.set(key, next);
      }
      window.dispatchEvent(new Event(CHANGE));
    },
  };
}
