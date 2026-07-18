// "pendingSync" queue: when a student completes a workout or submits their daily wellness
// check-in while offline, we can't reach the server. Instead of losing the action or
// showing an error, we park it here and replay it automatically the moment the device is
// back online — invisibly, from the student's point of view.

export type PendingSyncItem = {
  id: string;
  method: string;
  url: string;
  body?: unknown;
  createdAt: number;
  label: string; // human-readable, used only for debugging/toasts
};

const QUEUE_KEY = "fft_pending_sync_queue";
const listeners = new Set<() => void>();

function readQueue(): PendingSyncItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as PendingSyncItem[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(items: PendingSyncItem[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage failures
  }
  listeners.forEach((l) => l());
}

export function getPendingSyncQueue(): PendingSyncItem[] {
  return readQueue();
}

export function subscribeToSyncQueue(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function enqueueSyncItem(item: Omit<PendingSyncItem, "id" | "createdAt">): void {
  const queue = readQueue();
  queue.push({ ...item, id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, createdAt: Date.now() });
  writeQueue(queue);
}

let flushing = false;

/**
 * Replay every queued action against the server, oldest first. Stops at the first item
 * that still fails (e.g. connection dropped mid-sync) so nothing is lost or reordered —
 * the remaining items stay queued for the next successful attempt.
 */
export async function flushSyncQueue(): Promise<{ synced: number; remaining: number }> {
  if (flushing) return { synced: 0, remaining: readQueue().length };
  flushing = true;
  try {
    let queue = readQueue();
    let synced = 0;
    while (queue.length > 0) {
      const item = queue[0];
      try {
        const res = await fetch(item.url, {
          method: item.method,
          headers: item.body ? { "Content-Type": "application/json" } : {},
          body: item.body ? JSON.stringify(item.body) : undefined,
          credentials: "include",
        });
        if (!res.ok && res.status !== 400) {
          // 400s (e.g. "already checked in today") mean the action is no longer valid —
          // drop it rather than retry forever. Any other failure: stop and retry later.
          break;
        }
      } catch {
        break; // still offline or request failed — retry on the next flush
      }
      queue = queue.slice(1);
      writeQueue(queue);
      synced += 1;
    }
    return { synced, remaining: queue.length };
  } finally {
    flushing = false;
  }
}
