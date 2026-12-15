import type { ElementType, ReactNode } from "react";
import { AlertCircleIcon } from "@/components/system";
import { cn } from "@/lib/utils";
import { useSection } from "@/lib/i18n/sections/define";
import { walletText } from "@/lib/i18n/sections/wallet";
import { WalletStatus, type LedgerStatus } from "@/components/wallet/status";

/** The icon tile's colour family (Wallet / Transactions boards). */
export type LedgerTone = "inflow" | "outflow" | "buy" | "sub" | "adj" | "logo";

const TONE: Record<LedgerTone, string> = {
  inflow: "bg-money/14 text-money",
  outflow: "bg-info/14 text-info",
  buy: "bg-crimson/16 text-link",
  sub: "bg-gold/16 text-gold",
  adj: "bg-tonal-faint text-fg-body",
  logo: "",
};

/** What a hidden amount shows (the hero's eye button hides every figure). */
export const MASKED_FIGURE = "••••••";

/** "12,500" or "••••••" — the figure without the unit. */
export function figure(amount: number, masked = false): string {
  return masked ? MASKED_FIGURE : Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/**
 * One row shape for every money list (transactions, deposits, withdrawals).
 *
 * Marquee: a 44px tinted icon tile (or the method's logo), the title and a
 * grey detail line, then the amount — green with "+" for money in, white
 * with "−" for money out, in tabular figures — over its status tag. A
 * rejection reason drops under the row in red. Rows have no frame; the
 * list draws a hairline between neighbours.
 */
export function LedgerRow({
  as: Component = "div",
  leading,
  tone = "adj",
  title,
  meta,
  amount,
  credit,
  status,
  note,
  masked = false,
  className,
  columns,
}: {
  /** Render as a different element — `li` inside a real list, for instance. */
  as?: ElementType;
  /** The icon (or logo) inside the 44px tile. */
  leading: ReactNode;
  tone?: LedgerTone;
  title: string;
  meta?: string;
  /** Positive magnitude; sign comes from `credit`. */
  amount: number;
  credit: boolean;
  status?: LedgerStatus;
  /** e.g. a rejection reason — rendered as a red line under the row. */
  note?: string | null;
  /** Hide the figure (the wallet hero's eye button). */
  masked?: boolean;
  className?: string;
  /** Display the entry as a desktop table row. */
  columns?: { type: string; date: string };
}) {
  const w = useSection(walletText);
  const tile = (
    <span aria-hidden className={cn("flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[14px]", TONE[tone])}>
      {leading}
    </span>
  );
  const detail = (
    <div className="min-w-0 flex-1">
      <p className="wrap-anywhere text-[15px] leading-[22px] font-bold text-fg">{title}</p>
      {meta && <p className="mt-0.5 truncate text-[13px] leading-[18px] text-fg-faint nums">{meta}</p>}
    </div>
  );
  const amountText = (
    <span className={cn("text-[15px] leading-[22px] font-extrabold whitespace-nowrap nums", credit ? "text-money" : "text-fg")}>
      {masked && <span className="sr-only">{w.amountHidden}</span>}
      <span aria-hidden={masked || undefined}>{credit ? "+" : "−"}{figure(amount, masked)} Ks</span>
    </span>
  );
  const noteText = note && (
    <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-[18px] text-danger">
      <AlertCircleIcon size={14} className="mt-0.5 shrink-0" />
      <span className="line-clamp-3">{note}</span>
    </p>
  );

  if (columns) {
    return (
      <tr className="border-t border-hairline transition-colors duration-150 hover:bg-tonal-ghost">
        <td className="px-3 py-3">
          <div className="flex items-center gap-3.5">{tile}{detail}</div>
          {noteText && <div className="pl-[58px]">{noteText}</div>}
        </td>
        <td className="px-3 py-3 text-sm wrap-anywhere text-fg-body">{columns.type}</td>
        <td className="px-3 py-3 text-sm text-fg-body nums">{columns.date}</td>
        <td className="px-3 py-3">{status && <WalletStatus status={status} />}</td>
        <td className="px-3 py-3 text-right">{amountText}</td>
      </tr>
    );
  }

  return (
    <Component
      className={cn(
        "relative -mx-2.5 list-none rounded-[12px] px-2.5 py-3 transition-colors duration-150 hover:bg-tonal-ghost",
        className,
      )}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 max-[359px]:grid-cols-[auto_minmax(0,1fr)]">
        {tile}
        {detail}
        <div className="flex flex-col items-end gap-1 max-[359px]:col-start-2 max-[359px]:mt-1 max-[359px]:items-start">
          {amountText}
          {status && <WalletStatus status={status} />}
        </div>
      </div>
      {noteText && <div className="pl-[58px]">{noteText}</div>}
    </Component>
  );
}

/** The loading shape of the row above — same tile, same two text lines. */
export function LedgerRowSkeletons({ count = 5 }: { count?: number }) {
  const widths = [
    ["46%", "30%"],
    ["38%", "24%"],
    ["52%", "34%"],
    ["42%", "28%"],
    ["48%", "32%"],
  ];
  return (
    <div aria-hidden className="flex flex-col">
      {Array.from({ length: count }).map((_, i) => {
        const [w1, w2] = widths[i % widths.length];
        return (
          <div key={i} className="flex h-[72px] items-center gap-3.5">
            <span className="mq-skeleton size-11 shrink-0 rounded-[14px]" />
            <span className="flex flex-1 flex-col gap-2">
              <span className="mq-skeleton h-[13px] rounded-[5px]" style={{ width: w1 }} />
              <span className="mq-skeleton h-[11px] rounded-[5px]" style={{ width: w2 }} />
            </span>
            <span className="flex flex-col items-end gap-2">
              <span className="mq-skeleton h-3.5 w-20 rounded-[5px]" />
              <span className="mq-skeleton h-[18px] w-16 rounded-[4px]" />
            </span>
          </div>
        );
      })}
    </div>
  );
}
