"""支持用 RL_DB_PATH 分开日常数据、演示数据与测试数据。"""

import os
from pathlib import Path

from sqlalchemy import URL, create_engine, event
from sqlalchemy.orm import sessionmaker

from models import Base


DB_PATH = Path(
    os.environ.get("RL_DB_PATH") or Path(__file__).with_name("rational.db")
)
engine = create_engine(
    URL.create("sqlite", database=str(DB_PATH)),
    connect_args={"check_same_thread": False},
)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


@event.listens_for(engine, "connect")
def enable_foreign_keys(connection, _):
    connection.execute("PRAGMA foreign_keys=ON")


def create_tables():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(engine)


def get_db():
    with SessionLocal() as session:
        yield session
