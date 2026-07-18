// Lightweight "app data" offline cache. Every successful GET-style fetch made through
// withOfflineCache() is snapshotted into localStorage. When the network request fails
// (device is offline, or the request errors out) we fall back to the last known-good
// snapshot instead of leaving the screen blank/stuck loading forever.
//
// This is intentionally separate from the service worker's static-asset cache: the SW
// caches JS/CSS/HTML/fonts/icons, this module caches *data* (profile, routine, wellness
// history) so the student can still see their day's workout and log it offline.

const PREFIX = "fft_offline_cache:";

function storageKey(cacheKey: string): string {
  return `${PREFIX}${cacheKey}`;
}

export function readOfflineCache<T>(cacheKey: string): T | undefined {
  try {
    const raw = localStorage.getItem(storageKey(cacheKey));
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { data: T; savedAt: number };
    return parsed.data;
  } catch {
    return undefined;
  }
}

export function writeOfflineCache<T>(cacheKey: string, data: T): void {
  try {
    localStorage.setItem(storageKey(cacheKey), JSON.stringify({ data, savedAt: Date.now() }));
  } catch {
    // Storage full/unavailable (e.g. Safari private mode) — never let caching crash the app.
  }
}

/**
 * Wrap a fetcher with a "network, falling back to last-known-good local snapshot" strategy.
 * - Online + fetch succeeds: snapshot the result and return it.
 * - Offline (or fetch throws a network error) + a snapshot exists: return the snapshot.
 * - Offline (or fetch throws) + no snapshot: rethrow so the UI can show its normal error state.
 */
export async function withOfflineCache<T>(cacheKey: string, fetcher: () => Promise<T>): Promise<T> {
  const isOffline = typeof navigator !== "undefined" && navigator.onLine === false;

  if (isOffline) {
    const cached = readOfflineCache<T>(cacheKey);
    if (cached !== undefined) return cached;
    // navigator.onLine can be a false positive (some browsers/networks misreport it) —
    // still attempt the real fetch below so a working connection isn't blocked.
  }

  try {
    const data = await fetcher();
    writeOfflineCache(cacheKey, data);
    return data;
  } catch (err) {
    const cached = readOfflineCache<T>(cacheKey);
    if (cached !== undefined) return cached;
    throw err;
  }
}
