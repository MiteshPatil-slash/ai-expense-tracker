import csv
import pytest
from app import create_app
from config import TestConfig
from ml.feedback import record_user_feedback
from ml.predictor import (
    ExpenseCategoryPredictor,
    ModelNotTrainedError,
    predict_expense_category,
)
from ml.retrain_model import retrain_with_feedback
from ml.train_model import DATASET_PATH, MODEL_PATH, train_and_evaluate


def make_ml_test_app(data_dir, model_path=MODEL_PATH, feedback_path=None):
    class MlTestConfig(TestConfig):
        DATA_DIR = data_dir
        ML_MODEL_PATH = model_path
        ML_FEEDBACK_PATH = feedback_path
        DISABLE_FEEDBACK_CAPTURE = feedback_path is None

    return create_app(MlTestConfig)


@pytest.fixture()
def ensured_model():
    if not MODEL_PATH.exists():
        train_and_evaluate(verbose=False)
    return MODEL_PATH


def test_predictor_loads_model_and_predicts_all_categories(ensured_model):
    predictor = ExpenseCategoryPredictor(ensured_model)
    samples = [
        ("Bought groceries from Dmart", "Groceries"),
        ("Paid Uber ride to college", "Transport"),
        ("Netflix monthly subscription", "Entertainment"),
        ("Paid electricity bill online", "Bills"),
        ("College tuition fees payment", "Education"),
        ("Ordered pizza and coffee on Zomato", "Food"),
        ("Bought sneakers and backpack from mall", "Shopping"),
        ("Dental checkup and pharmacy tablets", "Others"),
    ]

    for desc, expected in samples:
        res = predictor.predict(desc)
        assert res["predicted_category"] == expected, f"{desc} -> {res}"
        assert 0.0 < res["confidence"] <= 1.0
        assert abs(sum(res["probabilities"].values()) - 1.0) < 0.02


def test_predictor_handles_invalid_empty_unknown_and_missing_model(tmp_path, ensured_model):
    predictor = ExpenseCategoryPredictor(ensured_model)

    for bad_input in ("", "   ", None, 12345, "!!!???"):
        with pytest.raises(ValueError):
            predictor.predict(bad_input)

    # Unknown description still yields a valid category and bounded confidence
    unknown_res = predictor.predict("xyzqwerty unknown misc item 9988")
    assert unknown_res["predicted_category"] in unknown_res["probabilities"]
    assert 0.0 < unknown_res["confidence"] <= 1.0

    # Missing model file raises clear error
    missing_predictor = ExpenseCategoryPredictor(tmp_path / "does_not_exist.joblib")
    with pytest.raises(ModelNotTrainedError):
        missing_predictor.predict("Bought coffee")


def test_predict_category_api_auth_validation_and_unavailable(tmp_path, ensured_model):
    app = make_ml_test_app(tmp_path / "data", model_path=ensured_model)
    client = app.test_client()

    # Auth required
    unauth = client.post("/api/ai/predict-category", json={"description": "Dmart"})
    assert unauth.status_code == 401

    reg = client.post(
        "/api/auth/register",
        json={"fullName": "ML Tester", "email": "ml@example.com", "password": "password123"},
    )
    token = reg.get_json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Empty description rejected cleanly
    bad = client.post("/api/ai/predict-category", headers=headers, json={"description": "  "})
    assert bad.status_code == 400

    # Valid prediction
    ok = client.post(
        "/api/ai/predict-category",
        headers=headers,
        json={"description": "Bought groceries from Dmart"},
    )
    assert ok.status_code == 200
    body = ok.get_json()
    assert body["success"] is True
    assert body["predicted_category"] == "Groceries"
    assert 0.0 < body["confidence"] <= 1.0

    # Missing model returns 503 without exposing filesystem paths
    app_missing = make_ml_test_app(
        tmp_path / "data2", model_path=tmp_path / "missing.joblib"
    )
    client_missing = app_missing.test_client()
    reg2 = client_missing.post(
        "/api/auth/register",
        json={"fullName": "ML Tester", "email": "ml2@example.com", "password": "password123"},
    )
    tok2 = reg2.get_json()["token"]
    unavail = client_missing.post(
        "/api/ai/predict-category",
        headers={"Authorization": f"Bearer {tok2}"},
        json={"description": "Uber ride"},
    )
    assert unavail.status_code == 503
    assert "missing.joblib" not in unavail.get_json()["error"]


def test_feedback_capture_and_offline_retraining(tmp_path, ensured_model):
    feedback_csv = tmp_path / "user_feedback.csv"
    app = make_ml_test_app(
        tmp_path / "data", model_path=ensured_model, feedback_path=feedback_csv
    )
    client = app.test_client()

    reg = client.post(
        "/api/auth/register",
        json={"fullName": "Feedback User", "email": "fb@example.com", "password": "password123"},
    )
    headers = {"Authorization": f"Bearer {reg.get_json()['token']}"}

    # 1. User overrides AI prediction -> stored with was_corrected=true
    r1 = client.post(
        "/api/expenses",
        headers=headers,
        json={
            "amount": 350,
            "description": "Quarterly cloud backup storage plan",
            "category": "Bills",
            "predicted_category": "Shopping",
            "expense_date": "2026-11-28",
        },
    )
    assert r1.status_code == 201

    # Duplicate feedback should not create duplicate CSV rows
    assert record_user_feedback(
        "Quarterly cloud backup storage plan",
        "Bills",
        predicted_category="Shopping",
        feedback_path=feedback_csv,
    ) is False

    # 2. Omitting category uses ML model cleanly and does NOT write unconfirmed label to feedback CSV
    r2 = client.post(
        "/api/expenses",
        headers=headers,
        json={
            "amount": 199,
            "description": "Netflix monthly subscription",
            "expense_date": "2026-11-28",
        },
    )
    assert r2.status_code == 201
    assert r2.get_json()["expense"]["category"] == "Entertainment"
    assert r2.get_json()["expense"]["ai_categorized"] is True

    with feedback_csv.open("r", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    assert len(rows) == 1
    assert rows[0]["category"] == "Bills"
    assert rows[0]["was_corrected"] == "true"

    # 3. Editing ONLY amount (without changing category) must NOT record redundant feedback
    exp_id = r2.get_json()["expense"]["id"]
    upd_amt = client.put(
        f"/api/expenses/{exp_id}",
        headers=headers,
        json={"amount": 249, "category": "Entertainment", "feedback_confirmed": False},
    )
    assert upd_amt.status_code == 200
    with feedback_csv.open("r", encoding="utf-8") as fh:
        assert len(list(csv.DictReader(fh))) == 1

    # 4. Manual correction on PUT records corrected label
    upd = client.put(
        f"/api/expenses/{exp_id}",
        headers=headers,
        json={"category": "Bills"},
    )
    assert upd.status_code == 200

    with feedback_csv.open("r", encoding="utf-8") as fh:
        rows_after = list(csv.DictReader(fh))
    assert len(rows_after) == 2

    # 5. Explicitly confirming an AI-suggested category writes was_corrected=false
    r3 = client.post(
        "/api/expenses",
        headers=headers,
        json={
            "amount": 180,
            "description": "Morning filter coffee and snacks",
            "category": "Food",
            "predicted_category": "Food",
            "feedback_confirmed": True,
            "ai_categorized": True,
            "expense_date": "2026-11-28",
        },
    )
    assert r3.status_code == 201
    with feedback_csv.open("r", encoding="utf-8") as fh:
        rows_confirmed = list(csv.DictReader(fh))
    assert len(rows_confirmed) == 3
    assert rows_confirmed[2]["category"] == "Food"
    assert rows_confirmed[2]["was_corrected"] == "false"

    # 6. Offline retraining merges base dataset + feedback and saves updated model
    retrained_path = tmp_path / "retrained.joblib"
    metrics = retrain_with_feedback(
        dataset_path=DATASET_PATH,
        feedback_path=feedback_csv,
        model_output_path=retrained_path,
        verbose=False,
    )
    assert retrained_path.exists()
    assert metrics["feedback_rows"] == 3
    assert metrics["accuracy"] > 0.8
    reloaded = predict_expense_category("Bought groceries from Dmart", model_path=retrained_path)
    assert reloaded["predicted_category"] == "Groceries"
