"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CirclePlay, Ticket } from "lucide-react";

import { HomeIcon, WalletIcon, type IconProps } from "@/components/system/icons";
import { activeShellTab, hasPhoneDock, SHELL_TAB_HREF, type ShellTab } from "@/components/system/nav";
import { useLanguage } from "@/lib/context/language-context";
import { useSection } from "@/lib/i18n/sections/define";
import { shellText } from "@/lib/i18n/sections/shell";
import { cn } from "@/lib/utils";

/** The native app's four equally sized tabs and sliding glass selection. */
export function Dock() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const s = useSection(shellText);
  const active = activeShellTab(pathname);

  const tabs: Array<{ key: ShellTab; label: string; Icon: (p: IconProps) => React.ReactElement }> = [
    { key: "home", label: t.nav.home, Icon: HomeIcon },
    { key: "media", label: t.nav.media, Icon: (props) => <CirclePlay {...props} /> },
    { key: "lottery", label: s.lottery, Icon: (props) => <Ticket {...props} /> },
    { key: "wallet", label: t.nav.wallet, Icon: WalletIcon },
  ];

  if (!active || !hasPhoneDock(pathname)) return null;
  const activeIndex = tabs.findIndex((tab) => tab.key === active);

  return (
    <nav
      aria-label={s.mainNav}
      className="app-phone-dock desk:hidden"
    >
      <span aria-hidden className="app-phone-dock-lens" style={{ transform: `translateX(${activeIndex * 100}%)` }} />
      {tabs.map(({ key, label, Icon }) => {
        const on = key === active;
        return (
          <Link
            key={key}
            href={SHELL_TAB_HREF[key]}
            aria-current={on ? "page" : undefined}
            className={cn(
              "app-phone-dock-link",
              on && "text-white",
            )}
          >
            <Icon size={24} aria-hidden strokeWidth={1.75} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
