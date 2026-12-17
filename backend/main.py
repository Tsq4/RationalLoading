"""本地课程演示服务。X-User-Id 只区分演示身份，不用于线上认证。"""

from contextlib import asynccontextmanager
from datetime import timedelta
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import select, text
from sqlalchemy.orm import Session

import rules
from db import create_tables, get_db
from models import Review, Score, Wish
from rules import iso
from schemas import Decision, EditWish, HeartScore, NewWish, Rating


@asynccontextmanager
async def lifespan(app):
    create_tables()
    yield


app = FastAPI(title="理智加载中", lifespan=lifespan)
Database = Annotated[Session, Depends(get_db)]
User = Annotated[str, Header(alias="X-User-Id", pattern=r"^[a-z0-9_-]{1,64}$")]


@app.exception_handler(RequestValidationError)
async def invalid_request(_, error):
    field = error.errors()[0]["loc"][-1]
    detail = {
        "name": "请填写商品名称，最多 60 字。",
        "category": "请填写分类，最多 20 字。",
        "reason": "购买理由最多 300 字。",
        "stage": "请选择第 3 天、第 7 天或满 1 个月。",
        "stars": "请选择 1～5 星。",
        "score": "心动值需为 0～100 的整数。",
        "price_cents": "请检查预估金额。",
        "paid_cents": "请检查实付金额。",
        "bought_at": "请填写带时区的购买时间。",
        "hours": "等待时长需为 1～720 小时的整数。",
    }.get(field, "输入内容不正确，请检查后重试。")
    return JSONResponse(status_code=422, content={"detail": detail})


def status(wish, current):
    if wish.bought_at is not None:
        return "bought"
    if wish.dropped_at is not None:
        return "dropped"
    return "ready" if current >= wish.end_at else "cooling"


def timeline(wish, current):
    """按购买时间推导三个节点。未评价的星级和时间保留为空。"""
    if wish.bought_at is None:
        return []
    recorded = {item.stage: item for item in wish.reviews}
    result = []
    for stage, due in rules.review_dates(wish.bought_at).items():
        rating = recorded.get(stage)
        result.append(
            {
                "stage": stage,
                "due_at": iso(due),
                "stars": rating.stars if rating else None,
                "rated_at": iso(rating.rated_at) if rating else None,
                "available": current >= due,
            }
        )
    return result


def present(wish, current):
    return {
        "id": wish.id,
        "name": wish.name,
        "category": wish.category,
        "price_cents": wish.price_cents,
        "reason": wish.reason,
        "status": status(wish, current),
        "created_at": iso(wish.created_at),
        "start_at": iso(wish.start_at),
        "end_at": iso(wish.end_at),
        "hours": wish.hours,
        "paid_cents": wish.paid_cents,
        "bought_at": iso(wish.bought_at),
        "dropped_at": iso(wish.dropped_at),
        "scores": [
            {"score": item.score, "at": iso(item.at)} for item in wish.scores
        ],
        "recommendation": wish.recommendation,
        "reviews": timeline(wish, current),
    }


def find_wish(db, user_id, wish_id):
    wish = db.scalar(
        select(Wish).where(Wish.user_id == user_id, Wish.id == wish_id)
    )
    if wish is None:
        raise HTTPException(404, "未找到该心愿。")
    return wish


def undecided(db, user_id, wish_id):
    # 在同一事务中读取并更新待编辑的心愿。
    db.execute(text("BEGIN IMMEDIATE"))
    wish = find_wish(db, user_id, wish_id)
    if wish.bought_at is not None or wish.dropped_at is not None:
        raise HTTPException(409, "这件商品已经做出决定。")
    return wish


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/wishes")
def list_wishes(db: Database, user_id: User = "local"):
    current = rules.now()
    query = (
        select(Wish)
        .where(Wish.user_id == user_id)
        .order_by(Wish.created_at.desc(), Wish.id.desc())
    )
    return [present(wish, current) for wish in db.scalars(query)]


@app.get("/wishes/{wish_id}")
def detail(wish_id: int, db: Database, user_id: User = "local"):
    return present(find_wish(db, user_id, wish_id), rules.now())


@app.post("/wishes")
def create_wish(body: NewWish, db: Database, user_id: User = "local"):
    current = rules.now()
    hours = body.hours if body.hours is not None else rules.DEFAULT_HOURS
    wish = Wish(
        user_id=user_id,
        name=body.name,
        category=body.category,
        price_cents=body.price_cents,
        reason=body.reason,
        created_at=current,
        start_at=current,
        hours=hours,
        end_at=current + timedelta(hours=hours),
        recommendation={
            "hours": rules.DEFAULT_HOURS,
            "reason": "默认等待 24 小时。",
        },
        scores=[Score(score=body.score, at=current)],
    )
    db.add(wish)
    db.commit()
    return present(wish, current)


@app.patch("/wishes/{wish_id}")
def edit_wish(wish_id: int, body: EditWish, db: Database, user_id: User = "local"):
    wish = undecided(db, user_id, wish_id)
    for key, value in body.model_dump(exclude_unset=True).items():
        setattr(wish, key, value)
    db.commit()
    return present(wish, rules.now())


@app.post("/wishes/{wish_id}/scores")
def add_score(
    wish_id: int, body: HeartScore, db: Database, user_id: User = "local"
):
    wish = undecided(db, user_id, wish_id)
    current = rules.now()
    wish.scores.append(Score(score=body.score, at=current))
    db.commit()
    return present(wish, current)


@app.post("/wishes/{wish_id}/decision")
def decide(wish_id: int, body: Decision, db: Database, user_id: User = "local"):
    wish = undecided(db, user_id, wish_id)
    current = rules.now()
    if body.action == "wait":
        wish.hours = body.hours or wish.hours
        wish.start_at = current
        wish.end_at = current + timedelta(hours=wish.hours)
    elif body.action == "drop":
        wish.dropped_at = current
    else:
        # 支持补录真实购买日期，回访从购买时刻而非录入时刻计算。
        bought_at = body.bought_at.astimezone(rules.BEIJING).replace(tzinfo=None)
        if bought_at > current:
            raise HTTPException(422, "购买时间不能晚于现在。")
        wish.paid_cents = body.paid_cents
        wish.bought_at = bought_at
    db.commit()
    return present(wish, current)


@app.post("/wishes/{wish_id}/reviews")
def add_review(wish_id: int, body: Rating, db: Database, user_id: User = "local"):
    # 先取得写锁再检查，避免两个请求同时通过同一阶段的检查。
    db.execute(text("BEGIN IMMEDIATE"))
    wish = find_wish(db, user_id, wish_id)
    if wish.bought_at is None:
        raise HTTPException(409, "只有已购买的商品才能评价。")

    current = rules.now()
    due = rules.review_dates(wish.bought_at)[body.stage]
    if current < due:
        raise HTTPException(409, "还没到本次评价时间。")
    if any(review.stage == body.stage for review in wish.reviews):
        raise HTTPException(409, "本阶段已评价，请刷新查看。")

    wish.reviews.append(
        Review(stage=body.stage, stars=body.stars, rated_at=current)
    )
    db.commit()
    return present(wish, current)
