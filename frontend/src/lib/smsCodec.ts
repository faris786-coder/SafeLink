import type { StockItemType, StockStatus } from "../types";

/**
 * Mirrors backend/app/core/sms_codec.py exactly - encode_mesh_sms there,
 * encodeMeshSms here. See that file's docstring for why SIG is a truncated
 * integrity checksum rather than a full cryptographic signature (there
 * isn't room for one in 140 characters).
 */

const PREFIX = "MESH";
const STATUS_CHAR: Record<StockStatus, string> = { HIGH: "H", MEDIUM: "M", LOW: "L", DEPLETED: "D" };

export function shortNodeCode(nodeId: string): string {
  return "N" + nodeId.replace(/-/g, "").slice(0, 3);
}

/** Lightweight integrity checksum - NOT cryptographically secure, just
 *  enough to catch a message mangled by a relay/gateway. The real
 *  tamper-evidence comes from ECDSA signing (lib/cryptoChain.ts) on any
 *  network path; this exists only for the last-resort SMS channel. */
async function checksumHex(message: string): Promise<string> {
  const bytes = new TextEncoder().encode(message);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 6);
}

export async function encodeMeshSms(
  nodeId: string,
  items: { item: StockItemType; status: StockStatus }[]
): Promise<string> {
  if (items.length === 0) throw new Error("Must encode at least one item");
  const ts = Math.floor(Date.now() / 1000);
  const itemsPart = items.map((i) => `${i.item}:${STATUS_CHAR[i.status]}`).join(",");
  const sig = await checksumHex(`${itemsPart}|${ts}`);
  const message = `${PREFIX}|${shortNodeCode(nodeId)}|${itemsPart}|${ts}|SIG:${sig}`;
  if (message.length > 140) throw new Error("Encoded SMS payload exceeds 140 characters");
  return message;
}
