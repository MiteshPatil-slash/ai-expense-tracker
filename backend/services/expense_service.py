import math
import uuid
from collections import Counter
from datetime import date, datetime, timezone
from flask import current_app
from ml.feedback import record_user_feedback
from ml.predictor import ModelNotTrainedError, get_predictor, predict_expense_category
from services.json_storage import get_storage
from utils.errors import ApiError
from utils.validators import (
    ALLOWED_CATEGORIES,
    validate_amount,
    validate_category,
    validate_expense_date,
    validate_payment_method,
)

EXPENSES_FILE = "expenses.json"


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _predict_with_ml(description: str) -> str:
    """Use the trained Scikit-learn ML pipeline when category is omitted."""
    custom_model = current_app.config.get("ML_MODEL_PATH")
    try:
        if custom_model is not None:
            result = predict_expense_category(description, model_path=custom_model)
        else:
            result = get_predictor().predict(description)
        return result["predicted_category"]
    except (ModelNotTrainedError, ValueError):
        return "Others"


def _capture_feedback_if_enabled(
    description: str,
    confirmed_category: str,
    predicted_category: str | None = None,
):
    if current_app.config.get("DISABLE_FEEDBACK_CAPTURE"):
        return
    try:
        feedback_path = current_app.config.get("ML_FEEDBACK_PATH")
        if feedback_path is not None:
            record_user_feedback(
                description,
                confirmed_category,
                predicted_category=predicted_category,
                feedback_path=feedback_path,
            )
        else:
            record_user_feedback(
                description,
                confirmed_category,
                predicted_category=predicted_category,
            )
    except Exception:
        # Never let offline feedback logging block expense CRUD operations
        return


def _validate_description(description: str) -> str:
    if not isinstance(description, str) or not description.strip():
        raise ApiError("Expense description is required.", 400)
    cleaned = description.strip()
    if len(cleaned) > 200:
        raise ApiError("Expense description cannot exceed 200 characters.", 400)
    return cleaned


def list_user_expenses(user_id: str) -> list:
    return get_storage().filter_records(
        EXPENSES_FILE, lambda e: e.get("user_id") == user_id
    )


def create_expense(user_id: str, payload: dict) -> dict:
    amount = validate_amount(payload.get("amount"), allow_zero=False, field_name="Amount")
    raw_desc = payload.get("description", payload.get("title"))
    description = _validate_description(raw_desc)

    raw_cat = payload.get("category")
    predicted_cat = payload.get("predicted_category")
    feedback_confirmed = bool(payload.get("feedback_confirmed", bool(raw_cat)))
    ai_categorized = False
    if not raw_cat:
        category = _predict_with_ml(description)
        ai_categorized = True
    else:
        category = validate_category(raw_cat)
        ai_categorized = bool(payload.get("ai_categorized", False))
        # Record only confirmed/corrected categories as feedback (never unconfirmed)
        if feedback_confirmed:
            _capture_feedback_if_enabled(
                description,
                category,
                predicted_category=predicted_cat,
            )

    raw_date = payload.get("expense_date", payload.get("date"))
    expense_date = validate_expense_date(raw_date)
    payment_method = validate_payment_method(payload.get("payment_method"))

    now = _utc_now_iso()
    record = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "amount": amount,
        "description": description,
        "category": category,
        "expense_date": expense_date,
        "payment_method": payment_method,
        "ai_categorized": ai_categorized,
        "created_at": now,
        "updated_at": now,
    }
    return get_storage().insert_record(EXPENSES_FILE, record)


def get_expense_by_id(user_id: str, expense_id: str) -> dict:
    record = get_storage().find_by_id(EXPENSES_FILE, expense_id)
    if not record:
        raise ApiError("Expense not found.", 404)
    if record.get("user_id") != user_id:
        raise ApiError("You do not have permission to access this expense.", 403)
    return record


def update_expense(user_id: str, expense_id: str, payload: dict) -> dict:
    existing = get_expense_by_id(user_id, expense_id)
    updates = {}

    if "amount" in payload:
        updates["amount"] = validate_amount(
            payload.get("amount"), allow_zero=False, field_name="Amount"
        )
    if "description" in payload or "title" in payload:
        updates["description"] = _validate_description(
            payload.get("description", payload.get("title"))
        )
    if "category" in payload:
        updates["category"] = validate_category(payload.get("category"))
    if "expense_date" in payload or "date" in payload:
        updates["expense_date"] = validate_expense_date(
            payload.get("expense_date", payload.get("date"))
        )
    if "payment_method" in payload:
        updates["payment_method"] = validate_payment_method(payload.get("payment_method"))
    if "ai_categorized" in payload:
        updates["ai_categorized"] = bool(payload.get("ai_categorized"))

    updates["updated_at"] = _utc_now_iso()

    def _apply(record):
        record.update(updates)
        return record

    updated = get_storage().update_record(EXPENSES_FILE, existing["id"], _apply)
    if "category" in updates:
        prev_cat = existing.get("category")
        new_cat = updates["category"]
        category_changed = prev_cat != new_cat
        confirming_ai = bool(
            existing.get("ai_categorized") and payload.get("feedback_confirmed")
        )
        if category_changed or confirming_ai:
            _capture_feedback_if_enabled(
                updated["description"],
                new_cat,
                predicted_category=prev_cat,
            )
    return updated


def delete_expense(user_id: str, expense_id: str) -> dict:
    existing = get_expense_by_id(user_id, expense_id)
    deleted = get_storage().delete_record(EXPENSES_FILE, existing["id"])
    if not deleted:
        raise ApiError("Expense not found.", 404)
    return {"deleted": True, "id": expense_id}


def query_expenses(user_id: str, params: dict) -> dict:
    """Filter, search, sort, summarize, and paginate user expenses."""
    all_user_expenses = list_user_expenses(user_id)
    today = date.today()

    quick_counts = {
        "all": len(all_user_expenses),
        "month": sum(
            1
            for e in all_user_expenses
            if _matches_month_year(e.get("expense_date", ""), today.month, today.year)
        ),
        "highest": len(all_user_expenses),
        "ai": sum(1 for e in all_user_expenses if e.get("ai_categorized")),
    }

    filtered = list(all_user_expenses)

    search = (params.get("search") or "").strip().lower()
    if search:
        filtered = [
            e
            for e in filtered
            if search in e.get("description", "").lower()
            or search in e.get("category", "").lower()
            or search in e.get("payment_method", "").lower()
        ]

    category = (params.get("category") or "").strip()
    if category and category.lower() not in {"all", "all categories"}:
        filtered = [e for e in filtered if e.get("category") == category]

    payment_method = (params.get("payment_method") or "").strip()
    if payment_method and payment_method.lower() not in {"all", "all payments"}:
        filtered = [e for e in filtered if e.get("payment_method") == payment_method]

    month_raw = params.get("month")
    year_raw = params.get("year")
    if month_raw not in (None, "") or year_raw not in (None, ""):
        month_val = int(month_raw) if month_raw not in (None, "") else None
        year_val = int(year_raw) if year_raw not in (None, "") else None
        filtered = [
            e
            for e in filtered
            if _matches_month_year(e.get("expense_date", ""), month_val, year_val)
        ]

    start_date = (params.get("start_date") or "").strip()
    end_date = (params.get("end_date") or "").strip()
    if start_date:
        filtered = [e for e in filtered if e.get("expense_date", "") >= start_date]
    if end_date:
        filtered = [e for e in filtered if e.get("expense_date", "") <= end_date]

    min_amount_raw = params.get("min_amount")
    max_amount_raw = params.get("max_amount")
    if min_amount_raw not in (None, ""):
        min_amt = float(min_amount_raw)
        filtered = [e for e in filtered if float(e.get("amount", 0)) >= min_amt]
    if max_amount_raw not in (None, ""):
        max_amt = float(max_amount_raw)
        filtered = [e for e in filtered if float(e.get("amount", 0)) <= max_amt]

    quick_filter = (params.get("quick_filter") or "").strip().lower()
    if quick_filter == "month":
        filtered = [
            e
            for e in filtered
            if _matches_month_year(e.get("expense_date", ""), today.month, today.year)
        ]
    elif quick_filter == "ai":
        filtered = [e for e in filtered if e.get("ai_categorized")]

    sort_by = (params.get("sort_by") or "date").strip().lower()
    sort_order = (params.get("sort_order") or "desc").strip().lower()
    if quick_filter == "highest" and not params.get("sort_by"):
        sort_by = "amount"
        sort_order = "desc"

    reverse = sort_order != "asc"
    if sort_by == "amount":
        filtered.sort(
            key=lambda e: (float(e.get("amount", 0)), e.get("expense_date", ""), e.get("created_at", "")),
            reverse=reverse,
        )
    else:
        filtered.sort(
            key=lambda e: (e.get("expense_date", ""), e.get("created_at", "")),
            reverse=reverse,
        )

    total_count = len(filtered)
    total_spending = round(sum(float(e.get("amount", 0)) for e in filtered), 2)
    average_expense = round(total_spending / total_count, 2) if total_count > 0 else 0.0

    cat_totals = Counter()
    for e in filtered:
        cat_totals[e.get("category", "Others")] += float(e.get("amount", 0))

    top_category = (
        max(cat_totals.items(), key=lambda item: item[1])[0] if cat_totals else None
    )
    category_values = [round(cat_totals.get(cat, 0.0), 2) for cat in ALLOWED_CATEGORIES]

    try:
        page = max(1, int(params.get("page") or 1))
    except (TypeError, ValueError):
        page = 1
    try:
        limit = max(1, min(100, int(params.get("limit") or 10)))
    except (TypeError, ValueError):
        limit = 10

    total_pages = max(1, math.ceil(total_count / limit)) if total_count > 0 else 1
    page = min(page, total_pages)
    start_idx = (page - 1) * limit
    paginated_items = filtered[start_idx : start_idx + limit]

    return {
        "expenses": paginated_items,
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total_count,
            "total_pages": total_pages,
        },
        "summary": {
            "total_transactions": total_count,
            "filtered_spending": total_spending,
            "average_expense": average_expense,
            "top_category": top_category,
        },
        "category_breakdown": {
            "labels": ALLOWED_CATEGORIES,
            "values": category_values,
        },
        "quick_filter_counts": quick_counts,
    }


def _matches_month_year(date_str: str, month, year) -> bool:
    if len(date_str) < 7:
        return False
    try:
        y = int(date_str[0:4])
        m = int(date_str[5:7])
    except ValueError:
        return False
    if year is not None and y != year:
        return False
    if month is not None and m != month:
        return False
    return True
