import type {
  HlsConfig,
  Loader,
  LoaderCallbacks,
  LoaderConfiguration,
  LoaderContext,
} from "hls.js";

/** What a locked playlist calls its key (the cache server's watch-lock.js). */
const KEY_FILE = "/lock.key";

type LoaderClass = new (config: HlsConfig) => Loader<LoaderContext>;

/**
 * hls.js's `loader` for a title whose pieces are locked. The key came with the
 * stream reply, so it is handed over from memory; the cache server refuses to
 * send it, which is what stops a copied link. Everything else loads as usual.
 */
export function createKeyLoader(Base: LoaderClass, keyHex: string): LoaderClass {
  const key = Uint8Array.from(keyHex.match(/../g) ?? [], (pair) => parseInt(pair, 16));
  return class extends Base {
    load(context: LoaderContext, config: LoaderConfiguration, callbacks: LoaderCallbacks<LoaderContext>): void {
      if (!context.url.endsWith(KEY_FILE)) {
        super.load(context, config, callbacks);
        return;
      }
      // Answered after this call returns, as a network reply would be.
      queueMicrotask(() =>
        callbacks.onSuccess({ url: context.url, data: key.slice().buffer }, this.stats, context, null),
      );
    }
  };
}
