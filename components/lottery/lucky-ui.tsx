"use client";

import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { formatKyat } from "@/lib/currency";
import { lotteryText } from "@/lib/i18n/sections/lottery";
import { useSection } from "@/lib/i18n/sections/define";
import { cn } from "@/lib/utils";
import type { LuckyCampaign } from "@/services/api/lotteryService";

/** Time until `end`, on the server's clock (`offset` = server minus this device). */
export function useTimeLeft(end: string, offset: number) {
  const labels = useSection(lotteryText);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  const minutes = Math.max(0, Math.ceil((Date.parse(end) - now - offset) / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  return { ended: !minutes, duration: labels.duration(days, hours, minutes % 60) };
}

/** Why a draw cannot be bought right now, or null when it can. */
export function useClosedReason() {
  const labels = useSection(lotteryText);
  return (draw: LuckyCampaign) =>
    draw.sold >= draw.last - draw.first + 1 ? labels.soldOut
      : draw.status !== "active" ? labels.salesClosed
      : null;
}

export function Overline({ gold, className, children }: { gold?: boolean; className?: string; children: ReactNode }) {
  return <p className={cn("text-[13px] leading-5 font-bold", gold ? "text-gold" : "text-fg-muted", className)}>{children}</p>;
}

/** Ticket price, tickets left and time left, side by side. */
export function DrawStats({ draw, offset, boxed }: { draw: LuckyCampaign; offset: number; boxed?: boolean }) {
  const labels = useSection(lotteryText);
  const time = useTimeLeft(draw.endsAt, offset);
  const quantity = draw.last - draw.first + 1;
  const items = [
    { label: labels.ticketPrice, value: formatKyat(draw.price), gold: true },
    { label: labels.ticketsLeft, value: `${Math.max(0, quantity - draw.sold).toLocaleString("en-US")} / ${quantity.toLocaleString("en-US")}` },
    { label: labels.endsIn, value: time.ended ? labels.ended : time.duration },
  ];
  return (
    <dl className={cn("grid grid-cols-[1fr_1.3fr_1fr] divide-x divide-hairline", boxed && "rounded-[14px] border border-hairline bg-surface py-3 text-center")}>
      {items.map((item) => (
        <div key={item.label} className={cn("min-w-0 px-2.5 first:pl-0 last:pr-0", boxed && "px-1.5 first:pl-1.5 last:pr-1.5")}>
          <dt className="text-xs leading-5 text-fg-muted">{item.label}</dt>
          <dd className={cn("leading-6 font-extrabold whitespace-nowrap nums", item.value.length > 12 ? "text-[13px] desk:text-[15px]" : "text-[15px]", item.gold ? "text-gold" : "text-fg")}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The double gold border around a winning number. */
export function GoldFrame({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className="rounded-[18px] border border-gold p-[7px]">
      <div className={cn("flex flex-col items-center gap-1 rounded-xl border border-gold/38 bg-surface px-4 py-5 text-center", className)}>
        {children}
      </div>
    </div>
  );
}

export function Ticket({ text, faint }: { text: string; faint?: boolean }) {
  return (
    <span className={cn("inline-grid min-h-9 min-w-13 place-items-center rounded-[9px] border px-2.5 text-sm font-extrabold nums",
      faint ? "border-hairline-strong text-fg-faint" : "border-gold/45 text-fg")}>
      {text}
    </span>
  );
}

export function RemoveTicket({ text, label, sold, disabled, onClick }: {
  text: string;
  label: string;
  sold?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
      className="mq-press flex min-h-10 shrink-0 cursor-pointer items-center gap-2.5 rounded-[10px] border border-gold bg-gold/12 px-3 text-sm font-extrabold text-fg nums disabled:cursor-default disabled:opacity-50">
      <span className={cn(sold && "text-fg-faint line-through")}>{text}</span>
      <X size={14} aria-hidden />
    </button>
  );
}
