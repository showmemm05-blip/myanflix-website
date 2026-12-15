"use client";

import type { ReactNode } from "react";
import { Artwork } from "@/components/system/Artwork";
import { cn } from "@/lib/utils";

export function AuthLayout({ children, recovery = false }: { children: ReactNode; recovery?: boolean }) {
  return (
    <div className={cn(
      "grid min-h-svh grid-cols-1 desk:[margin-top:calc(-1*var(--shell-bar-h))]",
      recovery && "desk:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]",
    )}>
      {recovery && (
        <div aria-hidden className="relative overflow-hidden bg-ground max-desk:hidden">
          <Artwork src="/art/mobile/movie-cinema.jpg" seed="MyanFlix" sizes="52vw" variant="hero" zoomOnHover={false} />
          <div className="absolute inset-0 bg-linear-to-b from-ground/65 via-transparent to-ground/60" />
        </div>
      )}
      <div className={cn(
        "app-auth-form relative flex min-w-0 flex-col items-center px-6 desk:justify-center desk:px-gutter desk:pt-[calc(var(--shell-bar-h)+32px)] desk:pb-16",
        recovery ? "app-auth-recovery" : "app-auth-sign-in justify-center",
      )}>
        <div className="w-full max-w-[432px]">{children}</div>
      </div>
    </div>
  );
}
