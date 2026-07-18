import { useEffect, useState } from "react";
import { flushSyncQueue } from "@/lib/sync-queue";
import { queryClient } from "@/lib/queryClient";

/**
 * Tracks browser connectivity and automatically flushes the offline sync queue the moment
 * the device reconnects — the student never has to do anything for their queued workout
 * completion / check-in to reach the trainer's dashboard.
 */
export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      flushSyncQueue().then(({ synced }) => {
        if (synced > 0) {
          // Refresh anything that could've changed from queued actions (points, wellness,
          // trainer-side views) now that they've actually reached the server.
          queryClient.invalidateQueries({ queryKey: ['/api/points'] });
          queryClient.invalidateQueries({ queryKey: ['/api/wellness'] });
          queryClient.invalidateQueries({ queryKey: ['/api/wellness/today'] });
          queryClient.invalidateQueries({ queryKey: ['/api/trainer/students-overview'] });
          queryClient.invalidateQueries({ queryKey: ['/api/trainer/students/:studentId/detail'] });
        }
      });
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    // In case we mounted already offline, or already online with items left over from a
    // previous session, try a flush once on mount too.
    if (navigator.onLine) {
      flushSyncQueue();
    }
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return isOnline;
}
