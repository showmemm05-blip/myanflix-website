import { ApiError } from "./apiClient";

function newKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // randomUUID requires HTTPS, while the LAN development site can use getRandomValues.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// IndexedDB readwrite transactions serialize simultaneous tabs. Wait for the
// transaction to commit before sending a request. No form values are stored.
function updateIntent(slot: string, action: "read" | "obtain" | { complete: string }): Promise<string> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("myanflix-wallet-intents", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("pending");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("pending", action === "read" ? "readonly" : "readwrite");
      const store = tx.objectStore("pending");
      const read = store.get(slot);
      let key: string;
      read.onsuccess = () => {
        if (action === "read") {
          key = typeof read.result === "string" ? read.result : "";
        } else if (typeof action === "object") {
          key = action.complete;
          if (read.result === key) store.delete(slot);
        } else {
          key = typeof read.result === "string" ? read.result : newKey();
          if (read.result !== key) store.put(key, slot);
        }
      };
      tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Could not save the wallet request.")); };
      tx.oncomplete = () => { db.close(); resolve(key); };
    };
  });
}

export async function hasPendingWalletIntent(userId: string | undefined, operation: "withdrawal" | "subscription") {
  return Boolean(userId && await updateIntent(`${userId}:${operation}`, "read"));
}

export async function withWalletIntent<T>(
  userId: string | undefined,
  operation: "withdrawal" | "subscription",
  send: (key: string) => Promise<T>,
): Promise<T> {
  if (!userId) throw new ApiError("Sign in required.", 401);
  const slot = `${userId}:${operation}`;
  const key = await updateIntent(slot, "obtain");
  let result: T;
  try {
    result = await send(key);
  } catch (error) {
    if (error instanceof ApiError && error.code === "WALLET_INTENT_CONFLICT") {
      await updateIntent(slot, { complete: key });
    }
    throw error;
  }
  await updateIntent(slot, { complete: key });
  return result;
}
