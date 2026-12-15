from datetime import datetime

import pytest


def test_create_edit_and_list(client, create_wish):
    assert client.get("/health").is_success
    assert client.get("/wishes").json() == []
    wish = create_wish(reason="自习室隔音")
    path = f"/wishes/{wish['id']}"
    assert wish["status"] == "cooling" and wish["hours"] == 24
    assert wish["reviews"] == []
    assert wish["scores"] == [{"at": wish["created_at"], "score": 95}]
    assert (
        datetime.fromisoformat(wish["created_at"]).utcoffset().total_seconds()
        == 28800
    )
    changes = dict(name="轻量耳机", price_cents=28800, reason="通勤")
    edited = client.patch(path, json=changes).json()
    assert all(edited[key] == value for key, value in changes.items())
    assert edited["scores"] == wish["scores"]
    assert client.get(path).json() == edited
    assert client.get("/wishes").json() == [edited]


@pytest.mark.parametrize(
    "bad",
    [
        {"name": "   "},
        {"name": "长" * 61},
        {"category": ""},
        {"price_cents": -1},
        {"score": -1},
        {"score": 101},
        {"hours": 0},
    ],
)
def test_invalid_input_never_inserts(client, bad):
    payload = dict(name="耳机", category="数码", price_cents=100, score=50)
    response = client.post("/wishes", json={**payload, **bad})
    assert response.status_code == 422
    assert client.get("/wishes").json() == []


def test_custom_hours_and_ready_boundary(client, create_wish, clock):
    wish = create_wish(hours=2)
    assert wish["hours"] == 2
    path = f"/wishes/{wish['id']}"
    clock("2026-01-31 21:59:59")
    assert client.get(path).json()["status"] == "cooling"
    clock("2026-01-31 22:00:00")
    assert client.get(path).json()["status"] == "ready"
