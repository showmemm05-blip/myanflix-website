import { tokenStore } from "@/lib/auth/token-store";
import { sessionOwner } from "./policy";

export function currentOwner() {
  return sessionOwner(tokenStore.getAccessToken());
}

const prefix = "myanflix-download-expiry:";
export function rememberExpiry(owner: string, expiry: string | null) {
  if (currentOwner() !== owner) return;
  const time = expiry ? Date.parse(expiry) : 0;
  const value = String(Number.isFinite(time) ? time : 0);
  if (localStorage.getItem(prefix + owner) === value) return;
  localStorage.setItem(prefix + owner, value);
  window.dispatchEvent(new Event("myanflix-expiry"));
}

export function savedExpiry(owner: string) {
  return Number(localStorage.getItem(prefix + owner)) || 0;
}
