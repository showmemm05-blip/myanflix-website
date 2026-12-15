import Link from "next/link";
import type { ReactNode } from "react";

export function SectionCard({ href, title, line, icon, tone, soon }: {
  href?: string;
  title: string;
  line: string | null;
  icon: ReactNode;
  tone?: "movies" | "series" | "books" | "thai" | "lucky";
  soon?: string;
}) {
  const content = <>
    <span aria-hidden className="app-hub-tile">{icon}</span>
    {soon && <span className="absolute top-3 right-3 rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-bold">{soon}</span>}
    <span className="truncate text-xl leading-normal font-black">{title}</span>
    {line === null
      ? <span aria-hidden className="mq-skeleton mt-1.5 block h-2.5 w-24 max-w-full rounded-full" />
      : <span className="mt-0.5 truncate text-xs text-fg-body">{line}</span>}
  </>;
  return href ? (
    <Link href={href} className="app-hub-card mq-press hover:text-fg" data-tone={tone}>{content}</Link>
  ) : (
    <div className="app-hub-card" data-soon="" aria-disabled="true">{content}</div>
  );
}
