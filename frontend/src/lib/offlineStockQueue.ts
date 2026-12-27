import { openDB, type IDBPDatabase } from "idb";
import { signStockReport } from "./cryptoChain";
import type { StockItemType, StockStatus } from "../types";

export interface QueuedStockReport {
  id: string;
  nodeId: string;
  item: StockItemType;
  status: StockStatus;
  note?: string;
  customLabel?: string;
  queuedAt: string;
  deviceId: string;
  signature: string;
}

const DB_NAME = "safelink-offline";
const STORE_NAME = "pending-stock";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 2, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("pending-alerts")) {
          db.createObjectStore("pending-alerts", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export async function queueStockReport(
  report: Pick<QueuedStockReport, "nodeId" | "item" | "status" | "note" | "customLabel">
): Promise<void> {
  // Signed now, while still offline - the signature travels with the queued
  // record so a courier can deliver it later without ever needing to re-sign.
  const signed = await signStockReport(report.nodeId, report.item, report.status, report.note, report.customLabel);
  const db = await getDb();
  await db.put(STORE_NAME, {
    ...report,
    id: crypto.randomUUID(),
    queuedAt: new Date().toISOString(),
    deviceId: signed.device_id,
    signature: signed.signature,
  });
}

export async function getQueuedStockReports(): Promise<QueuedStockReport[]> {
  const db = await getDb();
  return db.getAll(STORE_NAME);
}

export async function clearQueuedStockReport(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_NAME, id);
}

export async function queuedStockCount(): Promise<number> {
  const db = await getDb();
  return db.count(STORE_NAME);
}
