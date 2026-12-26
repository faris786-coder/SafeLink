import { openDB, type IDBPDatabase } from "idb";
import type { StockItemType, StockStatus } from "../types";

export interface QueuedStockReport {
  id: string;
  nodeId: string;
  item: StockItemType;
  status: StockStatus;
  note?: string;
  queuedAt: string;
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

export async function queueStockReport(report: Omit<QueuedStockReport, "id" | "queuedAt">): Promise<void> {
  const db = await getDb();
  await db.put(STORE_NAME, { ...report, id: crypto.randomUUID(), queuedAt: new Date().toISOString() });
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
