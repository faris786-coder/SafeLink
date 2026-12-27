import { api } from "./api";
import {
  clearQueuedStockReport,
  getQueuedStockReports,
  type QueuedStockReport,
} from "./offlineStockQueue";

export interface StockFlushResult {
  delivered: number;
  failed: number;
}

/** Attempts to deliver every queued stock report; leaves failures queued for the next retry. */
export async function flushStockQueue(): Promise<StockFlushResult> {
  const queued = await getQueuedStockReports();
  let delivered = 0;
  let failed = 0;
  for (const report of queued) {
    try {
      await deliverStockReport(report);
      await clearQueuedStockReport(report.id);
      delivered++;
    } catch {
      failed++;
    }
  }
  return { delivered, failed };
}

async function deliverStockReport(report: QueuedStockReport): Promise<void> {
  await api.put(`/nodes/${report.nodeId}/stock/${report.item}`, {
    status: report.status,
    note: report.note || null,
    custom_label: report.customLabel || null,
    device_id: report.deviceId,
    signature: report.signature,
  });
}

export async function isNodeReachable(): Promise<boolean> {
  try {
    await api.get("/health", { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}
