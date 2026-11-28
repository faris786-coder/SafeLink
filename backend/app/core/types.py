import datetime as dt

from sqlalchemy.types import DateTime, TypeDecorator


class UTCDateTime(TypeDecorator):
    """
    SQLite silently drops tzinfo on round-trip (unlike Postgres' TIMESTAMPTZ), which
    breaks naive-vs-aware comparisons in the sync merge logic. This normalizes every
    value to timezone-aware UTC on both write and read, on any backend.
    """

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value: dt.datetime | None, dialect):
        if value is None:
            return value
        if value.tzinfo is None:
            value = value.replace(tzinfo=dt.timezone.utc)
        return value.astimezone(dt.timezone.utc)

    def process_result_value(self, value: dt.datetime | None, dialect):
        if value is None:
            return value
        if value.tzinfo is None:
            value = value.replace(tzinfo=dt.timezone.utc)
        return value
