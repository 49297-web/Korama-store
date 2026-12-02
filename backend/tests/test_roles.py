# Owner > Admin > Member role/permission tests. Run sequentially: pytest tests/test_roles.py -n 0
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
OWNER = {"username": "49297@kalasinpit.ac.th", "password": "Korama@2026"}


def login(username, password):
    r = requests.post(f"{BASE_URL}/api/auth/login", json={"username": username, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def hdr(tok):
    return {"Authorization": f"Bearer {tok}"}


def register(extra=None):
    name = f"test_role_{uuid.uuid4().hex[:8]}"
    body = {"username": name, "password": "pass1234", "confirm_password": "pass1234", **(extra or {})}
    r = requests.post(f"{BASE_URL}/api/auth/register", json=body)
    assert r.status_code == 200, r.text
    d = r.json()
    return {"username": name, "password": "pass1234", "token": d["token"], "user": d["user"]}


@pytest.fixture(scope="module")
def owner():
    d = login(**OWNER)
    assert d["user"]["is_owner"] is True and d["user"]["rank"] == "owner" and d["user"]["role"] == "admin"
    return d


@pytest.fixture(scope="module")
def plain_admin(owner):
    m = register()
    r = requests.post(f"{BASE_URL}/api/admin/users/{m['user']['id']}/role", json={"role": "admin"}, headers=hdr(owner["token"]))
    assert r.status_code == 200 and r.json()["rank"] == "admin"
    return m


# registration always member
def test_register_ignores_role_and_owner():
    m = register({"role": "admin", "is_owner": True})
    assert m["user"]["role"] == "user" and m["user"]["is_owner"] is False and m["user"]["rank"] == "member"
    me = requests.get(f"{BASE_URL}/api/auth/me", headers=hdr(m["token"])).json()
    assert me["rank"] == "member"
    assert requests.get(f"{BASE_URL}/api/admin/users", headers=hdr(m["token"])).status_code == 403


# exactly one owner listed
def test_admin_users_ranks(owner):
    users = requests.get(f"{BASE_URL}/api/admin/users", headers=hdr(owner["token"])).json()
    owners = [u for u in users if u["rank"] == "owner"]
    assert len(owners) == 1 and owners[0]["username"] == OWNER["username"]
    assert all("password_hash" not in u and "_id" not in u for u in users)


# appoint/revoke
def test_owner_appoint_and_revoke(owner):
    m = register()
    uid = m["user"]["id"]
    r = requests.post(f"{BASE_URL}/api/admin/users/{uid}/role", json={"role": "admin"}, headers=hdr(owner["token"]))
    assert r.status_code == 200 and r.json()["rank"] == "admin"
    assert requests.get(f"{BASE_URL}/api/auth/me", headers=hdr(m["token"])).json()["rank"] == "admin"
    r = requests.post(f"{BASE_URL}/api/admin/users/{uid}/role", json={"role": "user"}, headers=hdr(owner["token"]))
    assert r.status_code == 200 and r.json()["rank"] == "member"
    assert requests.get(f"{BASE_URL}/api/admin/users", headers=hdr(m["token"])).status_code == 403


def test_role_validation(owner):
    m = register()
    uid = m["user"]["id"]
    assert requests.post(f"{BASE_URL}/api/admin/users/{uid}/role", json={"role": "owner"}, headers=hdr(owner["token"])).status_code == 400
    assert requests.post(f"{BASE_URL}/api/admin/users/{uid}/role", json={"role": "superuser"}, headers=hdr(owner["token"])).status_code == 400
    # owner cannot change self
    assert requests.post(f"{BASE_URL}/api/admin/users/{owner['user']['id']}/role", json={"role": "user"}, headers=hdr(owner["token"])).status_code == 400
    me = requests.get(f"{BASE_URL}/api/auth/me", headers=hdr(owner["token"])).json()
    assert me["rank"] == "owner"


def test_plain_admin_restrictions(owner, plain_admin):
    tok = plain_admin["token"]
    m = register()
    # cannot set roles
    assert requests.post(f"{BASE_URL}/api/admin/users/{m['user']['id']}/role", json={"role": "admin"}, headers=hdr(tok)).status_code == 403
    assert requests.post(f"{BASE_URL}/api/admin/users/{owner['user']['id']}/role", json={"role": "user"}, headers=hdr(tok)).status_code == 403
    # cannot edit owner balance
    before = requests.get(f"{BASE_URL}/api/auth/me", headers=hdr(owner["token"])).json()["balance"]
    assert requests.post(f"{BASE_URL}/api/admin/users/{owner['user']['id']}/balance", json={"amount": 5}, headers=hdr(tok)).status_code == 403
    after = requests.get(f"{BASE_URL}/api/auth/me", headers=hdr(owner["token"])).json()["balance"]
    assert before == after
    # can edit member balance
    r = requests.post(f"{BASE_URL}/api/admin/users/{m['user']['id']}/balance", json={"amount": 5}, headers=hdr(tok))
    assert r.status_code == 200 and r.json()["balance"] == 5
    # cannot transfer
    assert requests.post(f"{BASE_URL}/api/owner/transfer", json={"target_user_id": m["user"]["id"], "current_password": "pass1234"}, headers=hdr(tok)).status_code == 403
    # can still access admin endpoints
    assert requests.get(f"{BASE_URL}/api/admin/stats", headers=hdr(tok)).status_code == 200


def test_member_cannot_transfer_or_set_role(owner):
    m = register()
    assert requests.post(f"{BASE_URL}/api/owner/transfer", json={"target_user_id": m["user"]["id"], "current_password": "pass1234"}, headers=hdr(m["token"])).status_code == 403
    assert requests.post(f"{BASE_URL}/api/admin/users/{m['user']['id']}/role", json={"role": "admin"}, headers=hdr(m["token"])).status_code == 403


def test_transfer_errors(owner):
    m = register()
    t = hdr(owner["token"])
    assert requests.post(f"{BASE_URL}/api/owner/transfer", json={"target_user_id": m["user"]["id"], "current_password": "wrong"}, headers=t).status_code == 400
    assert requests.post(f"{BASE_URL}/api/owner/transfer", json={"target_user_id": owner["user"]["id"], "current_password": OWNER["password"]}, headers=t).status_code == 400
    assert requests.post(f"{BASE_URL}/api/owner/transfer", json={"target_user_id": "nope", "current_password": OWNER["password"]}, headers=t).status_code == 404
    me = requests.get(f"{BASE_URL}/api/auth/me", headers=t).json()
    assert me["rank"] == "owner"
    assert requests.get(f"{BASE_URL}/api/auth/me", headers=hdr(m["token"])).json()["rank"] == "member"


# full transfer and restore (always restores)
def test_transfer_and_back(owner):
    m = register()
    t = hdr(owner["token"])
    transferred = False
    try:
        r = requests.post(f"{BASE_URL}/api/owner/transfer", json={"target_user_id": m["user"]["id"], "current_password": OWNER["password"]}, headers=t)
        assert r.status_code == 200, r.text
        transferred = True
        assert r.json()["new_owner"]["rank"] == "owner"
        old = requests.get(f"{BASE_URL}/api/auth/me", headers=t).json()
        assert old["rank"] == "admin" and old["role"] == "admin" and old["is_owner"] is False
        users = requests.get(f"{BASE_URL}/api/admin/users", headers=hdr(m["token"])).json()
        assert [u["id"] for u in users if u["is_owner"]] == [m["user"]["id"]]
        # old owner now plain admin -> cannot set roles
        assert requests.post(f"{BASE_URL}/api/admin/users/{m['user']['id']}/role", json={"role": "user"}, headers=t).status_code == 403
        # new owner cannot be demoted via role endpoint by itself either
        assert requests.post(f"{BASE_URL}/api/admin/users/{m['user']['id']}/role", json={"role": "user"}, headers=hdr(m["token"])).status_code == 400
    finally:
        if transferred:
            r = requests.post(f"{BASE_URL}/api/owner/transfer", json={"target_user_id": owner["user"]["id"], "current_password": m["password"]}, headers=hdr(m["token"]))
            assert r.status_code == 200, r.text
    me = requests.get(f"{BASE_URL}/api/auth/me", headers=t).json()
    assert me["rank"] == "owner"
    nm = requests.get(f"{BASE_URL}/api/auth/me", headers=hdr(m["token"])).json()
    assert nm["rank"] == "admin"
    # demote back to member
    assert requests.post(f"{BASE_URL}/api/admin/users/{m['user']['id']}/role", json={"role": "user"}, headers=t).status_code == 200
