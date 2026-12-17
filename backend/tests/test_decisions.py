from datetime import datetime

import pytest


def test_append_scores_and_restart_wait(client, create_wish, clock):
    wish = create_wish()
    path = f"/wishes/{wish['id']}"
    clock("2026-01-31 21:00:00")
    assert client.post(path + "/scores", json={"score": 70}).status_code == 200
    clock("2026-01-31 23:00:00")
    scored = client.post(path + "/scores", json={"score": 40}).json()
    assert [entry["score"] for entry in scored["scores"]] == [95, 70, 40]
    restart = client.post(path + "/decision", json={"action": "wait", "hours": 2})
    assert restart.status_code == 200
    row = restart.json()
    assert row["scores"] == scored["scores"]
    assert row["status"] == "cooling"
    assert datetime.fromisoformat(row["end_at"]).hour == 1
    clock("2026-02-01 01:00:00")
    assert client.get(path).json()["status"] == "ready"


@pytest.mark.parametrize("action", ["buy", "drop"])
def test_final_decision_blocks_further_changes(client, create_wish, action):
    wish = create_wish()
    path = f"/wishes/{wish['id']}"
    payload = {"action": action}
    if action == "buy":
        payload.update(paid_cents=28800, bought_at="2026-01-31T19:00:00+08:00")
    row = client.post(path + "/decision", json=payload).json()
    assert row["status"] == ("bought" if action == "buy" else "dropped")
    assert row["scores"] == wish["scores"]
    assert all(r["stars"] is None for r in row["reviews"])
    assert len(row["reviews"]) == (3 if action == "buy" else 0)
    if action == "buy":
        assert row["paid_cents"] == 28800
        assert datetime.fromisoformat(row["bought_at"]).hour == 19
    else:
        assert row["paid_cents"] is None and row["bought_at"] is None
        assert row["dropped_at"] is not None
    assert client.post(path + "/decision", json=payload).status_code == 409
    assert client.post(path + "/scores", json={"score": 20}).status_code == 409
    assert client.patch(path, json={"price_cents": 100}).status_code == 409
    assert client.get(path).json() == row


def test_invalid_and_other_identity_cannot_change_wish(client, create_wish):
    wish = create_wish()
    path = f"/wishes/{wish['id']}"
    assert client.post(path + "/scores", json={"score": 101}).status_code == 422
    for payload in (
        {"action": "wait", "hours": 0},
        {
            "action": "buy",
            "paid_cents": 0,
            "bought_at": "2026-02-01T00:00:00+08:00",
        },
        {"action": "buy", "paid_cents": 28800},
        {
            "action": "buy",
            "paid_cents": -1,
            "bought_at": "2026-01-31T19:00:00+08:00",
        },
    ):
        assert client.post(path + "/decision", json=payload).status_code == 422
    assert (
        client.post(
            path + "/decision",
            json={"action": "drop"},
            headers={"X-User-Id": "demo"},
        ).status_code
        == 404
    )
    assert client.get(path).json() == wish
