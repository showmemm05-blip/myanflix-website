"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, ChevronLeft, Globe, Info, KeyRound, LockKeyhole, LogOut, MessageCircle, Pencil, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { initialsOf } from "@/components/cards/PersonDisc";
import { DeleteAccountDialog } from "@/components/dialogs/DeleteAccountDialog";
import { SubscribeDialog } from "@/components/dialogs/SubscribeDialog";
import { useShellFeedback } from "@/components/layout/shell-context";
import { ProfileEditDialog } from "@/components/profile/ProfileEditDialog";
import { ProfilePasswordForm } from "@/components/profile/ProfileSections";
import { BookmarkIcon, ChevronRightIcon, CrownIcon, HistoryIcon, WalletIcon } from "@/components/system/icons";
import { LanguageSwitch } from "@/components/system/LanguageSwitch";
import { Modal } from "@/components/system/Modal";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { WithdrawalCodeDialog } from "@/components/withdrawal-code/WithdrawalCodeDialog";
import { authErrorMessage } from "@/lib/auth/auth-errors";
import { useLanguage } from "@/lib/context/language-context";
import { formatKyat } from "@/lib/currency";
import { useSection } from "@/lib/i18n/sections/define";
import { aboutText } from "@/lib/i18n/sections/about";
import { downloadsText } from "@/lib/i18n/sections/downloads";
import { libraryText, monthYear, shortDate } from "@/lib/i18n/sections/library";
import { shellText } from "@/lib/i18n/sections/shell";
import { cn } from "@/lib/utils";
import { ApiError } from "@/services/api/apiClient";
import { paymentService } from "@/services/api/paymentService";
import { ACCOUNT_DELETE_REFUSALS, profileService } from "@/services/api/profileService";
import { WITHDRAWAL_CODE_STATUS_KEY, withdrawalCodeService, type WithdrawalCodeStatus } from "@/services/api/withdrawalCodeService";
import type { AppUser } from "@/types/user";

function ProfileGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-black text-fg-muted">{title}</h2>
      <div className="divide-y divide-hairline overflow-hidden rounded-[16px] bg-surface">{children}</div>
    </section>
  );
}

function ProfileRow({ id, href, label, icon: Icon, onClick, disabled, danger }: {
  id?: string;
  href?: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  onClick?: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const classes = cn("flex min-h-[56px] w-full items-center gap-3 px-3.5 text-left text-sm font-bold hover:bg-raised",
    danger ? "text-danger hover:text-danger" : "text-fg hover:text-fg");
  const content = <>
    <Icon size={20} className={cn("shrink-0", !danger && "text-fg-muted")} />
    <span className="flex-1">{label}</span>
    <ChevronRightIcon size={16} className="shrink-0 text-fg-faint" />
  </>;
  return href
    ? <Link id={id} href={href} className={classes}>{content}</Link>
    : <button id={id} type="button" onClick={onClick} disabled={disabled} className={cn(classes, "cursor-pointer disabled:opacity-50")}>{content}</button>;
}

export function ProfileView({ user, onLogout }: { user: AppUser; onLogout: () => void }) {
  const { t, language } = useLanguage();
  const lib = useSection(libraryText);
  const downloads = useSection(downloadsText);
  const shell = useSection(shellText);
  const about = useSection(aboutText);
  const openFeedback = useShellFeedback();
  const queryClient = useQueryClient();
  const [panel, setPanel] = useState<"edit" | "language" | "password" | "subscribe" | "delete" | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeDialog, setCodeDialog] = useState<{ open: boolean; status: WithdrawalCodeStatus | null; key: number }>({ open: false, status: null, key: 0 });
  const { data: wallet } = useQuery({
    queryKey: ["wallet-summary"],
    queryFn: () => paymentService.getWalletSummary(),
    staleTime: 30_000,
  });
  const balance = wallet?.balance ?? user.walletBalance;
  const expiresAt = user.subscriptionExpiresAt ? shortDate(user.subscriptionExpiresAt, language, "long") : null;

  function closePanel(open: boolean) {
    if (!open) setPanel(null);
  }

  async function openCode() {
    if (codeBusy) return;
    setCodeBusy(true);
    try {
      const status = await queryClient.fetchQuery({
        queryKey: WITHDRAWAL_CODE_STATUS_KEY,
        queryFn: () => withdrawalCodeService.getStatus(),
        staleTime: 0,
      });
      setCodeDialog((previous) => ({ open: true, status, key: previous.key + 1 }));
    } catch (error) {
      toast.error(authErrorMessage(error, t));
    } finally {
      setCodeBusy(false);
    }
  }

  async function deleteAccount() {
    if (deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await profileService.deleteAccount();
    } catch (error) {
      const key = error instanceof ApiError
        ? ACCOUNT_DELETE_REFUSALS[error.message as keyof typeof ACCOUNT_DELETE_REFUSALS]
        : undefined;
      setDeleteError(key ? t.settings[key] : t.common.somethingWentWrong);
      setDeleteBusy(false);
      return;
    }
    toast.success(t.settings.deleteDone);
    onLogout();
  }

  return (
    <div className="app-content-width max-w-[1080px] space-y-5 py-4 desk:py-8">
      <header className="flex items-center gap-3">
        <Link href="/" aria-label={t.common.back} className="app-search-pill grid size-11 shrink-0 place-items-center"><ChevronLeft size={22} /></Link>
        <h1 className="text-xl font-black desk:text-title">{t.profile.title}</h1>
      </header>
      <div className="flex items-center gap-4 desk:gap-6">
        <Avatar className="size-[78px] shrink-0 bg-avatar text-2xl font-black text-avatar-ink desk:size-24">
          {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
          <AvatarFallback className="bg-transparent text-inherit">{initialsOf(user.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h2 className="break-words text-[26px] leading-tight font-black">{user.name}</h2>
          <p className="mt-1 text-xs text-fg-muted">{t.profile.memberSince(monthYear(user.joinDate, language))}</p>
          <button type="button" onClick={() => setPanel("edit")}
            className="mt-2 flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-hairline-strong px-3 text-xs font-bold">
            <Pencil size={13} aria-hidden />{t.profile.editProfile}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 divide-x divide-hairline rounded-[16px] bg-surface">
        <div className="p-3.5 desk:p-5">
          <p className="flex items-center gap-1.5 text-xs text-fg-muted"><CrownIcon size={17} className="text-gold" />{lib.subscriptionHeading}</p>
          <p className="mt-1 break-words text-base font-black">{user.isSubscribed ? t.badges.premium : t.profile.notSubscribed}</p>
          {user.isSubscribed && expiresAt && <p className="mt-0.5 text-xs text-fg-body">{t.profile.subscriptionActive(expiresAt)}</p>}
          {!user.isSubscribed && <button type="button" onClick={() => setPanel("subscribe")}
            className="mt-2 min-h-8 cursor-pointer rounded-lg bg-gold px-2.5 text-xs font-black text-gold-ink">{t.watchlist.subscribeCta}</button>}
        </div>
        <Link href="/wallet" className="block p-3.5 hover:text-fg desk:p-5">
          <span className="flex items-center gap-1.5 text-xs text-fg-muted"><WalletIcon size={17} className="text-money" />{t.profile.walletBalance}</span>
          <span className="mt-1 block break-words text-base font-black text-money">{formatKyat(balance)}</span>
        </Link>
      </div>
      <div className="grid items-start gap-5 desk:grid-cols-2">
        <ProfileGroup title={lib.yourLibrary}>
          <ProfileRow href="/watchlist" label={shell.myList} icon={BookmarkIcon} />
          <ProfileRow href="/watch-history" label={lib.watchHistory} icon={HistoryIcon} />
          <ProfileRow href="/downloads" label={downloads.title} icon={Download} />
        </ProfileGroup>
        <ProfileGroup title={lib.languageDisplay}>
          <ProfileRow id="s-language" label={t.settings.languageLabel} icon={Globe} onClick={() => setPanel("language")} />
        </ProfileGroup>
        <ProfileGroup title={lib.helpPrivacy}>
          <ProfileRow label={shell.helpFeedback} icon={MessageCircle} onClick={openFeedback} />
          <ProfileRow href="/privacy" label={shell.privacy} icon={ShieldCheck} />
          <ProfileRow href="/about" label={about.title} icon={Info} />
        </ProfileGroup>
        <ProfileGroup title={shell.account}>
          <ProfileRow id="s-password" label={t.profile.passwordSection} icon={LockKeyhole} onClick={() => setPanel("password")} />
          <ProfileRow id="s-code" label={t.withdrawalCode.settingsSection} icon={KeyRound} disabled={codeBusy} onClick={() => void openCode()} />
          <ProfileRow id="s-delete" label={t.settings.deleteAccount} icon={Trash2} danger onClick={() => { setDeleteError(null); setPanel("delete"); }} />
        </ProfileGroup>
      </div>
      <button type="button" className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-danger" onClick={onLogout}>
        <LogOut size={18} aria-hidden />{t.profile.logOut}
      </button>

      <ProfileEditDialog user={user} open={panel === "edit"} onOpenChange={closePanel} />
      <SubscribeDialog open={panel === "subscribe"} onOpenChange={closePanel} />
      <Modal open={panel === "language"} onOpenChange={closePanel} title={t.settings.languageLabel} size="sm">
        <LanguageSwitch className="[&>button]:h-11" />
      </Modal>
      <Modal open={panel === "password"} onOpenChange={closePanel} title={t.profile.passwordSection} dismissible={!passwordBusy}>
        <ProfilePasswordForm idPrefix="profile-password" onBusyChange={setPasswordBusy} />
      </Modal>
      <WithdrawalCodeDialog open={codeDialog.open} status={codeDialog.status} flowKey={codeDialog.key}
        onOpenChange={(open) => setCodeDialog((previous) => ({ ...previous, open }))} />
      <DeleteAccountDialog open={panel === "delete"} onOpenChange={closePanel} walletBalance={balance}
        isDeleting={deleteBusy} error={deleteError} onConfirm={() => void deleteAccount()} />
    </div>
  );
}

export function ProfileViewSkeleton() {
  return (
    <div aria-busy="true" className="app-content-width max-w-[1080px] space-y-5 py-8">
      <div className="mq-skeleton h-8 w-32 rounded-lg" />
      <div className="mq-skeleton size-20 rounded-full" />
      <div className="mq-skeleton h-24 rounded-2xl" />
      <div className="grid gap-4 desk:grid-cols-2">
        <div className="mq-skeleton h-36 rounded-2xl" />
        <div className="mq-skeleton h-36 rounded-2xl" />
      </div>
    </div>
  );
}
