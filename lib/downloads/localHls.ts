import type { HlsConfig, Loader, LoaderCallbacks, LoaderConfiguration, LoaderContext, LoaderStats } from "hls.js";

export type LoaderClass = new (config: HlsConfig) => Loader<LoaderContext>;

/**
 * hls.js's `loader` for a saved title: every request is answered by `read`
 * from the saved pieces, so nothing goes to the network.
 */
export function createLocalLoader(read: (url: string) => Promise<string | ArrayBuffer>): LoaderClass {
  return class {
    context: LoaderContext | null = null;
    stats: LoaderStats = {
      aborted: false, loaded: 0, total: 0, retry: 0, chunkCount: 0, bwEstimate: 0,
      loading: { start: 0, first: 0, end: 0 }, parsing: { start: 0, end: 0 }, buffering: { start: 0, first: 0, end: 0 },
    };
    // Held only while a request is unanswered, so each one is answered once.
    private waiting: LoaderCallbacks<LoaderContext> | null = null;

    private settle() {
      const waiting = this.waiting;
      this.waiting = null;
      return waiting;
    }
    load(context: LoaderContext, _config: LoaderConfiguration, callbacks: LoaderCallbacks<LoaderContext>): void {
      this.context = context;
      this.waiting = callbacks;
      this.stats.loading.start = performance.now();
      read(context.url).then((data) => {
        const reply = this.settle();
        if (!reply) return;
        this.stats.loaded = this.stats.total = typeof data === "string" ? data.length : data.byteLength;
        this.stats.loading.first = this.stats.loading.end = performance.now();
        reply.onSuccess({ url: context.url, data }, this.stats, context, null);
      }, () => this.settle()?.onError({ code: 0, text: "Unavailable" }, context, null, this.stats));
    }
    abort() {
      const reply = this.settle();
      if (!reply) return;
      this.stats.aborted = true;
      reply.onAbort?.(this.stats, this.context as LoaderContext, null);
    }
    destroy() {
      this.waiting = null;
      this.context = null;
    }
  };
}
