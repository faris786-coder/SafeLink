"""
Compressed structured SMS payload formats for the no-internet fallback path.

v2 format (current) - fits multiple items in a single 140-char SMS:
    MESH|<nodeCode>|<item>:<statusChar>,...|<unixTimestamp>|SIG:<hashPrefix>

Example: "MESH|Na1b|O-:D,O2:L|1735243200|SIG:9f8a2c"

<nodeCode> is a short, human-glanceable code derived from the node's id -
NOT the routing key. Routing still happens the same way it always has:
the receiving endpoint matches the sender's phone number against
Node.contact_phone. <nodeCode> is a tamper/mix-up check: if a courier's
SMS client auto-fills the wrong saved contact, this catches a message
arriving from a number whose registered node doesn't match what the
message claims.

SIG is NOT a full cryptographic signature - there isn't room for one in
140 characters (a Web Crypto ECDSA signature alone is ~88 base64 chars),
and it's deliberately an *unkeyed* SHA-256 prefix (no server secret),
since the phone composing the SMS has no way to hold a server secret
and still needs to compute the same checksum the backend will verify.
It only flags SMS reports whose content was mangled in transit by a
relay/gateway - it provides no forgery resistance on its own. Real
tamper-evidence for this mesh comes from the full ECDSA signing path
(see services/signing.py) used whenever a device has any network path
at all; SMS is the last-resort channel for when it doesn't.

v1 format (legacy, decode-only) - single item, no node code or signature:
    SL|<item>|<status>
"""
import hashlib
import hmac
from datetime import datetime, timezone

from app.models.stock import StockItemType, StockStatus

PREFIX_V1 = "SL"
PREFIX_V2 = "MESH"

STATUS_CHAR = {StockStatus.HIGH: "H", StockStatus.MEDIUM: "M", StockStatus.LOW: "L", StockStatus.DEPLETED: "D"}
CHAR_STATUS = {v: k for k, v in STATUS_CHAR.items()}


class SmsDecodeError(Exception):
    pass


def short_node_code(node_id: str) -> str:
    return "N" + node_id.replace("-", "")[:3]


def _checksum_hex(items_part: str, ts: int) -> str:
    """Unkeyed - the sending phone has no server secret, so this must be
    reproducible from message content alone. See module docstring."""
    digest = hashlib.sha256(f"{items_part}|{ts}".encode()).hexdigest()
    return digest[:6]


def encode_report(item: StockItemType, status: StockStatus) -> str:
    """Legacy v1 encoder - kept only so existing SL| senders keep working."""
    return f"{PREFIX_V1}|{item.value}|{status.value}"


def decode_report(body: str) -> tuple[StockItemType, StockStatus]:
    parts = body.strip().upper().split("|")
    if len(parts) != 3 or parts[0] != PREFIX_V1:
        raise SmsDecodeError(f"Not a SafeLink v1 SMS payload: {body!r}")
    _, item_raw, status_raw = parts
    try:
        item = StockItemType(item_raw)
        status = StockStatus(status_raw)
    except ValueError as e:
        raise SmsDecodeError(str(e)) from e
    return item, status


def encode_mesh_sms(
    node_id: str,
    items: list[tuple[StockItemType, StockStatus]],
    timestamp: datetime | None = None,
) -> str:
    if not items:
        raise ValueError("Must encode at least one item")
    ts = int((timestamp or datetime.now(timezone.utc)).timestamp())
    items_part = ",".join(f"{item.value}:{STATUS_CHAR[status]}" for item, status in items)
    sig = _checksum_hex(items_part, ts)
    message = f"{PREFIX_V2}|{short_node_code(node_id)}|{items_part}|{ts}|SIG:{sig}"
    if len(message) > 140:
        raise ValueError("Encoded SMS payload exceeds 140 characters")
    return message


def decode_mesh_sms(
    body: str, node_id: str
) -> tuple[list[tuple[StockItemType, StockStatus]], datetime, bool]:
    """`node_id` is the node already identified by matching the sender's
    phone number - used to check the embedded node code and signature,
    not to route. Returns (items, timestamp, integrity_ok)."""
    parts = body.strip().split("|")
    if len(parts) != 5 or parts[0] != PREFIX_V2:
        raise SmsDecodeError(f"Not a MESH v2 SMS payload: {body!r}")
    _, node_code, items_part, ts_raw, sig_part = parts

    if node_code != short_node_code(node_id):
        raise SmsDecodeError("Node code in message doesn't match the sender's registered node")
    if not sig_part.startswith("SIG:"):
        raise SmsDecodeError("Missing SIG field")
    if not ts_raw.isdigit():
        raise SmsDecodeError(f"Bad timestamp in payload: {ts_raw!r}")

    expected_sig = _checksum_hex(items_part, int(ts_raw))
    integrity_ok = hmac.compare_digest(sig_part[4:], expected_sig)

    items: list[tuple[StockItemType, StockStatus]] = []
    for pair in items_part.split(","):
        try:
            item_raw, status_raw = pair.split(":")
            items.append((StockItemType(item_raw), CHAR_STATUS[status_raw]))
        except (ValueError, KeyError) as e:
            raise SmsDecodeError(f"Bad item/status in payload: {pair!r}") from e

    timestamp = datetime.fromtimestamp(int(ts_raw), tz=timezone.utc)
    return items, timestamp, integrity_ok
