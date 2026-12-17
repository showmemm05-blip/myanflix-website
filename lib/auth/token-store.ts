/**
 * In-memory access tokens + two pub-sub hooks so apiClient can
 * talk to AuthContext without a circular import between the two modules:
 *  - onUnauthorized: force a logout when a refresh attempt fails.
 *  - onTokensChanged: fires after every setTokens()/clear(), so the socket
 *    can be re-handshaked with the rotated access token instead of keeping
 *    the one it was created with (which the gateway rejects as "jwt expired"
 *    on the next reconnect once the 15-minute lifetime has passed).
 */
import type { AppUser } from "@/types/user";

const USER_KEY = "myanflix_user";

function isBrowser() {
  return typeof window !== "undefined";
}

// Only a non-credential cookie selector survives reload. It cannot be
// exchanged without the matching API-origin HttpOnly cookie.
const SESSION_KEY = "myanflix_browser_session";
let access: string | null = null;
let selector: string | null = null;
if (isBrowser()) {
  window.localStorage.removeItem("myanflix_access_token");
  window.localStorage.removeItem("myanflix_refresh_token");
  selector = window.localStorage.getItem(SESSION_KEY);
  window.addEventListener?.("storage", (event) => {
    if ((event.key === SESSION_KEY || !event.key) && selector !== window.localStorage.getItem(SESSION_KEY)) {
      // A different login must get its own query cache, socket and download owner.
      access = null;
      window.location.reload();
    }
  });
}

function storeSession(token: string, handle: string) {
  access = token;
  selector = handle;
  if (/^cookie\.[0-9a-f-]{36}$/.test(handle)) window.localStorage.setItem(SESSION_KEY, handle);
  else window.localStorage.removeItem(SESSION_KEY);
}

export const tokenStore = {
  getAccessToken(): string | null {
    return access;
  },
  getRefreshToken(): string | null {
    return selector;
  },

  getUser(): AppUser | null {
    if (!isBrowser()) return null;
    const raw = window.localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AppUser;
    } catch {
      return null;
    }
  },

  setTokens(accessToken: string, refreshToken: string): void {
    if (!isBrowser()) return;
    storeSession(accessToken, refreshToken);
    notifyTokensChanged(accessToken);
  },

  setUser(user: AppUser): void {
    if (!isBrowser()) return;
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  clear(): void {
    if (!isBrowser()) return;
    access = null;
    selector = null;
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(USER_KEY);
    notifyTokensChanged(null);
  },
};

type UnauthorizedListener = () => void;
const unauthorizedListeners: UnauthorizedListener[] = [];

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.push(listener);
  return () => {
    const index = unauthorizedListeners.indexOf(listener);
    if (index >= 0) unauthorizedListeners.splice(index, 1);
  };
}

export function notifyUnauthorized(): void {
  unauthorizedListeners.forEach((listener) => listener());
}

type TokensChangedListener = (accessToken: string | null) => void;
const tokensChangedListeners: TokensChangedListener[] = [];

/** Subscribe to token writes; `null` means the store was cleared. */
export function onTokensChanged(listener: TokensChangedListener): () => void {
  tokensChangedListeners.push(listener);
  return () => {
    const index = tokensChangedListeners.indexOf(listener);
    if (index >= 0) tokensChangedListeners.splice(index, 1);
  };
}

function notifyTokensChanged(accessToken: string | null): void {
  tokensChangedListeners.forEach((listener) => listener(accessToken));
}
