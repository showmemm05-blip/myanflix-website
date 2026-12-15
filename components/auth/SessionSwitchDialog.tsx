"use client";

import { Dialog } from "@base-ui/react/dialog";
import Image from "next/image";
import { useRef, useState } from "react";
import { useLanguage } from "@/lib/context/language-context";
import { ApiError, type SessionSwitch } from "@/services/api/apiClient";
import styles from "./SessionSwitchDialog.module.css";

interface Props {
  currentPlatform: SessionSwitch["currentPlatform"];
  onConfirm: () => Promise<void>;
  onDismiss: (expired: boolean) => void;
}

function Device({ phone, label, destination = false }: {
  phone: boolean;
  label: string;
  destination?: boolean;
}) {
  return (
    <div className={styles.device}>
      <div className={styles.object}>
        <div className={phone ? styles.phone : styles.laptop}>
          <Image src="/art/auth/switch-devices.png" alt="" unoptimized loading="eager"
            width={1774} height={887} draggable={false} />
        </div>
        {destination && (
          <svg className={styles.check} viewBox="0 0 24 24">
            <path d="m6 12 4 4 8-8" fill="none" stroke="white" strokeWidth="3" />
          </svg>
        )}
      </div>
      <span>{label}</span>
    </div>
  );
}

function Transfer() {
  return (
    <svg className={styles.flow} viewBox="0 0 120 64" preserveAspectRatio="none" fill="none">
      <defs>
        <linearGradient id="switch-flow">
          <stop stopColor="#d10b2b" stopOpacity="0" />
          <stop offset=".56" stopColor="#ff203e" />
          <stop offset="1" stopColor="#ff807d" />
        </linearGradient>
      </defs>
      <g stroke="url(#switch-flow)">
        <path d="M0 13 C50 13 61 39 103 32 M0 55 C68 54 58 29 103 32" opacity=".62" />
        <path d="M0 22 C57 22 50 41 103 32 M0 46 C42 47 54 28 103 32" />
        <path d="M0 32 H106" strokeWidth="2.5" className={styles.pulse} />
      </g>
      <path d="M77 32H111 M102 23L111 32 102 41" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function SessionSwitchDialog({ currentPlatform, onConfirm, onDismiss }: Props) {
  const { t } = useLanguage();
  const copy = t.auth.deviceSwitch;
  const [state, setState] = useState<"idle" | "pending" | "failed" | "done">("idle");
  const locked = useRef(false);
  const busy = state === "pending" || state === "done";
  const mobile = currentPlatform === "MOBILE";
  const web = currentPlatform === "WEB";

  function dismiss(expired = false) {
    if (locked.current) return;
    locked.current = true;
    onDismiss(expired);
  }

  async function confirm() {
    if (locked.current) return;
    locked.current = true;
    setState("pending");
    try {
      await onConfirm();
      setState("done");
    } catch (error) {
      locked.current = false;
      if (error instanceof ApiError && (error.code === "SESSION_SWITCH_EXPIRED" || error.status === 401)) {
        dismiss(true);
        return;
      }
      setState("failed");
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) dismiss(); }}>
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.backdrop} />
        <Dialog.Popup initialFocus={false} className={styles.panel}>
          <div aria-hidden className={styles.stage} data-pair={web ? "browsers" : "mixed"}>
            <Device phone={!web} label={mobile ? copy.app : web ? copy.website : copy.other} />
            <Transfer />
            <Device phone={false} label={copy.here} destination />
          </div>
          <Dialog.Title className={styles.title}>{copy.title}</Dialog.Title>
          <Dialog.Description className={styles.description}>
            {mobile ? copy.mobile : web ? copy.web : copy.unknown}
          </Dialog.Description>
          {state === "failed" && <p role="alert" className={styles.error}>{copy.failed}</p>}
          <button type="button" disabled={busy} aria-busy={state === "pending"}
            className={styles.confirm} onClick={confirm}>
            {state === "pending" && <span className={styles.spinner} />}
            {state === "done" && <span aria-hidden>✓</span>}
            {copy.action}
          </button>
          <button type="button" disabled={busy} onClick={() => dismiss()} className={styles.cancel}>
            {t.common.cancel}
          </button>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
