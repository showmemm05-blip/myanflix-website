"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/context/auth-context";
import { currentOwner, rememberExpiry } from "@/lib/downloads/session";
import { hasOfflineShell, prepareShell } from "@/lib/downloads/shell";

function useOfflineNavigation() {
  const pathname = usePathname();
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    function prime() {
      // A failed warm-up can be retried on reconnect or when a download starts.
      if (navigator.onLine) void prepareShell().catch(() => {});
    }
    prime();
    window.addEventListener("online", prime);
    return () => window.removeEventListener("online", prime);
  }, []);

  useEffect(() => {
    if (pathname === "/downloads") {
      // A prefetched Next link could leave the library without a document request.
      function stayInLibrary(event: MouseEvent) {
        if (navigator.onLine || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[href]");
        if (link && link.origin === location.origin && link.pathname !== "/downloads" && !link.hasAttribute("download") && !link.target) {
          event.preventDefault();
        }
      }
      document.addEventListener("click", stayInLibrary, true);
      return () => document.removeEventListener("click", stayInLibrary, true);
    }

    let active = true;
    async function redirectOffline() {
      if (navigator.onLine || !(await hasOfflineShell().catch(() => false))) return;
      if (!active || navigator.onLine || location.pathname === "/downloads") return;
      active = false;
      // Use the cached document, since the router may need uncached server data.
      location.replace("/downloads");
    }
    function onRestore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      active = true;
      void redirectOffline();
    }
    void redirectOffline();
    window.addEventListener("offline", redirectOffline);
    window.addEventListener("pageshow", onRestore);
    return () => {
      active = false;
      window.removeEventListener("offline", redirectOffline);
      window.removeEventListener("pageshow", onRestore);
    };
  }, [pathname]);
}

export function DownloadSession() {
  useOfflineNavigation();
  const { user } = useAuth();
  const owner = user?.id;
  useEffect(() => {
    if (user) rememberExpiry(user.id, user.isSubscribed ? user.subscriptionExpiresAt : null);
  }, [user]);
  useEffect(() => {
    if (!owner || currentOwner() !== owner) return;
    let stopped = false;
    let cleanup: (() => void) | undefined;
    void import("@/lib/downloads/queue").then(({ startQueue }) => {
      if (!stopped) cleanup = startQueue(owner);
    });
    return () => { stopped = true; cleanup?.(); };
  }, [owner]);
  return null;
}
