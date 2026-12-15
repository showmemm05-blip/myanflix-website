"use client";

import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { walletText } from "@/lib/i18n/sections/wallet";
import { CheckIcon, CloseIcon } from "@/components/system/icons";

export type LedgerStatus = "PENDING" | "APPROVED" | "REJECTED" | "COMPLETED" | "FAILED" | "REFUNDED";

const TONE: Record<LedgerStatus, string> = {
  PENDING: "text-pending",
  APPROVED: "text-money",
  COMPLETED: "text-fg-faint",
  REJECTED: "text-danger",
  FAILED: "text-danger",
  REFUNDED: "text-danger",
};

export function WalletStatus({ status }: { status: LedgerStatus }) {
  const { t } = useLanguage();
  const w = useSection(walletText);
  const label = status === "REFUNDED" ? w.refunded : t.status[status.toLowerCase() as Lowercase<Exclude<LedgerStatus, "REFUNDED">>];
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-bold leading-4", TONE[status])}>
      {status === "PENDING" && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />}
      {status === "APPROVED" && <CheckIcon size={12} aria-hidden />}
      {(status === "FAILED" || status === "REJECTED" || status === "REFUNDED") && <CloseIcon size={12} aria-hidden />}
      {label}
    </span>
  );
}
