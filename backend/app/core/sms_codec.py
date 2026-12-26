"""
Compressed structured SMS payload format for the no-internet fallback path.

Format (fits comfortably in a single 140-char SMS):
    SL|<item>|<status>

Example: "SL|O-|DEPLETED" or "SL|BEDS|LOW"

The receiving node is implied by whichever phone number the SMS arrives
*from* (matched against Node.contact_phone) rather than encoded in the
message, since that's the one piece of information the courier doesn't
need to type out by hand.
"""
from app.models.stock import StockItemType, StockStatus

PREFIX = "SL"


class SmsDecodeError(Exception):
    pass


def encode_report(item: StockItemType, status: StockStatus) -> str:
    return f"{PREFIX}|{item.value}|{status.value}"


def decode_report(body: str) -> tuple[StockItemType, StockStatus]:
    parts = body.strip().upper().split("|")
    if len(parts) != 3 or parts[0] != PREFIX:
        raise SmsDecodeError(f"Not a SafeLink SMS payload: {body!r}")
    _, item_raw, status_raw = parts
    try:
        item = StockItemType(item_raw)
        status = StockStatus(status_raw)
    except ValueError as e:
        raise SmsDecodeError(str(e)) from e
    return item, status
