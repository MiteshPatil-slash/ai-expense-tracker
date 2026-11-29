import uuid
from datetime import datetime, timezone
from services.json_storage import get_storage
from utils.errors import ApiError
from utils.validators import parse_month_year, validate_amount

BUDGETS_FILE = "budgets.json"


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_budget_for_month(user_id: str, month: int, year: int):
    storage = get_storage()
    return storage.find_one(
        BUDGETS_FILE,
        lambda b: (
            b.get("user_id") == user_id
            and int(b.get("month", 0)) == int(month)
            and int(b.get("year", 0)) == int(year)
        ),
    )


def get_budgets_overview(user_id: str, month=None, year=None) -> dict:
    parsed_month, parsed_year = parse_month_year(month, year, default_today=True)
    storage = get_storage()
    user_budgets = storage.filter_records(
        BUDGETS_FILE, lambda b: b.get("user_id") == user_id
    )
    user_budgets.sort(
        key=lambda b: (int(b.get("year", 0)), int(b.get("month", 0))),
        reverse=True,
    )
    current = next(
        (
            b
            for b in user_budgets
            if int(b.get("month", 0)) == parsed_month
            and int(b.get("year", 0)) == parsed_year
        ),
        None,
    )
    return {
        "month": parsed_month,
        "year": parsed_year,
        "budget": current,
        "history": user_budgets,
    }


def create_budget(user_id: str, payload: dict) -> dict:
    raw_amount = payload.get("amount", payload.get("totalBudget"))
    amount = validate_amount(raw_amount, allow_zero=True, field_name="Budget amount")
    month, year = parse_month_year(
        payload.get("month"), payload.get("year"), default_today=True
    )

    existing = get_budget_for_month(user_id, month, year)
    if existing:
        raise ApiError(
            f"Budget for {month:02d}/{year} already exists. Use PUT /api/budgets to update it.",
            409,
        )

    now = _utc_now_iso()
    record = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "amount": amount,
        "month": month,
        "year": year,
        "created_at": now,
        "updated_at": now,
    }
    return get_storage().insert_record(BUDGETS_FILE, record)


def upsert_budget(user_id: str, payload: dict) -> dict:
    raw_amount = payload.get("amount", payload.get("totalBudget"))
    amount = validate_amount(raw_amount, allow_zero=True, field_name="Budget amount")
    month, year = parse_month_year(
        payload.get("month"), payload.get("year"), default_today=True
    )

    storage = get_storage()
    existing = get_budget_for_month(user_id, month, year)
    now = _utc_now_iso()

    if existing:
        def _apply(record):
            record["amount"] = amount
            record["updated_at"] = now
            return record

        return storage.update_record(BUDGETS_FILE, existing["id"], _apply)

    record = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "amount": amount,
        "month": month,
        "year": year,
        "created_at": now,
        "updated_at": now,
    }
    return storage.insert_record(BUDGETS_FILE, record)
