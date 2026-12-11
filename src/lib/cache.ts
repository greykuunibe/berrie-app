/**
 * Bounded Least-Recently-Used (LRU) cache backed by Map insertion order.
 * Prevents unbounded memory growth across long study sessions.
 */
export class LRUCache<K, V> {
  private readonly map = new Map<K, V>();
  private readonly maxEntries: number;

  constructor(maxEntries: number) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  has(key: K): boolean {
    return this.map.has(key);
  }

  get(key: K): V | undefined {
    const val = this.map.get(key);
    if (val === undefined && !this.map.has(key)) return undefined;
    // Refresh recency
    this.map.delete(key);
    this.map.set(key, val as V);
    return val;
  }

  set(key: K, value: V): void {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
      }
    }
    this.map.set(key, value);
  }

  delete(key: K): boolean {
    return this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }

  get size(): number {
    return this.map.size;
  }
}

interface InFlightEntry<T> {
  promise: Promise<T>;
  controller: AbortController;
  subscribers: number;
}

const inFlightRequests = new Map<string, InFlightEntry<unknown>>();

function createAbortError(): Error {
  const err = new Error("The operation was aborted.");
  err.name = "AbortError";
  return err;
}

/**
 * Deduplicates concurrent in-flight async requests with reference-counted AbortSignal.
 *
 * Unlike naively sharing a single caller's AbortSignal (which causes React StrictMode
 * unmount-remount cycles or sibling unmounts to abort an active caller's request),
 * the shared underlying AbortController only aborts when ALL active subscribers
 * have aborted. If an aborted entry is evicted, the next caller starts cleanly.
 */
export function dedupeInFlight<T>(
  key: string,
  fetcher: (sharedSignal: AbortSignal) => Promise<T>,
  callerSignal?: AbortSignal,
): Promise<T> {
  if (callerSignal?.aborted) {
    return Promise.reject(createAbortError());
  }

  let entry = inFlightRequests.get(key) as InFlightEntry<T> | undefined;

  if (!entry || entry.controller.signal.aborted) {
    const controller = new AbortController();
    const created: InFlightEntry<T> = {
      controller,
      subscribers: 0,
      promise: Promise.resolve() as Promise<T>,
    };
    created.promise = fetcher(controller.signal).finally(() => {
      if (inFlightRequests.get(key) === created) {
        inFlightRequests.delete(key);
      }
    });
    inFlightRequests.set(key, created);
    entry = created;
  }

  entry.subscribers += 1;
  const activeEntry = entry;

  if (!callerSignal) {
    return activeEntry.promise.finally(() => {
      activeEntry.subscribers = Math.max(0, activeEntry.subscribers - 1);
    });
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      callerSignal.removeEventListener("abort", onCallerAbort);
    };

    const onCallerAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      activeEntry.subscribers = Math.max(0, activeEntry.subscribers - 1);
      if (activeEntry.subscribers === 0) {
        // Evict immediately so a synchronous remount (e.g. StrictMode) starts a fresh request
        if (inFlightRequests.get(key) === activeEntry) {
          inFlightRequests.delete(key);
        }
        activeEntry.controller.abort();
      }
      reject(createAbortError());
    };

    callerSignal.addEventListener("abort", onCallerAbort, { once: true });

    activeEntry.promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        cleanup();
        activeEntry.subscribers = Math.max(0, activeEntry.subscribers - 1);
        resolve(value);
      },
      (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        activeEntry.subscribers = Math.max(0, activeEntry.subscribers - 1);
        reject(err);
      },
    );
  });
}

/**
 * Returns true if a Supabase/PostgREST error indicates an optional RPC
 * function is not yet deployed on the remote database.
 */
export function isMissingRpcError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    Boolean(error.message?.includes("Could not find the function"))
  );
}
