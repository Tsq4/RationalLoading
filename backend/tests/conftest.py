"""用临时库和可控的北京时间测试，不读取或修改开发中的心愿。"""

import sys
from datetime import datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


@pytest.fixture(scope="session")
def server(tmp_path_factory):
    # 在导入 db 之前就指定独立库。路径不符时绝不执行表清理。
    path = tmp_path_factory.mktemp("rational") / "test.sqlite3"
    with pytest.MonkeyPatch.context() as env:
        env.setenv("RL_DB_PATH", str(path))
        from db import engine
        from main import app

        assert Path(engine.url.database).resolve() == path.resolve()
        yield app, engine
        engine.dispose()


@pytest.fixture
def clock(monkeypatch, server):
    import rules

    def set_time(local_time):
        value = datetime.fromisoformat(local_time)
        monkeypatch.setattr(rules, "now", lambda: value)

    set_time("2026-01-31 20:00:00")
    return set_time


@pytest.fixture
def client(server, clock):
    from models import Base

    app, engine = server
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with TestClient(app) as api:
        yield api


@pytest.fixture
def create_wish(client):
    def create(**changes):
        payload = dict(
            name="降噪耳机", category="数码", price_cents=29900, score=95
        )
        response = client.post("/wishes", json={**payload, **changes})
        assert response.is_success, response.text
        return response.json()

    return create
