import json
import pytest
from app import create_app
from config import TestConfig


def make_test_app(data_dir):
    class IsolatedConfig(TestConfig):
        DATA_DIR = data_dir

    return create_app(IsolatedConfig)


@pytest.fixture()
def data_dir(tmp_path):
    return tmp_path / "data"


@pytest.fixture()
def client(data_dir):
    app = make_test_app(data_dir)
    return app.test_client()


def register_and_login(client, full_name, email, password="password123"):
    res = client.post(
        "/api/auth/register",
        json={"fullName": full_name, "email": email, "password": password},
    )
    assert res.status_code == 201
    body = res.get_json()
    return body["token"], body["user"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_json_files_auto_created_and_corrupted_recovery(data_dir):
    app = make_test_app(data_dir)
    for name in ("users.json", "expenses.json", "budgets.json"):
        file_path = data_dir / name
        assert file_path.exists()
        assert json.loads(file_path.read_text(encoding="utf-8")) == []

    # Simulate corrupted JSON file and verify safe recovery on re-init
    (data_dir / "expenses.json").write_text("{corrupt-json", encoding="utf-8")
    app2 = make_test_app(data_dir)
    storage = app2.extensions["storage"]
    assert storage.read_all("expenses.json") == []
    backups = list(data_dir.glob("expenses.corrupt.*.bak"))
    assert len(backups) == 1


def test_registration_login_and_jwt_protection(client, data_dir):
    # Protected endpoint blocked without JWT
    unauth = client.get("/api/auth/me")
    assert unauth.status_code == 401

    # Invalid registration rejected
    bad_reg = client.post(
        "/api/auth/register",
        json={"fullName": "A", "email": "not-an-email", "password": "123"},
    )
    assert bad_reg.status_code == 400

    # Valid registration
    token, user = register_and_login(client, "Alex Rivera", "alex@example.com")
    assert user["email"] == "alex@example.com"
    assert "password_hash" not in user

    # Password hash persisted safely in JSON
    users_raw = json.loads((data_dir / "users.json").read_text(encoding="utf-8"))
    assert len(users_raw) == 1
    assert users_raw[0]["password_hash"] != "password123"

    # Duplicate email conflict
    dup = client.post(
        "/api/auth/register",
        json={"fullName": "Alex Two", "email": "alex@example.com", "password": "password123"},
    )
    assert dup.status_code == 409

    # Wrong password rejected
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "alex@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Valid login + /me
    login_res = client.post(
        "/api/auth/login",
        json={"email": "alex@example.com", "password": "password123"},
    )
    assert login_res.status_code == 200
    me_res = client.get("/api/auth/me", headers=auth_headers(token))
    assert me_res.status_code == 200
    assert me_res.get_json()["user"]["id"] == user["id"]


def test_profile_settings_and_budgets(client):
    token, _ = register_and_login(client, "Alex Rivera", "alex@example.com")

    # Get & Update profile
    prof_res = client.get("/api/settings/profile", headers=auth_headers(token))
    assert prof_res.status_code == 200
    assert prof_res.get_json()["profile"]["fullName"] == "Alex Rivera"

    upd_res = client.put(
        "/api/settings/profile",
        headers=auth_headers(token),
        json={
            "fullName": "Alex M. Rivera",
            "email": "alex.m@example.com",
            "phone": "+91 98765 00001",
            "occupation": "Student",
            "institution": "State University",
        },
    )
    assert upd_res.status_code == 200
    updated_prof = upd_res.get_json()["profile"]
    assert updated_prof["fullName"] == "Alex M. Rivera"
    assert updated_prof["occupation"] == "Student"
    assert updated_prof["institution"] == "State University"

    # Create budget for 11/2026
    b1 = client.post(
        "/api/budgets",
        headers=auth_headers(token),
        json={"amount": 20000, "month": 11, "year": 2026},
    )
    assert b1.status_code == 201
    assert b1.get_json()["budget"]["amount"] == 20000

    # Duplicate budget for same month/year rejected
    dup_b = client.post(
        "/api/budgets",
        headers=auth_headers(token),
        json={"amount": 25000, "month": 11, "year": 2026},
    )
    assert dup_b.status_code == 409

    # Update via PUT
    b_upd = client.put(
        "/api/budgets",
        headers=auth_headers(token),
        json={"amount": 25000, "month": 11, "year": 2026},
    )
    assert b_upd.status_code == 200
    assert b_upd.get_json()["budget"]["amount"] == 25000

    # Retrieve filtered budget
    b_get = client.get("/api/budgets?month=11&year=2026", headers=auth_headers(token))
    assert b_get.status_code == 200
    assert b_get.get_json()["budget"]["amount"] == 25000


def test_expenses_filtering_dashboard_analytics_and_insights(client):
    token, _ = register_and_login(client, "Priya Nair", "priya@example.com")

    # Set budget for Nov 2026
    client.put(
        "/api/budgets",
        headers=auth_headers(token),
        json={"amount": 10000, "month": 11, "year": 2026},
    )

    # Previous month (Oct 2026) expense
    e_prev = client.post(
        "/api/expenses",
        headers=auth_headers(token),
        json={
            "amount": 2000,
            "description": "Metro Pass",
            "category": "Transport",
            "expense_date": "2026-10-12",
            "payment_method": "UPI",
        },
    )
    assert e_prev.status_code == 201

    # Current month (Nov 2026) expenses (one auto-categorized)
    e1 = client.post(
        "/api/expenses",
        headers=auth_headers(token),
        json={
            "amount": 5000,
            "description": "Swiggy lunch order",
            "expense_date": "2026-11-10",
            "payment_method": "UPI",
        },
    )
    assert e1.status_code == 201
    e1_data = e1.get_json()["expense"]
    assert e1_data["category"] == "Food"
    assert e1_data["ai_categorized"] is True

    e2 = client.post(
        "/api/expenses",
        headers=auth_headers(token),
        json={
            "amount": 4000,
            "description": "Uber rides",
            "category": "Transport",
            "expense_date": "2026-11-15",
            "payment_method": "Card",
        },
    )
    assert e2.status_code == 201
    e2_id = e2.get_json()["expense"]["id"]

    # Filter & Search
    search_res = client.get(
        "/api/expenses?search=Swiggy&month=11&year=2026",
        headers=auth_headers(token),
    )
    assert search_res.status_code == 200
    assert search_res.get_json()["summary"]["total_transactions"] == 1
    assert search_res.get_json()["summary"]["filtered_spending"] == 5000

    # Payment & Category filter
    pay_res = client.get(
        "/api/expenses?payment_method=Card&category=Transport&month=11&year=2026",
        headers=auth_headers(token),
    )
    assert pay_res.get_json()["expenses"][0]["id"] == e2_id

    # Sort by amount asc
    sort_res = client.get(
        "/api/expenses?month=11&year=2026&sort_by=amount&sort_order=asc",
        headers=auth_headers(token),
    )
    amounts = [x["amount"] for x in sort_res.get_json()["expenses"]]
    assert amounts == [4000.0, 5000.0]

    # Dashboard calculations (9000 / 10000 = 90% -> warning)
    dash = client.get("/api/dashboard?month=11&year=2026", headers=auth_headers(token))
    assert dash.status_code == 200
    dash_data = dash.get_json()
    assert dash_data["summary"]["total_spending"] == 9000.0
    assert dash_data["summary"]["monthly_budget"] == 10000.0
    assert dash_data["summary"]["remaining_budget"] == 1000.0
    assert dash_data["summary"]["budget_used_percent"] == 90.0
    assert dash_data["summary"]["budget_status"] == "warning"
    assert dash_data["summary"]["expense_count"] == 2

    # Analytics calculations
    analytics = client.get("/api/analytics?month=11&year=2026", headers=auth_headers(token))
    assert analytics.status_code == 200
    an_data = analytics.get_json()
    assert an_data["summary"]["highest_category"] == "Food"
    assert an_data["summary"]["lowest_category"] == "Transport"
    assert an_data["summary"]["average_monthly"] == 5500.0
    assert "Food" in an_data["category_insights"]["increased"]

    # Insights rules (budget warning + Transport spike)
    ins = client.get("/api/insights?month=11&year=2026", headers=auth_headers(token))
    assert ins.status_code == 200
    ins_data = ins.get_json()
    assert ins_data["has_data"] is True
    assert "Approaching budget limit" in ins_data["cards"]["alert"]

    # Exact date filtering on dashboard, analytics & insights (2026-11-10 has only 5000 Food)
    dash_day = client.get("/api/dashboard?date=2026-11-10", headers=auth_headers(token))
    assert dash_day.status_code == 200
    assert dash_day.get_json()["summary"]["total_spending"] == 5000.0
    assert dash_day.get_json()["summary"]["expense_count"] == 1
    assert dash_day.get_json()["summary"]["monthly_budget"] == 10000.0

    an_day = client.get("/api/analytics?date=2026-11-10", headers=auth_headers(token))
    assert an_day.status_code == 200
    assert an_day.get_json()["summary"]["total_spending"] == 5000.0

    ins_day = client.get("/api/insights?date=2026-11-10", headers=auth_headers(token))
    assert ins_day.status_code == 200
    assert ins_day.get_json()["has_data"] is True

    # Update & Delete expense
    upd = client.put(
        f"/api/expenses/{e2_id}",
        headers=auth_headers(token),
        json={"amount": 3500},
    )
    assert upd.status_code == 200
    assert upd.get_json()["expense"]["amount"] == 3500.0

    del_res = client.delete(f"/api/expenses/{e2_id}", headers=auth_headers(token))
    assert del_res.status_code == 200
    assert client.get(f"/api/expenses/{e2_id}", headers=auth_headers(token)).status_code == 404

    # Reset endpoint clears user's remaining expenses & budgets
    reset_res = client.delete("/api/settings/reset", headers=auth_headers(token))
    assert reset_res.status_code == 200
    assert reset_res.get_json()["reset"] is True
    assert client.get("/api/expenses", headers=auth_headers(token)).get_json()["expenses"] == []
    assert client.get("/api/budgets?month=11&year=2026", headers=auth_headers(token)).get_json()["budget"] is None


def test_user_isolation_and_persistence_across_restart(data_dir):
    app1 = make_test_app(data_dir)
    client1 = app1.test_client()

    token_a, _ = register_and_login(client1, "User A", "usera@example.com")
    token_b, _ = register_and_login(client1, "User B", "userb@example.com")

    exp_res = client1.post(
        "/api/expenses",
        headers=auth_headers(token_a),
        json={
            "amount": 1200,
            "description": "Private Purchase",
            "category": "Shopping",
            "expense_date": "2026-11-20",
        },
    )
    exp_id = exp_res.get_json()["expense"]["id"]

    # User B cannot access, edit, or delete User A's expense
    assert client1.get(f"/api/expenses/{exp_id}", headers=auth_headers(token_b)).status_code == 403
    assert (
        client1.put(
            f"/api/expenses/{exp_id}",
            headers=auth_headers(token_b),
            json={"amount": 1},
        ).status_code
        == 403
    )
    assert client1.delete(f"/api/expenses/{exp_id}", headers=auth_headers(token_b)).status_code == 403
    assert client1.get("/api/expenses", headers=auth_headers(token_b)).get_json()["expenses"] == []

    # Simulate backend restart with brand-new app instance on same JSON files
    app2 = make_test_app(data_dir)
    client2 = app2.test_client()

    login_a = client2.post(
        "/api/auth/login",
        json={"email": "usera@example.com", "password": "password123"},
    )
    assert login_a.status_code == 200
    fresh_token = login_a.get_json()["token"]
    persisted = client2.get("/api/expenses", headers=auth_headers(fresh_token))
    assert len(persisted.get_json()["expenses"]) == 1
    assert persisted.get_json()["expenses"][0]["description"] == "Private Purchase"
