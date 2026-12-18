"use client";

import { useRef, type ComponentPropsWithoutRef, type Ref } from "react";
import Link from "next/link";
import { ChevronLeft, Search, X } from "lucide-react";

import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { searchText } from "@/lib/i18n/sections/search";

type Props = Omit<ComponentPropsWithoutRef<"input">, "type" | "value" | "className"> & {
  value: string;
  placeholder: string;
  onClear: () => void;
  backHref?: string;
  onBack?: () => void;
  anchorRef?: Ref<HTMLDivElement>;
};

const BACK = "app-search-pill grid size-11 shrink-0 cursor-pointer place-items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link";

/** Keep the input mounted as the active search gains results and a Back action. */
export function MediaSearchField({ value, placeholder, onClear, backHref = "/media", onBack, anchorRef, children, ...input }: Props) {
  const { t } = useLanguage();
  const sx = useSection(searchText);
  const inputRef = useRef<HTMLInputElement>(null);

  function reset(action: () => void) {
    action();
    inputRef.current?.focus();
  }

  return (
    <div className="flex w-full max-w-[800px] items-center gap-2">
      {onBack ? (
        <button type="button" aria-label={sx.backToSearch} className={BACK} onClick={() => reset(onBack)}>
          <ChevronLeft size={22} aria-hidden />
        </button>
      ) : (
        <Link href={backHref} aria-label={t.common.back} className={BACK}>
          <ChevronLeft size={22} aria-hidden />
        </Link>
      )}
      <div ref={anchorRef} className="relative min-w-0 flex-1">
        <div className="app-search-pill flex h-11 items-center gap-3 px-4 focus-within:border-link!">
          <Search size={21} aria-hidden className={input["aria-busy"] ? "animate-pulse text-link" : undefined} />
          <input
            {...input}
            ref={inputRef}
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            value={value}
            aria-label={placeholder}
            placeholder={placeholder}
            className="h-full min-w-0 flex-1 appearance-none bg-transparent text-base text-fg outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {value && (
            <button type="button" onClick={() => reset(onClear)} aria-label={t.browse.clearSearch}
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full">
              <X size={18} aria-hidden />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
