import { openDB, type IDBPDatabase } from "idb";
import { api } from "./api";
import { getDeviceId } from "./device";
import type { StockItemType, StockStatus } from "../types";

/**
 * Per-device ECDSA P-256 identity, generated once with the browser's native
 * Web Crypto API and never leaving this device as a private key. Every
 * stock report gets signed locally - including ones written while fully
 * offline - so a courier physically carrying a payload can't tamper with
 * it in transit without the receiving node's signature check catching it.
 */

const DB_NAME = "safelink-offline";
const STORE_NAME = "device-identity";
const RECORD_ID = "self";

interface StoredIdentity {
  id: string;
  publicKeyB64: string;
  privateKey: CryptoKey;
  registered: boolean;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 3, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("pending-alerts")) {
          db.createObjectStore("pending-alerts", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("pending-stock")) {
          db.createObjectStore("pending-stock", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

function bufToB64(buf: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

async function generateIdentity(): Promise<StoredIdentity> {
  const keyPair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, [
    "sign",
    "verify",
  ]);
  const spki = await crypto.subtle.exportKey("spki", keyPair.publicKey);
  return {
    id: RECORD_ID,
    publicKeyB64: bufToB64(spki),
    privateKey: keyPair.privateKey,
    registered: false,
  };
}

async function getIdentity(): Promise<StoredIdentity> {
  const db = await getDb();
  let identity = await db.get(STORE_NAME, RECORD_ID);
  if (!identity) {
    identity = await generateIdentity();
    await db.put(STORE_NAME, identity);
  }
  if (!identity.registered) {
    try {
      await api.post("/devices/register-key", {
        device_id: getDeviceId(),
        public_key: identity.publicKeyB64,
      });
      identity.registered = true;
      await db.put(STORE_NAME, identity);
    } catch {
      // Offline or server unreachable - fine, registration retries on next
      // call. Signing still works locally; delivery just waits on a node
      // that already knows this device (or this is its first-ever report).
    }
  }
  return identity;
}

/** Matches the backend's canonical_stock_message() exactly - any mismatch
 *  here makes every signature fail verification. */
function canonicalStockMessage(
  deviceId: string,
  nodeId: string,
  item: StockItemType,
  status: StockStatus,
  note: string | null | undefined,
  customLabel: string | null | undefined
): string {
  return `${deviceId}|${nodeId}|${item}|${status}|${note ?? ""}|${customLabel ?? ""}`;
}

export interface SignedStockReport {
  device_id: string;
  signature: string;
}

/** Signs a stock report locally - works fully offline, no network needed. */
export async function signStockReport(
  nodeId: string,
  item: StockItemType,
  status: StockStatus,
  note?: string | null,
  customLabel?: string | null
): Promise<SignedStockReport> {
  const identity = await getIdentity();
  const deviceId = getDeviceId();
  const message = canonicalStockMessage(deviceId, nodeId, item, status, note, customLabel);
  const signatureBuf = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    identity.privateKey,
    new TextEncoder().encode(message)
  );
  return { device_id: deviceId, signature: bufToB64(signatureBuf) };
}

/** Ensures this device's public key is registered with the backend - call
 *  once at app startup (or on login) so delivery never silently waits on a
 *  registration step the user doesn't know is pending. */
export async function ensureDeviceRegistered(): Promise<void> {
  await getIdentity();
}

/** For the Settings > Account "export node key" backup action - the public
 *  key only, never the private key, which never leaves this device. */
export async function getPublicKeyForExport(): Promise<string | null> {
  const db = await getDb();
  const identity: StoredIdentity | undefined = await db.get(STORE_NAME, RECORD_ID);
  return identity?.publicKeyB64 ?? null;
}
