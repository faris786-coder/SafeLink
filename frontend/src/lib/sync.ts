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

/** Short hex digest so two people can eyeball-match a file over the phone
 *  without reading the whole payload - a basic chain-of-custody check. */
export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 12);
}

export interface ExportResult {
  checksum: string;
  recordCount: number;
  filename: string;
}

export async function exportChangesetFile(): Promise<ExportResult> {
  const resp = await api.get("/sync/export");
  const text = JSON.stringify(resp.data, null, 2);
  const checksum = await sha256Hex(text);
  const recordCount = Array.isArray(resp.data?.alerts) ? resp.data.alerts.length : 0;
  const filename = `safelink-sync-${Date.now()}.json`;

  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);

  return { checksum, recordCount, filename };
}

export async function importChangesetFile(file: File): Promise<SyncResult & { checksum: string }> {
  const text = await file.text();
  const checksum = await sha256Hex(text);
  const parsed = JSON.parse(text);
  const alerts: Alert[] = parsed.alerts ?? parsed;
  const result = await importAlerts(alerts);
  return { ...result, checksum };
}
