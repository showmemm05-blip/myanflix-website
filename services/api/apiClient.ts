/**
 * Axios client wired up to the real MyanFlix NestJS backend. Attaches the
 * stored access token, and transparently retries once (via a single-flight
 * refresh) on a 401 before giving up.
 *
 * Every endpoint responds with `{ success: true, data }` on success or
 * `{ success: false, message }` on failure — this client unwraps that
 * envelope so callers just get `data` back (or a thrown ApiError). A few
 * refusals also carry a stable `code` (plus e.g. `triesLeft`/`lockedUntil`);
 * the ApiError keeps those too.
 */
import axios, {
  type AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import { tokenStore, notifyUnauthorized } from "@/lib/auth/token-store";
import { isRefreshRefusal } from "@/lib/auth/session-errors";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001/api";

/** Backend origin (no /api suffix) — resolves relative asset paths like /storage/... into absolute URLs. */
export const API_ORIGIN = new URL(API_BASE_URL).origin;

/**
 * Which client this is, as the backend's `ClientPlatform` enum spells it.
 *
 * The server stamps it onto everything it records about a request (comments,
 * feedback, searches, sessions, watch activity) so the admin can tell website
 * traffic from app traffic. It falls back to a user-agent sniff when the
 * header is missing, so this is an accuracy improvement rather than a
 * requirement — which is exactly why it goes on EVERY request, including the
 * unauthenticated ones, instead of only where it seems interesting.
 */
export const CLIENT_PLATFORM = "WEB";
export const CLIENT_PLATFORM_HEADER = "X-Client-Platform";

/**
 * What a coded backend refusal carries next to `message` (CodedHttpException:
 * `{ success: false, message, code, ...extra }`). Most errors have none of
 * these — only the ones whose callers must branch on the reason (today: the
 * withdrawal code) do.
 */
export interface SessionSwitch {
  currentPlatform: "MOBILE" | "WEB" | "UNKNOWN";
  switchToken: string;
}

export interface ApiErrorDetails {
  sessionSwitch?: SessionSwitch;
  /** Stable reason, e.g. "WITHDRAWAL_CODE_WRONG". Branch on this, never on `message`. */
  code?: string;
  /** Wrong withdrawal-code tries left before the lock (0 while locked). */
  triesLeft?: number;
  maxTries?: number;
  /** ISO time a locked withdrawal code opens again. */
  lockedUntil?: string;
}

export class ApiError extends Error {
  declare readonly sessionSwitch?: SessionSwitch;
  status: number;
  code?: string;
  triesLeft?: number;
  maxTries?: number;
  lockedUntil?: string;

  constructor(message: string, status: number, details: ApiErrorDetails = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = details.code;
    // Keep the short-lived credential out of serialized error reports.
    if (details.sessionSwitch) Object.defineProperty(this, "sessionSwitch", { value: details.sessionSwitch });
    this.triesLeft = details.triesLeft;
    this.maxTries = details.maxTries;
    this.lockedUntil = details.lockedUntil;
  }
}

/** The coded fields of an error body, each kept only when it has the expected type. */
function errorDetails(body: unknown): ApiErrorDetails {
  if (!body || typeof body !== "object") return {};
  const b = body as Record<string, unknown>;
  return {
    sessionSwitch: b.code === "SESSION_SWITCH_REQUIRED" &&
      typeof b.switchToken === "string" && /^[A-Za-z0-9_-]{43}$/.test(b.switchToken)
      ? {
          switchToken: b.switchToken,
          currentPlatform: b.currentPlatform === "WEB" || b.currentPlatform === "MOBILE"
            ? b.currentPlatform : "UNKNOWN",
        }
      : undefined,
    code: typeof b.code === "string" ? b.code : undefined,
    triesLeft: typeof b.triesLeft === "number" ? b.triesLeft : undefined,
    maxTries: typeof b.maxTries === "number" ? b.maxTries : undefined,
    lockedUntil: typeof b.lockedUntil === "string" ? b.lockedUntil : undefined,
  };
}

interface RequestOptions extends Omit<AxiosRequestConfig, "params"> {
  params?: object;
  /** Skip attaching the access token / triggering refresh-on-401 (auth endpoints). */
  skipAuth?: boolean;
}

/**
 * The slice of `RequestOptions` a *service method* takes from its caller.
 *
 * React Query hands its `AbortSignal` to the query function; a service that
 * accepts this can pass it the rest of the way down to axios, which is what
 * makes a superseded search actually stop instead of running to completion.
 */
export interface RequestSignalOptions {
  signal?: AbortSignal;
}

/**
 * The canonical wire format for array params: CSV, one key per facet
 * (`genres=Action,Drama`), which is what the backend's ToStringArray
 * decorator normalizes from and what deep links spell by hand. Empty
 * arrays, empty strings and undefined are dropped so the URL only carries
 * what actually narrows the query.
 */
export function toCsvParams(
  query: Record<string, unknown>,
): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      const joined = value.filter((v) => v !== "" && v != null).join(",");
      if (joined) params[key] = joined;
      continue;
    }
    if (typeof value === "string") {
      if (value !== "") params[key] = value;
      continue;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      params[key] = value;
    }
  }
  return params;
}

/**
 * How long a READ (GET) may wait for an answer before it fails. Without one,
 * a stalled connection (weak signal, a server mid-restart) left spinners up
 * forever: React Query only retries after a failure, and none ever came. A
 * timeout fails as status 0 ("no answer"), which isTransientStatus treats as
 * "server unreachable" — the session is kept, and the query simply retries.
 *
 * Writes (POST/PUT/PATCH/DELETE) deliberately get NO default timeout, as
 * before: a deposit, withdrawal, purchase or subscription that the server
 * finishes after the client gave up would show "Couldn't reach MyanFlix" for
 * an action that went through — and invite a second, duplicate attempt.
 * The token refresh and file uploads set their own timeouts below.
 */
export const REQUEST_TIMEOUT_MS = 20_000;
/** File uploads (the profile photo) get longer: a slow phone link needs it. */
export const UPLOAD_TIMEOUT_MS = 120_000;

const axiosClient = axios.create({ baseURL: API_BASE_URL });

axiosClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  // Outside the skipAuth branch on purpose: the platform of a request has
  // nothing to do with whether it carries a token, and the public routes
  // (peak users, a title's comment thread) are web traffic too.
  config.headers.set(CLIENT_PLATFORM_HEADER, CLIENT_PLATFORM);

  if (config.url?.startsWith("/auth/")) {
    config.withCredentials = true;
    config.headers.set("X-Myanflix-Session", "cookie");
  }
  const skipAuth = (config as RequestOptions).skipAuth;
  if (!skipAuth) {
    const token = tokenStore.getAccessToken();
    if (token) config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

// Serialize rotating the cookie across tabs as well as within one tab.
async function withRefreshLock<T>(work: () => Promise<T>): Promise<T> {
  return typeof navigator !== "undefined" && navigator.locks
    ? navigator.locks.request("myanflix-refresh", work) : work();
}

let refreshPromise: Promise<string | null> | null = null;

/** axios reports a timeout as ECONNABORTED (or ETIMEDOUT with clarifyTimeoutError). */
function isTimeout(err: AxiosError): boolean {
  return err.code === "ECONNABORTED" || err.code === "ETIMEDOUT";
}

/** What a caller sees when the refresh could not reach a verdict (H-20). */
const SERVER_UNREACHABLE_MESSAGE =
  "Couldn't reach MyanFlix. Check your connection and try again.";

/** Any thrown value as the ApiError every caller of this client expects. */
function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (axios.isAxiosError(err) && !err.response && isTimeout(err)) {
    // No answer in time: status 0, like any other "never reached the server".
    return new ApiError(SERVER_UNREACHABLE_MESSAGE, 0);
  }
  if (axios.isAxiosError(err)) {
    return new ApiError(
      err.response?.data?.message ?? err.message,
      err.response?.status ?? 0,
      errorDetails(err.response?.data),
    );
  }
  return new ApiError("Request failed", 0);
}

/**
 * Single-flight access-token refresh. Shared by the 401 retry path below and
 * by lib/socket.ts when the gateway rejects a handshake with an expired JWT —
 * both racing at once still make exactly one POST /auth/refresh. Resolves
 * with the new access token (already written to tokenStore, which notifies
 * onTokensChanged subscribers) or null when the server REFUSED the session.
 *
 * H-20: when the server could not be reached at all (offline, timeout, DNS,
 * 429, a 5xx during a deploy) it REJECTS with a status-0 ApiError instead,
 * and the stored tokens are left exactly as they were — that is not a dead
 * session, and the next attempt may well succeed.
 */
export function refreshAccessToken(): Promise<string | null> {
  refreshPromise ??= withRefreshLock(performRefresh).finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

/**
 * Cross-tab guard. The token store is shared localStorage, and the backend
 * accepts each refresh token exactly once — so when two tabs refresh at the
 * same moment, the loser's 401 is not a dead session: the winner has (or is
 * about to have) written a fresh pair. If the stored refresh token is no
 * longer the one we sent, hand back the access token the winner stored
 * instead of null, so the loser retries instead of clearing the store.
 */
function tokenRotatedByAnotherTab(sent: string): string | null {
  const stored = tokenStore.getRefreshToken();
  return stored && stored !== sent ? tokenStore.getAccessToken() : null;
}

async function performRefresh(): Promise<string | null> {
  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) return null;

  try {
    // Bare `axios`, not `axiosClient` — a refresh must never re-enter the
    // interceptor that could trigger another refresh. That also means the
    // platform header has to be set by hand here.
    const response = await axios.post(
      `${API_BASE_URL}/auth/refresh`,
      { refreshToken },
      {
        withCredentials: true,
        headers: { [CLIENT_PLATFORM_HEADER]: CLIENT_PLATFORM, "X-Myanflix-Session": "cookie" },
        // A stalled refresh would hold every waiting request with it. A
        // timeout has no response, so it is not a refusal: the tokens are
        // kept and a status-0 error goes back (see the catch below).
        timeout: REQUEST_TIMEOUT_MS,
      },
    );
    const nextAccessToken: string | undefined =
      response.data?.data?.accessToken;
    const nextRefreshToken: string | undefined =
      response.data?.data?.refreshToken;
    if (!nextAccessToken || !nextRefreshToken) {
      // A 2xx with no token pair is not the backend refusing anything (it
      // answers a refusal with 401) — typically a captive portal's HTML
      // page. No verdict, so the session is kept.
      const rotated = tokenRotatedByAnotherTab(refreshToken);
      if (rotated) return rotated;
      throw new ApiError(SERVER_UNREACHABLE_MESSAGE, 0);
    }

    if (tokenStore.getRefreshToken() !== refreshToken) return tokenRotatedByAnotherTab(refreshToken);
    tokenStore.setTokens(nextAccessToken, nextRefreshToken);
    return nextAccessToken;
  } catch (err) {
    // Whatever went wrong here, a pair another tab stored meanwhile is the
    // answer — it is newer than the token this request sent.
    const rotated = tokenRotatedByAnotherTab(refreshToken);
    if (rotated) return rotated;
    // Only the server refusing the refresh token ends the session.
    const status = axios.isAxiosError(err) ? err.response?.status : undefined;
    if (isRefreshRefusal(status)) return null;
    throw new ApiError(SERVER_UNREACHABLE_MESSAGE, 0);
  }
}

/** Whether the request that failed actually carried a bearer token. */
function sentWithAuthorization(err: AxiosError): boolean {
  const headers = err.config?.headers;
  if (!headers) return false;
  const value =
    typeof headers.get === "function"
      ? headers.get("Authorization")
      : (headers as Record<string, unknown>).Authorization;
  return Boolean(value);
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  try {
    if (!options.skipAuth && !tokenStore.getAccessToken() && tokenStore.getRefreshToken()) {
      if (!(await refreshAccessToken())) {
        tokenStore.clear();
        notifyUnauthorized();
        throw new ApiError("Your session has expired.", 401);
      }
    }
    const response = await axiosClient.request({ url: path, ...options });
    if (response.data?.success === false) {
      throw new ApiError(
        response.data.message ?? "Request failed",
        response.status,
        errorDetails(response.data),
      );
    }
    return (response.data?.data ?? response.data) as T;
  } catch (err) {
    // A cancelled request is not a failure — it's a caller (React Query)
    // aborting a request whose answer nobody wants any more. Rethrow it
    // untouched so it stays recognisable as a cancellation; dressed up as an
    // ApiError it would look like a real error to anything that reports one.
    if (axios.isCancel(err)) throw err;

    if (
      !axios.isAxiosError(err) ||
      err.response?.status !== 401 ||
      options.skipAuth
    ) {
      throw toApiError(err);
    }

    // A guest hitting a members-only endpoint is not an expired session:
    // nothing was sent, nothing can be refreshed, and there is no store to
    // clear. Wiping the cache here is what used to send every public query
    // on the page into a 401 → wipe → refetch loop. Surface it as a plain
    // 401 the caller can render as "sign in required" instead.
    if (
      !sentWithAuthorization(err) &&
      !tokenStore.getAccessToken() &&
      !tokenStore.getRefreshToken()
    ) {
      throw new ApiError("Sign in required.", 401);
    }

    // Rejects (status 0) when the refresh never reached a verdict — the
    // tokens are kept and the caller (React Query) simply retries later.
    const newToken = await refreshAccessToken();

    if (!newToken) {
      tokenStore.clear();
      notifyUnauthorized();
      throw new ApiError("Your session has expired. Please log in again.", 401);
    }

    let retryResponse;
    try {
      retryResponse = await axiosClient.request({
        url: path,
        ...options,
        headers: { ...options.headers, Authorization: `Bearer ${newToken}` },
      });
    } catch (retryErr) {
      if (axios.isCancel(retryErr)) throw retryErr;
      // Same contract as the first attempt: callers get an ApiError with the
      // server's message (a 409 refusal, say), never a raw AxiosError.
      throw toApiError(retryErr);
    }
    if (retryResponse.data?.success === false) {
      throw new ApiError(
        retryResponse.data.message ?? "Request failed",
        retryResponse.status,
        errorDetails(retryResponse.data),
      );
    }
    return (retryResponse.data?.data ?? retryResponse.data) as T;
  }
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { timeout: REQUEST_TIMEOUT_MS, ...options, method: "GET" }),
  post: <T>(path: string, data?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "POST", data }),
  /**
   * POST multipart/form-data (file uploads). Content-Type is deliberately NOT
   * set here — axios leaves it to the browser for FormData bodies, which is
   * the only way the boundary parameter gets filled in correctly. Same auth
   * header, envelope unwrap, and refresh-on-401 behavior as every other method.
   */
  postMultipart: <T>(path: string, formData: FormData, options?: RequestOptions) =>
    request<T>(path, { timeout: UPLOAD_TIMEOUT_MS, ...options, method: "POST", data: formData }),
  put: <T>(path: string, data?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PUT", data }),
  patch: <T>(path: string, data?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PATCH", data }),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "DELETE" }),
};
