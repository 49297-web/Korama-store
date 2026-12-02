# KORAMA store API regression tests: auth, products, topups, orders, admin
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = {"username": "49297@kalasinpit.ac.th", "password": "Korama@2026"}

PNG = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000"
                    "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")


def H(tok):
    return {"Authorization": f"Bearer {tok}"}


@pytest.fixture(scope="module")
def admin_tok():
    r = requests.post(f"{API}/auth/login", json=ADMIN)
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="module")
def user():
    uname = f"test_{uuid.uuid4().hex[:8]}"
    r = requests.post(f"{API}/auth/register", json={"username": uname, "password": "test1234", "confirm_password": "test1234"})
    assert r.status_code == 200, r.text
    d = r.json()
    return {"username": uname, "token": d["token"], "id": d["user"]["id"]}


@pytest.fixture(scope="module")
def product(admin_tok):
    r = requests.post(f"{API}/admin/products", headers=H(admin_tok), json={
        "name": "TEST_Product", "description": "d", "category": "game_id", "price": 100, "image": "", "featured": False, "active": True})
    assert r.status_code == 200, r.text
    p = r.json()
    yield p
    requests.delete(f"{API}/admin/products/{p['id']}", headers=H(admin_tok))


class TestAuth:
    def test_register_mismatch(self):
        r = requests.post(f"{API}/auth/register", json={"username": "test_mm1", "password": "abcdef", "confirm_password": "abcdeg"})
        assert r.status_code == 400 and "ไม่ตรงกัน" in r.json()["detail"]

    def test_register_duplicate(self, user):
        r = requests.post(f"{API}/auth/register", json={"username": user["username"], "password": "test1234", "confirm_password": "test1234"})
        assert r.status_code == 400 and "ถูกใช้งานแล้ว" in r.json()["detail"]

    def test_register_short_pw(self):
        r = requests.post(f"{API}/auth/register", json={"username": "test_short", "password": "abc", "confirm_password": "abc"})
        assert r.status_code == 400

    def test_login_and_me(self, user):
        r = requests.post(f"{API}/auth/login", json={"username": user["username"].upper(), "password": "test1234"})
        assert r.status_code == 200
        me = requests.get(f"{API}/auth/me", headers=H(r.json()["token"])).json()
        assert me["username"] == user["username"] and me["balance"] == 0 and me["role"] == "user"
        assert "password_hash" not in me

    def test_login_wrong(self, user):
        r = requests.post(f"{API}/auth/login", json={"username": user["username"], "password": "nopenope"})
        assert r.status_code == 401

    def test_admin_login(self, admin_tok):
        assert requests.get(f"{API}/auth/me", headers=H(admin_tok)).json()["role"] == "admin"

    def test_non_admin_forbidden(self, user):
        assert requests.get(f"{API}/admin/stats", headers=H(user["token"])).status_code == 403
        assert requests.get(f"{API}/admin/stats").status_code == 401


class TestCatalog:
    def test_categories(self):
        r = requests.get(f"{API}/categories")
        assert r.status_code == 200 and len(r.json()) == 5

    def test_products_filter_search(self):
        allp = requests.get(f"{API}/products").json()
        assert len(allp) > 0 and all("stock" in p and "_id" not in p for p in allp)
        cat = requests.get(f"{API}/products", params={"category": "premium_app"}).json()
        assert cat and all(p["category"] == "premium_app" for p in cat)
        s = requests.get(f"{API}/products", params={"q": "netflix"}).json()
        assert s and all("netflix" in p["name"].lower() for p in s)

    def test_product_404(self):
        assert requests.get(f"{API}/products/nope").status_code == 404


class TestFlow:
    def test_topup_validation(self, user):
        r = requests.post(f"{API}/topups", headers=H(user["token"]), data={"amount": "5"}, files={"slip": ("s.png", PNG, "image/png")})
        assert r.status_code == 400
        r = requests.post(f"{API}/topups", headers=H(user["token"]), data={"amount": "100"}, files={"slip": ("s.txt", b"x", "text/plain")})
        assert r.status_code == 400

    def test_topup_approve_reject_buy(self, user, admin_tok, product):
        ut = H(user["token"])
        r = requests.post(f"{API}/topups", headers=ut, data={"amount": "300"}, files={"slip": ("s.png", PNG, "image/png")})
        assert r.status_code == 200, r.text
        t1 = r.json()
        assert t1["status"] == "pending" and t1["amount"] == 300
        mine = requests.get(f"{API}/topups/me", headers=ut).json()
        assert any(t["id"] == t1["id"] for t in mine)
        sl = requests.get(f"{API}/topups/{t1['id']}/slip", headers=ut)
        assert sl.status_code == 200 and sl.content == PNG
        assert requests.get(f"{API}/topups/{t1['id']}/slip").status_code == 401
        t2 = requests.post(f"{API}/topups", headers=ut, data={"amount": "50"}, files={"slip": ("s.png", PNG, "image/png")}).json()
        pend = requests.get(f"{API}/admin/topups", params={"status": "pending"}, headers=H(admin_tok)).json()
        assert {t1["id"], t2["id"]} <= {t["id"] for t in pend}
        a = requests.post(f"{API}/admin/topups/{t1['id']}/approve", headers=H(admin_tok), json={"note": "ok"})
        assert a.status_code == 200 and a.json()["status"] == "approved"
        assert requests.post(f"{API}/admin/topups/{t1['id']}/approve", headers=H(admin_tok), json={}).status_code == 400
        rj = requests.post(f"{API}/admin/topups/{t2['id']}/reject", headers=H(admin_tok), json={"note": "bad"})
        assert rj.status_code == 200 and rj.json()["status"] == "rejected"
        assert requests.get(f"{API}/auth/me", headers=ut).json()["balance"] == 300
        pid = product["id"]
        r = requests.post(f"{API}/admin/products/{pid}/stock", headers=H(admin_tok), json={"items": "CODE-A\n\nCODE-B\nCODE-C\n"})
        assert r.json()["added"] == 3
        assert requests.get(f"{API}/products/{pid}").json()["stock"] == 3
        assert requests.post(f"{API}/orders", headers=ut, json={"product_id": pid, "quantity": 4}).status_code == 400
        o = requests.post(f"{API}/orders", headers=ut, json={"product_id": pid, "quantity": 2})
        assert o.status_code == 200, o.text
        od = o.json()
        assert od["balance"] == 100 and od["order"]["items"] == ["CODE-A", "CODE-B"]
        assert requests.get(f"{API}/products/{pid}").json()["stock"] == 1
        assert requests.post(f"{API}/orders", headers=ut, json={"product_id": pid, "quantity": 1}).status_code == 200
        assert requests.get(f"{API}/auth/me", headers=ut).json()["balance"] == 0
        requests.post(f"{API}/admin/products/{pid}/stock", headers=H(admin_tok), json={"items": "CODE-D"})
        r = requests.post(f"{API}/orders", headers=ut, json={"product_id": pid, "quantity": 1})
        assert r.status_code == 400 and "ไม่เพียงพอ" in r.json()["detail"]
        mine = requests.get(f"{API}/orders/me", headers=ut).json()
        assert len(mine) == 2
        allo = requests.get(f"{API}/admin/orders", headers=H(admin_tok)).json()
        assert od["order"]["id"] in {x["id"] for x in allo}
        st = requests.get(f"{API}/admin/products/{pid}/stock", headers=H(admin_tok)).json()
        avail = [s for s in st if s["status"] == "available"]
        sold = [s for s in st if s["status"] == "sold"]
        assert len(avail) == 1 and len(sold) == 3
        assert requests.delete(f"{API}/admin/stock/{sold[0]['id']}", headers=H(admin_tok)).status_code == 400
        assert requests.delete(f"{API}/admin/stock/{avail[0]['id']}", headers=H(admin_tok)).status_code == 200


class TestAdmin:
    def test_product_edit_delete(self, admin_tok):
        p = requests.post(f"{API}/admin/products", headers=H(admin_tok), json={"name": "TEST_P2", "category": "game_items", "price": 10}).json()
        u = requests.put(f"{API}/admin/products/{p['id']}", headers=H(admin_tok), json={"name": "TEST_P2b", "category": "game_items", "price": 20})
        assert u.status_code == 200 and u.json()["price"] == 20
        assert requests.get(f"{API}/products/{p['id']}").json()["name"] == "TEST_P2b"
        assert requests.post(f"{API}/admin/products", headers=H(admin_tok), json={"name": "TEST_x", "category": "bad", "price": 1}).status_code == 400
        assert requests.delete(f"{API}/admin/products/{p['id']}", headers=H(admin_tok)).status_code == 200
        assert requests.get(f"{API}/products/{p['id']}").status_code == 404
        assert p["id"] not in {x["id"] for x in requests.get(f"{API}/admin/products", headers=H(admin_tok)).json()}

    def test_users_balance_role(self, admin_tok, user):
        users = requests.get(f"{API}/admin/users", headers=H(admin_tok)).json()
        assert all("password_hash" not in x for x in users)
        assert user["id"] in {x["id"] for x in users}
        r = requests.post(f"{API}/admin/users/{user['id']}/balance", headers=H(admin_tok), json={"amount": 50})
        assert r.status_code == 200 and r.json()["balance"] >= 50
        b = r.json()["balance"]
        assert requests.post(f"{API}/admin/users/{user['id']}/balance", headers=H(admin_tok), json={"amount": -(b + 1)}).status_code == 400
        assert requests.post(f"{API}/admin/users/{user['id']}/balance", headers=H(admin_tok), json={"amount": -b}).json()["balance"] == 0
        assert requests.post(f"{API}/admin/users/{user['id']}/role", headers=H(admin_tok), json={"role": "admin"}).status_code == 200
        assert requests.get(f"{API}/auth/me", headers=H(user["token"])).json()["role"] == "admin"
        assert requests.post(f"{API}/admin/users/{user['id']}/role", headers=H(admin_tok), json={"role": "user"}).status_code == 200
        me = requests.get(f"{API}/auth/me", headers=H(admin_tok)).json()
        assert requests.post(f"{API}/admin/users/{me['id']}/role", headers=H(admin_tok), json={"role": "user"}).status_code == 400

    def test_stats(self, admin_tok):
        s = requests.get(f"{API}/admin/stats", headers=H(admin_tok)).json()
        for k in ["revenue", "topup_total", "orders", "users", "products", "stock_available", "pending_topups", "recent_orders"]:
            assert k in s

    def test_change_password(self, user):
        ut = H(user["token"])
        assert requests.post(f"{API}/auth/change-password", headers=ut, json={"current_password": "wrong1", "new_password": "newpass1"}).status_code == 400
        assert requests.post(f"{API}/auth/change-password", headers=ut, json={"current_password": "test1234", "new_password": "newpass1"}).status_code == 200
        assert requests.post(f"{API}/auth/login", json={"username": user["username"], "password": "newpass1"}).status_code == 200


class TestEdge:
    def test_topup_nan_amount_rejected(self, user):
        r = requests.post(f"{API}/topups", headers=H(user["token"]), data={"amount": "nan"}, files={"slip": ("s.png", PNG, "image/png")})
        assert r.status_code in (400, 422), f"NaN accepted: {r.status_code} {r.text[:200]}"
