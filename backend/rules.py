"""SQLite 存北京时间，接口出入统一携带时区，避免依赖系统时区。"""

from calendar import monthrange
from datetime import datetime, timedelta, timezone


BEIJING = timezone(timedelta(hours=8))


def now() -> datetime:
    return datetime.now(BEIJING).replace(tzinfo=None)


def iso(value: datetime | None) -> str | None:
    if value is None:
        return None
    return value.replace(tzinfo=BEIJING).isoformat(timespec="milliseconds")


def review_dates(bought_at: datetime) -> dict[str, datetime]:
    """先定位下个月，再限制日期，如 1 月 31 日 → 2 月 28 日或 29 日。"""
    year = bought_at.year + (bought_at.month == 12)
    month = bought_at.month % 12 + 1
    day = min(bought_at.day, monthrange(year, month)[1])
    return {
        "d3": bought_at + timedelta(days=3),
        "d7": bought_at + timedelta(days=7),
        "m1": bought_at.replace(year=year, month=month, day=day),
    }


DEFAULT_HOURS = 24
