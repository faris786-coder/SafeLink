import { openDB, type IDBPDatabase } from "idb";
import type { Alert } from "../types";

/**
 * Alerts created while offline are written here first (keyed by their own
 * client-generated UUID) and flushed through /sync/import once connectivity
 * returns. This is the real offline-first replacement for the legacy app's
 * "download/upload the whole .db file" flow.
 */
const DB_NAME = "safelink-offline";
const STORE_NAME = "pending-alerts";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 2, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("pending-stock")) {
          db.createObjectStore("pending-stock", { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export async function queueAlert(alert: Alert): Promise<void> {
  const db = await getDb();
  await db.put(STORE_NAME, alert);
}

export async function getQueuedAlerts(): Promise<Alert[]> {
  const db = await getDb();
  return db.getAll(STORE_NAME);
}

export async function clearQueuedAlert(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_NAME, id);
}

export async function queuedCount(): Promise<number> {
  const db = await getDb();
  return db.count(STORE_NAME);
}
