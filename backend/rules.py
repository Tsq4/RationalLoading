"""SQLite 存北京时间，接口出入统一携带时区，避免依赖系统时区。"""

from datetime import datetime, timedelta, timezone


BEIJING = timezone(timedelta(hours=8))


def now() -> datetime:
    return datetime.now(BEIJING).replace(tzinfo=None)


def iso(value: datetime | None) -> str | None:
    if value is None:
        return None
    return value.replace(tzinfo=BEIJING).isoformat(timespec="milliseconds")


DEFAULT_HOURS = 24
