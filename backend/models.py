"""心愿是主表。每次心动独立存一行，每个回访阶段只留一条评价。"""

from datetime import datetime

from sqlalchemy import JSON, CheckConstraint, ForeignKey, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Wish(Base):
    __tablename__ = "wishes"
    __table_args__ = (
        CheckConstraint("bought_at IS NULL OR dropped_at IS NULL"),
        CheckConstraint("(bought_at IS NULL) = (paid_cents IS NULL)"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(index=True)
    name: Mapped[str]
    category: Mapped[str]
    price_cents: Mapped[int]
    reason: Mapped[str] = mapped_column(default="")
    created_at: Mapped[datetime]

    # 建议是创建时的历史快照。hours 表示用户实际选用的时长。
    recommendation: Mapped[dict] = mapped_column(JSON)
    hours: Mapped[int]
    start_at: Mapped[datetime]
    end_at: Mapped[datetime]

    paid_cents: Mapped[int | None]
    bought_at: Mapped[datetime | None]
    dropped_at: Mapped[datetime | None]

    scores: Mapped[list["Score"]] = relationship(
        lazy="selectin",
        order_by=lambda: (Score.at, Score.id),
        cascade="all, delete-orphan",
    )
    reviews: Mapped[list["Review"]] = relationship(
        lazy="selectin", cascade="all, delete-orphan"
    )


class Score(Base):
    __tablename__ = "scores"
    __table_args__ = (CheckConstraint("score BETWEEN 0 AND 100"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    wish_id: Mapped[int] = mapped_column(ForeignKey("wishes.id"), index=True)
    score: Mapped[int]
    at: Mapped[datetime]


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (
        UniqueConstraint("wish_id", "stage"),
        CheckConstraint("stage IN ('d3', 'd7', 'm1')"),
        CheckConstraint("stars BETWEEN 1 AND 5"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    wish_id: Mapped[int] = mapped_column(ForeignKey("wishes.id"))
    stage: Mapped[str]
    stars: Mapped[int]
    rated_at: Mapped[datetime]
