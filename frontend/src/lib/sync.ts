import { api } from "./api";
import { getDeviceId } from "./device";
import { clearQueuedAlert, getQueuedAlerts } from "./offlineQueue";
import type { Alert } from "../types";

export interface SyncResult {
  created: number;
  updated: number;
  ignored_stale: number;
  merged_alerts: Alert[];
}

/** Flushes anything queued offline, then pulls the latest server changes. */
export async function runFullSync(): Promise<SyncResult> {
  const queued = await getQueuedAlerts();
  const result = await importAlerts(queued);
  for (const alert of queued) {
    await clearQueuedAlert(alert.id);
  }
  return result;
}

export async function importAlerts(alerts: Alert[]): Promise<SyncResult> {
  if (alerts.length === 0) {
    return { created: 0, updated: 0, ignored_stale: 0, merged_alerts: [] };
  }
  const resp = await api.post<SyncResult>("/sync/import", {
    device_id: getDeviceId(),
    alerts,
  });
  return resp.data;
}

export async function exportChangesetFile(): Promise<void> {
  const resp = await api.get("/sync/export");
  const blob = new Blob([JSON.stringify(resp.data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `safelink-sync-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importChangesetFile(file: File): Promise<SyncResult> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const alerts: Alert[] = parsed.alerts ?? parsed;
  return importAlerts(alerts);
}
