import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { getQueuedStockReports } from "../lib/offlineStockQueue";
import { encodeMeshSms } from "../lib/smsCodec";
import type { Node } from "../types";

const COOLDOWN_MS = 60_000;
const ENABLED_KEY = "safelink.autoSmsOnOffline";

export function isAutoSmsEnabled(): boolean {
  return localStorage.getItem(ENABLED_KEY) !== "false"; // on by default
}

export function setAutoSmsEnabled(enabled: boolean): void {
  localStorage.setItem(ENABLED_KEY, String(enabled));
}

/** The instant the device goes offline, automatically fill in the SMS
 *  fallback and open the native Messages app - the user just taps Send
 *  once, no typing. Android doesn't allow a web app to send SMS with zero
 *  taps at all without a special permission, so this is the closest to
 *  "automatic" available without that. */
export function useAutoSmsFallback() {
  const queryClient = useQueryClient();
  const lastFiredRef = useRef(0);

  useEffect(() => {
    async function handleOffline() {
      if (!isAutoSmsEnabled()) return;
      const now = Date.now();
      if (now - lastFiredRef.current < COOLDOWN_MS) return;

      const queued = await getQueuedStockReports();
      if (queued.length === 0) return;

      // Nodes come from react-query's in-memory cache, not a fresh network
      // call - we just went offline, so a new request would only fail.
      const nodes = queryClient.getQueryData<Node[]>(["nodes"]) ?? [];
      const byNode = new Map<string, typeof queued>();
      for (const r of queued) {
        byNode.set(r.nodeId, [...(byNode.get(r.nodeId) ?? []), r]);
      }

      for (const [nodeId, reports] of byNode) {
        const node = nodes.find((n) => n.id === nodeId);
        if (!node?.contact_phone) continue;
        // SMS's 140-char format has no room for a custom item's name - only
        // the fixed blood/oxygen/bed types can go out over this channel.
        const smsable = reports.filter((r) => r.item !== "CUSTOM");
        if (smsable.length === 0) continue;
        try {
          const body = await encodeMeshSms(nodeId, smsable.map((r) => ({ item: r.item, status: r.status })));
          lastFiredRef.current = now;
          window.location.href = `sms:${node.contact_phone}?body=${encodeURIComponent(body)}`;
          break; // opened the Messages app for one node - that's all a single offline event should trigger
        } catch {
          // Too many items to fit in 140 chars for *this* node - try the
          // next queued node instead of giving up on all of them.
          continue;
        }
      }
    }

    window.addEventListener("offline", handleOffline);
    return () => window.removeEventListener("offline", handleOffline);
  }, [queryClient]);
}
