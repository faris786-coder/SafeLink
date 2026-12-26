import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { flushStockQueue, isNodeReachable } from "../lib/courier";
import { getQueuedStockReports } from "../lib/offlineStockQueue";
import { runFullSync, type SyncResult } from "../lib/sync";
import { getQueuedAlerts } from "../lib/offlineQueue";

const RETRY_INTERVAL_MS = 10 * 60 * 1000; // "every ten minutes, check for a node beacon"

export function useCourierSync() {
  const queryClient = useQueryClient();
  const [pendingAlerts, setPendingAlerts] = useState(0);
  const [pendingStock, setPendingStock] = useState(0);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<SyncResult | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);
  const [justDelivered, setJustDelivered] = useState(false);

  const refreshCounts = useCallback(async () => {
    setPendingAlerts((await getQueuedAlerts()).length);
    setPendingStock((await getQueuedStockReports()).length);
  }, []);

  const syncNow = useCallback(async () => {
    setBusy(true);
    try {
      const reachable = await isNodeReachable();
      if (!reachable) return;

      const [alertResult, stockResult] = await Promise.all([runFullSync(), flushStockQueue()]);
      setLastResult(alertResult);
      setLastSyncAt(new Date());
      await refreshCounts();
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
      queryClient.invalidateQueries({ queryKey: ["node-stock"] });
      queryClient.invalidateQueries({ queryKey: ["stock-match"] });

      if (alertResult.created + alertResult.updated + stockResult.delivered > 0) {
        setJustDelivered(true);
        navigator.vibrate?.([200, 100, 200]);
        setTimeout(() => setJustDelivered(false), 6000);
      }
    } finally {
      setBusy(false);
    }
  }, [queryClient, refreshCounts]);

  useEffect(() => {
    refreshCounts();
    const onOnline = () => syncNow();
    window.addEventListener("online", onOnline);
    const interval = setInterval(syncNow, RETRY_INTERVAL_MS);
    return () => {
      window.removeEventListener("online", onOnline);
      clearInterval(interval);
    };
  }, [refreshCounts, syncNow]);

  return { pendingAlerts, pendingStock, busy, lastResult, lastSyncAt, justDelivered, syncNow };
}
