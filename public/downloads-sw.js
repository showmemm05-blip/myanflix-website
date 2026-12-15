/* Only the public Downloads shell and its build assets are cached. Media
 * comes from the currently playing tab, which checks its account and expiry
 * before decrypting each part. No decryption keys are stored in the worker. */
const SHELL = "myanflix-shell-v1";
self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function navigate(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const cache = await caches.open(SHELL);
    const saved = await cache.match("/downloads");
    if (!saved) throw error;
    return new URL(request.url).pathname === "/downloads" ? saved : Response.redirect(self.location.origin + "/downloads", 302);
  }
}

function requestPart(client, path, offset) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => { channel.port1.close(); reject(new Error("No player")); }, 20000);
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timer);
      channel.port1.close();
      if (!data) reject(new Error("Playback unavailable"));
      else resolve(data);
    };
    client.postMessage({ type: "myanflix-part", path, offset }, [channel.port2]);
  });
}

async function video(event, path) {
  if (!event.clientId || event.request.destination !== "video") return new Response(null, { status: 403 });
  const client = await self.clients.get(event.clientId);
  if (!client) return new Response(null, { status: 403 });
  const { size, part } = await requestPart(client, path, null);
  const range = event.request.headers.get("range");
  const match = range && /^bytes=(\d*)-(\d*)$/i.exec(range);
  const start = match ? (match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))) : 0;
  const end = match && match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if ((range && !match) || start > end || !Number.isSafeInteger(start)) {
    return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
  }
  const headers = new Headers({
    "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, no-store",
    "Content-Length": String(end - start + 1), "X-Content-Type-Options": "nosniff",
  });
  if (range) headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
  let position = start;
  const body = new ReadableStream({
    async pull(controller) {
      const offset = Math.floor(position / part) * part;
      const bytes = await requestPart(client, path, offset);
      const count = Math.min(end + 1, offset + bytes.byteLength) - position;
      if (count <= 0) throw new Error("Incomplete video");
      controller.enqueue(new Uint8Array(bytes, position - offset, count));
      position += count;
      if (position > end) controller.close();
    },
  });
  return new Response(body, { status: range ? 206 : 200, headers });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/downloads/media/")) {
    event.respondWith(video(event, url.pathname).catch(() => new Response(null, { status: 403 })));
  } else if (request.mode === "navigate" && request.destination === "document" &&
             !/^\/(?:api|_next)(?:\/|$)/.test(url.pathname)) {
    event.respondWith(navigate(request));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(caches.open(SHELL).then(async (cache) => (await cache.match(request)) || fetch(request)));
  }
});
