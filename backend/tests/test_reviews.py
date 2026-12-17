from datetime import datetime

import pytest


@pytest.mark.parametrize(
    "bought_at, expected",
    [
        ("2026-01-31 20:00", "2026-02-28 20:00"),
        ("2024-01-31 20:00", "2024-02-29 20:00"),
        ("2026-12-31 23:59", "2027-01-31 23:59"),
        ("2026-05-15 17:05", "2026-06-15 17:05"),
    ],
)
def test_natural_month(bought_at, expected):
    from rules import review_dates

    dates = review_dates(datetime.fromisoformat(bought_at))
    assert dates["m1"] == datetime.fromisoformat(expected)


@pytest.fixture
def bought(client, create_wish):
    path = f"/wishes/{create_wish()['id']}"
    response = client.post(
        path + "/decision",
        json={
            "action": "buy",
            "paid_cents": 28800,
            "bought_at": "2026-01-31T12:00:00Z",
        },
    )
    assert response.is_success
    return path


@pytest.mark.parametrize("stage,day", [("d3", "03"), ("d7", "07"), ("m1", "28")])
def test_boundary(client, clock, bought, stage, day):
    date = f"2026-02-{day}"
    payload = {"stage": stage, "stars": 5}
    clock(date + " 19:59:59")
    rows = client.get(bought).json()["reviews"]
    item = next(row for row in rows if row["stage"] == stage)
    assert item["due_at"] == date + "T20:00:00.000+08:00"
    assert not item["available"]
    assert client.post(bought + "/reviews", json=payload).status_code == 409
    clock(date + " 20:00:00")
    assert client.post(bought + "/reviews", json=payload).status_code == 200


def test_out_of_order_and_read_only(client, clock, bought):
    clock("2026-03-01 12:30")
    url = bought + "/reviews"
    for stage, stars in [("m1", 2), ("d3", 5)]:
        assert client.post(url, json={"stage": stage, "stars": stars}).is_success
    rows = client.get(bought).json()["reviews"]
    assert [r["stars"] for r in rows] == [5, None, 2]
    assert rows[1]["rated_at"] is None
    assert rows[2]["rated_at"] == "2026-03-01T12:30:00.000+08:00"
    clock("2026-03-02 10:00")
    for stars in (2, 4):
        assert (
            client.post(url, json={"stage": "m1", "stars": stars}).status_code
            == 409
        )
    assert client.get(bought).json()["reviews"] == rows
    result = client.post(url, json={"stage": "d7", "stars": 4}).json()
    assert [r["stars"] for r in result["reviews"]] == [5, 4, 2]


def test_invalid_review(client, clock, bought):
    clock("2026-03-01 12:30")
    url = bought + "/reviews"
    for stars in (0, 6, 2.5, "3", True, None):
        assert (
            client.post(url, json={"stage": "d3", "stars": stars}).status_code
            == 422
        )
    for stage in ("", "d30", "month"):
        assert (
            client.post(url, json={"stage": stage, "stars": 3}).status_code == 422
        )
    valid = {"stage": "d3", "stars": 1}
    assert client.post(url, json={**valid, "available": True}).status_code == 422
    assert (
        client.post(url, json=valid, headers={"X-User-Id": "demo"}).status_code
        == 404
    )
    assert all(r["stars"] is None for r in client.get(bought).json()["reviews"])


def test_never_bought(client, create_wish, clock):
    path = f"/wishes/{create_wish()['id']}"
    clock("2026-03-01 12:30")
    payload = {"stage": "d3", "stars": 5}
    assert client.post(path + "/reviews", json=payload).status_code == 409
    assert client.post(path + "/decision", json={"action": "drop"}).is_success
    assert client.post(path + "/reviews", json=payload).status_code == 409
    assert client.get(path).json()["reviews"] == []
