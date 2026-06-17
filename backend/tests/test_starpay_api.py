"""
StarPay Collections API tests.
Covers: auth (register/login/me/logout/session), clients CRUD, transactions
(charges/payments), dashboard, owner scoping & 401s.
"""
import os
import uuid
from datetime import datetime, timezone, timedelta

import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "http://localhost:8001").rstrip("/")
API = f"{BASE_URL}/api"

UNIQ = uuid.uuid4().hex[:8]
USER_A = {"name": "Tester A", "email": f"TEST_a_{UNIQ}@starpay.com", "password": "Secret123!"}
USER_B = {"name": "Tester B", "email": f"TEST_b_{UNIQ}@starpay.com", "password": "Secret123!"}


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def token_a(session):
    r = session.post(f"{API}/auth/register", json=USER_A, timeout=20)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "session_token" in data and data["user"]["email"] == USER_A["email"].lower()
    return data["session_token"]


@pytest.fixture(scope="session")
def token_b(session):
    r = session.post(f"{API}/auth/register", json=USER_B, timeout=20)
    assert r.status_code == 200, r.text
    return r.json()["session_token"]


# ---------------- Auth tests ----------------
class TestAuth:
    def test_register_duplicate_blocked(self, session, token_a):
        r = session.post(f"{API}/auth/register", json=USER_A, timeout=20)
        assert r.status_code == 400

    def test_login_success(self, session, token_a):
        r = session.post(
            f"{API}/auth/login",
            json={"email": USER_A["email"], "password": USER_A["password"]},
            timeout=20,
        )
        assert r.status_code == 200, r.text
        assert "session_token" in r.json()

    def test_login_wrong_password(self, session, token_a):
        r = session.post(
            f"{API}/auth/login",
            json={"email": USER_A["email"], "password": "wrong"},
            timeout=20,
        )
        assert r.status_code == 401

    def test_me_requires_auth(self, session):
        r = session.get(f"{API}/auth/me", timeout=20)
        assert r.status_code == 401

    def test_me_returns_user(self, session, token_a):
        r = session.get(f"{API}/auth/me", headers=_auth(token_a), timeout=20)
        assert r.status_code == 200
        body = r.json()
        assert body["email"] == USER_A["email"].lower()
        assert "user_id" in body

    def test_invalid_session_token(self, session):
        r = session.get(f"{API}/auth/me", headers=_auth("not-a-real-token"), timeout=20)
        assert r.status_code == 401

    def test_google_session_rejects_invalid(self, session):
        r = session.post(
            f"{API}/auth/session", json={"session_id": "invalid-fake"}, timeout=20
        )
        assert r.status_code == 401


# ---------------- Clients CRUD ----------------
class TestClientsCRUD:
    def test_list_requires_auth(self, session):
        r = session.get(f"{API}/clients", timeout=20)
        assert r.status_code == 401

    def test_create_get_update_delete(self, session, token_a):
        h = _auth(token_a)
        future = (datetime.now(timezone.utc).date() + timedelta(days=5)).isoformat()
        payload = {
            "name": "TEST_Client_Alpha",
            "phone": "+1-555-0100",
            "email": "alpha@example.com",
            "address": "1 Mars St",
            "plan_name": "Residencial",
            "monthly_amount": 80.0,
            "currency": "$",
            "due_date": future,
            "notes": "n",
        }
        r = session.post(f"{API}/clients", json=payload, headers=h, timeout=20)
        assert r.status_code == 200, r.text
        c = r.json()
        cid = c["id"]
        assert c["balance"] == 80.0
        assert c["status"] == "pending"
        assert c["due_date"] == future

        # GET to verify persistence + initial charge txn
        r = session.get(f"{API}/clients/{cid}", headers=h, timeout=20)
        assert r.status_code == 200
        detail = r.json()
        assert detail["balance"] == 80.0
        txns = detail["transactions"]
        assert len(txns) == 1 and txns[0]["type"] == "charge" and txns[0]["amount"] == 80.0

        # Update
        r = session.put(
            f"{API}/clients/{cid}",
            json={"plan_name": "Business", "monthly_amount": 120.0},
            headers=h,
            timeout=20,
        )
        assert r.status_code == 200
        assert r.json()["plan_name"] == "Business"
        # Verify persistence
        r = session.get(f"{API}/clients/{cid}", headers=h, timeout=20)
        assert r.json()["plan_name"] == "Business"

        # Search filter
        r = session.get(
            f"{API}/clients", params={"search": "Alpha"}, headers=h, timeout=20
        )
        assert r.status_code == 200
        assert any(x["id"] == cid for x in r.json())

        # Delete
        r = session.delete(f"{API}/clients/{cid}", headers=h, timeout=20)
        assert r.status_code == 200
        # GET returns 404
        r = session.get(f"{API}/clients/{cid}", headers=h, timeout=20)
        assert r.status_code == 404

    def test_owner_scoping(self, session, token_a, token_b):
        # A creates a client; B cannot see/access it
        r = session.post(
            f"{API}/clients",
            json={"name": "TEST_Scoped", "monthly_amount": 10.0},
            headers=_auth(token_a),
            timeout=20,
        )
        assert r.status_code == 200
        cid = r.json()["id"]

        # B's list should not contain it
        r = session.get(f"{API}/clients", headers=_auth(token_b), timeout=20)
        assert r.status_code == 200
        assert not any(c["id"] == cid for c in r.json())

        # B's GET on cid should be 404
        r = session.get(f"{API}/clients/{cid}", headers=_auth(token_b), timeout=20)
        assert r.status_code == 404

        # cleanup
        session.delete(f"{API}/clients/{cid}", headers=_auth(token_a), timeout=20)


# ---------------- Transactions ----------------
class TestTransactions:
    @pytest.fixture
    def client_id(self, session, token_a):
        past = (datetime.now(timezone.utc).date() - timedelta(days=2)).isoformat()
        r = session.post(
            f"{API}/clients",
            json={
                "name": "TEST_Tx_Client",
                "monthly_amount": 50.0,
                "due_date": past,
            },
            headers=_auth(token_a),
            timeout=20,
        )
        assert r.status_code == 200
        cid = r.json()["id"]
        # past due + balance > 0 => overdue
        assert r.json()["status"] == "overdue"
        yield cid
        session.delete(f"{API}/clients/{cid}", headers=_auth(token_a), timeout=20)

    def test_add_charge_increments_balance(self, session, token_a, client_id):
        r = session.post(
            f"{API}/clients/{client_id}/charges",
            json={"amount": 25.5, "note": "Extra"},
            headers=_auth(token_a),
            timeout=20,
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert "client" in data and "transaction" in data
        assert data["client"]["balance"] == 75.5
        assert data["transaction"]["type"] == "charge"
        # confirm no ObjectId leak
        assert "_id" not in data["transaction"]

    def test_add_payment_decrements_balance_and_status(self, session, token_a, client_id):
        # current balance 75.5 (from previous test in class) — but test isolation: re-create
        # Actually previous test in same class shared fixture. Pay full amount.
        r = session.get(f"{API}/clients/{client_id}", headers=_auth(token_a), timeout=20)
        bal = r.json()["balance"]
        r = session.post(
            f"{API}/clients/{client_id}/payments",
            json={"amount": bal, "note": "Full"},
            headers=_auth(token_a),
            timeout=20,
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["client"]["balance"] == 0.0
        assert data["client"]["status"] == "paid"
        assert data["transaction"]["type"] == "payment"
        assert "_id" not in data["transaction"]

        # verify transactions list
        r = session.get(f"{API}/clients/{client_id}", headers=_auth(token_a), timeout=20)
        txns = r.json()["transactions"]
        types = [t["type"] for t in txns]
        assert "payment" in types and "charge" in types

    def test_zero_or_negative_rejected(self, session, token_a, client_id):
        r = session.post(
            f"{API}/clients/{client_id}/payments",
            json={"amount": 0},
            headers=_auth(token_a),
            timeout=20,
        )
        assert r.status_code == 400
        r = session.post(
            f"{API}/clients/{client_id}/charges",
            json={"amount": -5},
            headers=_auth(token_a),
            timeout=20,
        )
        assert r.status_code == 400

    def test_txn_on_unknown_client_404(self, session, token_a):
        r = session.post(
            f"{API}/clients/does-not-exist/payments",
            json={"amount": 10},
            headers=_auth(token_a),
            timeout=20,
        )
        assert r.status_code == 404


# ---------------- Dashboard ----------------
class TestDashboard:
    def test_dashboard_requires_auth(self, session):
        r = session.get(f"{API}/dashboard", timeout=20)
        assert r.status_code == 401

    def test_dashboard_aggregates(self, session, token_a):
        h = _auth(token_a)
        past = (datetime.now(timezone.utc).date() - timedelta(days=3)).isoformat()
        future = (datetime.now(timezone.utc).date() + timedelta(days=10)).isoformat()
        created = []
        for name, amount, due in [
            ("TEST_DASH_Overdue", 30.0, past),
            ("TEST_DASH_Pending", 40.0, future),
            ("TEST_DASH_Paid", 0.0, future),
        ]:
            r = session.post(
                f"{API}/clients",
                json={"name": name, "monthly_amount": amount, "due_date": due},
                headers=h,
                timeout=20,
            )
            assert r.status_code == 200
            created.append(r.json()["id"])

        # Pay one client to make a recent payment
        # Pay the overdue one fully
        session.post(
            f"{API}/clients/{created[0]}/payments",
            json={"amount": 30.0},
            headers=h,
            timeout=20,
        )

        r = session.get(f"{API}/dashboard", headers=h, timeout=20)
        assert r.status_code == 200
        d = r.json()
        for key in (
            "total_expected",
            "total_overdue",
            "client_count",
            "overdue_count",
            "paid_count",
            "critical_clients",
            "recent_payments",
        ):
            assert key in d, f"missing {key}"
        assert d["client_count"] >= 3
        # Recent payments should contain at least one
        assert any(p["type"] == "payment" for p in d["recent_payments"])

        # cleanup
        for cid in created:
            session.delete(f"{API}/clients/{cid}", headers=h, timeout=20)


# ---------------- Logout ----------------
class TestLogout:
    def test_logout_invalidates_token(self, session):
        # register a throw-away user
        email = f"TEST_logout_{UNIQ}@starpay.com"
        r = session.post(
            f"{API}/auth/register",
            json={"name": "Logout T", "email": email, "password": "Secret123!"},
            timeout=20,
        )
        assert r.status_code == 200
        token = r.json()["session_token"]

        r = session.post(f"{API}/auth/logout", headers=_auth(token), timeout=20)
        assert r.status_code == 200

        r = session.get(f"{API}/auth/me", headers=_auth(token), timeout=20)
        assert r.status_code == 401
