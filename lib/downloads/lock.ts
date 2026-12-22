// The server stores a download file scrambled (AES-256-CTR, counted from the
// first byte), so the part that starts at `offset` unlocks on its own with the
// counter at block offset / 16.
export async function openLock(lockKey: string) {
  const raw = Uint8Array.from(atob(lockKey), (c) => c.charCodeAt(0));
  if (raw.length !== 32) throw new Error("lock");
  const key = await crypto.subtle.importKey("raw", raw, "AES-CTR", false, ["decrypt"]);
  return (bytes: ArrayBuffer, offset: number) => {
    const counter = new Uint8Array(16);
    new DataView(counter.buffer).setBigUint64(8, BigInt(offset / 16));
    return crypto.subtle.decrypt({ name: "AES-CTR", counter, length: 64 }, key, bytes);
  };
}
