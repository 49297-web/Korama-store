# KORAMA extra edge-case API tests (truemoney, file validation, stock, users, oversell)
import os
import uuid
import concurrent.futures as cf
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = {"username": "49297@kalasinpit.ac.th", "password": "Korama@2026"}
PNG = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000"
                    "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")


def H(t):
    return {"Authorization": f"Bearer {t}"}


@pytest.fixture(scope="module")
def admin():
    r = requests.post(f"{API}/auth/login", json=ADMIN)
    assert r.status_code == 200
    return r.json()


def mkuser():
    u = f"test_x{uuid.uuid4().hex[:8]}"
    r = requests.post(f"{API}/auth/register", json={"username": u, "password": "test1234", "confirm_password": "test1234"})
    assert r.status_code == 200
    return r.json()


@pytest.fixture(scope="module")
def prod(admin):
    t = admin["token"]
    r = requests.post(f"{API}/admin/products", headers=H(t), json={"name": "TEST_Extra", "category": "gift_card", "price": 10})
    p = r.json()
    yield p
    requests.delete(f"{API}/admin/products/{p['id']}", headers=H(t))


# TrueMoney link validation
def test_truemoney_links():
    u = mkuser()
    bad = requests.post(f"{API}/topups", headers=H(u["token"]), data={"truemoney_link": "https://evil.com/?v=abc"})
    assert bad.status_code == 400
    ok = requests.post(f"{API}/topups", headers=H(u["token"]), data={"truemoney_link": "https://gift.truemoney.com/campaign/?v=ABC123xyz"})
    assert ok.status_code == 200 and ok.json()["method"] == "truemoney" and ok.json()["status"] == "pending"


# Non-image slip rejected, low amount rejected
def test_slip_validation():
    u = mkuser()
    r = requests.post(f"{API}/topups", headers=H(u["token"]), files={"slip": ("a.txt", b"hello", "text/plain")})
    assert r.status_code == 400
    r = requests.post(f"{API}/topups", headers=H(u["token"]), data={"amount": "5"}, files={"slip": ("a.png", PNG, "image/png")})
    assert r.status_code == 400
    r = requests.post(f"{API}/topups", headers=H(u["token"]), data={"amount": "inf"}, files={"slip": ("a.png", PNG, "image/png")})
    assert r.status_code == 400


# Approve truemoney without amount -> 400; slip private to owner
def test_approve_requires_amount_and_slip_privacy(admin):
    u = mkuser(); other = mkuser()
    t = requests.post(f"{API}/topups", headers=H(u["token"]), data={"truemoney_link": "https://gift.truemoney.com/campaign/?v=Z9"}).json()
    r = requests.post(f"{API}/admin/topups/{t['id']}/approve", headers=H(admin["token"]), json={})
    assert r.status_code == 400
    r = requests.post(f"{API}/admin/topups/{t['id']}/reject", headers=H(admin["token"]), json={"note": "TEST"})
    assert r.status_code == 200 and r.json()["status"] == "rejected"
    r = requests.post(f"{API}/admin/topups/{t['id']}/reject", headers=H(admin["token"]), json={})
    assert r.status_code == 400
    s = requests.post(f"{API}/topups", headers=H(u["token"]), files={"slip": ("a.png", PNG, "image/png")}).json()
    assert requests.get(f"{API}/topups/{s['id']}/slip", headers=H(other["token"])).status_code == 404
    assert requests.get(f"{API}/topups/{s['id']}/slip", headers=H(u["token"])).status_code == 200
    assert requests.get(f"{API}/files/{s['slip_file_id']}").status_code == 404
    requests.post(f"{API}/admin/topups/{s['id']}/reject", headers=H(admin["token"]), json={"note": "TEST"})


# Stock blank lines skipped, sold item cannot be deleted, concurrent oversell prevented
def test_stock_and_oversell(admin, prod):
    t = admin["token"]
    r = requests.post(f"{API}/admin/products/{prod['id']}/stock", headers=H(t), json={"items": "A1\n\n  \nA2\nA3\n"})
    assert r.json()["added"] == 3
    buyers = [mkuser() for _ in range(5)]
    for b in buyers:
        requests.post(f"{API}/admin/users/{b['user']['id']}/balance", headers=H(t), json={"amount": 10})

    def buy(b):
        return requests.post(f"{API}/orders", headers=H(b["token"]), json={"product_id": prod["id"], "quantity": 1})
    with cf.ThreadPoolExecutor(5) as ex:
        res = list(ex.map(buy, buyers))
    ok = [x for x in res if x.status_code == 200]
    assert len(ok) == 3, [x.status_code for x in res]
    codes = sorted(c for x in ok for c in x.json()["order"]["items"])
    assert codes == ["A1", "A2", "A3"]
    for b, x in zip(buyers, res):
        me = requests.get(f"{API}/auth/me", headers=H(b["token"])).json()
        assert me["balance"] == (0 if x.status_code == 200 else 10)
    stock = requests.get(f"{API}/admin/products/{prod['id']}/stock", headers=H(t)).json()
    sold = [s for s in stock if s["status"] == "sold"]
    assert requests.delete(f"{API}/admin/stock/{sold[0]['id']}", headers=H(t)).status_code == 400


# Quantity validation
def test_order_qty_invalid(prod):
    u = mkuser()
    assert requests.post(f"{API}/orders", headers=H(u["token"]), json={"product_id": prod["id"], "quantity": 0}).status_code == 422


# Admin cannot demote self; negative balance blocked
def test_admin_self_demote_and_negative(admin):
    t = admin["token"]
    assert requests.post(f"{API}/admin/users/{admin['user']['id']}/role", headers=H(t), json={"role": "user"}).status_code == 400
    u = mkuser()
    assert requests.post(f"{API}/admin/users/{u['user']['id']}/balance", headers=H(t), json={"amount": -1}).status_code == 400


# Login case-insensitive
def test_login_case_insensitive():
    u = mkuser()
    r = requests.post(f"{API}/auth/login", json={"username": u["user"]["username"].upper(), "password": "test1234"})
    assert r.status_code == 200
