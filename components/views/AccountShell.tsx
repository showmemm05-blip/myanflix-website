"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useLanguage } from "@/lib/context/language-context";

export function LibraryHeader({ title, aside }: { title: ReactNode; aside?: ReactNode }) {
  const { t } = useLanguage();
  return (
    <header className="app-content-width pt-5 desk:pt-8">
      <Link href="/profile" aria-label={t.common.back} className="app-search-pill mb-3 grid size-11 place-items-center">
        <ChevronLeft size={22} aria-hidden />
      </Link>
      <h1 className="text-title text-fg">{title}</h1>
      {aside && <p className="mt-1.5 text-sm text-fg-muted nums">{aside}</p>}
    </header>
  );
}
