import uuid
from datetime import datetime, timezone
from werkzeug.security import check_password_hash, generate_password_hash
from flask_jwt_extended import create_access_token
from services.json_storage import get_storage
from utils.errors import ApiError
from utils.validators import (
    ALLOWED_OCCUPATIONS,
    validate_email,
    validate_name,
    validate_optional_phone,
    validate_password,
)

USERS_FILE = "users.json"


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def sanitize_user(user: dict) -> dict:
    """Return user data without ever exposing password_hash."""
    if not user:
        return None
    return {
        "id": user.get("id"),
        "fullName": user.get("fullName", ""),
        "email": user.get("email", ""),
        "phone": user.get("phone", ""),
        "occupation": user.get("occupation", ""),
        "institution": user.get("institution", ""),
        "avatarUrl": user.get("avatarUrl", ""),
        "created_at": user.get("created_at"),
        "updated_at": user.get("updated_at"),
    }


def get_user_by_id(user_id: str):
    storage = get_storage()
    return storage.find_by_id(USERS_FILE, user_id)


def get_sanitized_user_by_id(user_id: str):
    user = get_user_by_id(user_id)
    if not user:
        raise ApiError("User not found.", 404)
    return sanitize_user(user)


def register_user(full_name: str, email: str, password: str) -> dict:
    clean_name = validate_name(full_name, "Full Name")
    clean_email = validate_email(email)
    clean_password = validate_password(password, "Password")

    storage = get_storage()
    existing = storage.find_one(
        USERS_FILE, lambda u: u.get("email", "").lower() == clean_email
    )
    if existing:
        raise ApiError("An account with this email already exists.", 409)

    now = _utc_now_iso()
    user_record = {
        "id": str(uuid.uuid4()),
        "fullName": clean_name,
        "email": clean_email,
        "password_hash": generate_password_hash(clean_password),
        "phone": "",
        "occupation": "",
        "institution": "",
        "avatarUrl": "",
        "created_at": now,
        "updated_at": now,
    }
    storage.insert_record(USERS_FILE, user_record)

    token = create_access_token(identity=user_record["id"])
    return {
        "token": token,
        "user": sanitize_user(user_record),
    }


def login_user(email: str, password: str) -> dict:
    clean_email = validate_email(email)
    if not isinstance(password, str) or not password:
        raise ApiError("Password is required.", 400)

    storage = get_storage()
    user = storage.find_one(
        USERS_FILE, lambda u: u.get("email", "").lower() == clean_email
    )
    if not user or not check_password_hash(user.get("password_hash", ""), password):
        raise ApiError("Invalid email or password.", 401)

    token = create_access_token(identity=user["id"])
    return {
        "token": token,
        "user": sanitize_user(user),
    }


def update_user_profile(user_id: str, payload: dict) -> dict:
    storage = get_storage()
    current = storage.find_by_id(USERS_FILE, user_id)
    if not current:
        raise ApiError("User not found.", 404)

    updates = {}

    if "fullName" in payload or "name" in payload:
        raw_name = payload.get("fullName", payload.get("name"))
        updates["fullName"] = validate_name(raw_name, "Full Name")

    if "email" in payload:
        clean_email = validate_email(payload.get("email"))
        duplicate = storage.find_one(
            USERS_FILE,
            lambda u: u.get("email", "").lower() == clean_email and u.get("id") != user_id,
        )
        if duplicate:
            raise ApiError("Another account is already using this email address.", 409)
        updates["email"] = clean_email

    if "phone" in payload:
        updates["phone"] = validate_optional_phone(payload.get("phone"))

    if "occupation" in payload:
        occ = payload.get("occupation")
        if occ is None:
            occ = ""
        if not isinstance(occ, str):
            raise ApiError("Occupation must be a string.", 400)
        occ_clean = occ.strip()
        if occ_clean and occ_clean not in ALLOWED_OCCUPATIONS:
            raise ApiError(
                f"Invalid occupation. Allowed values: {', '.join(ALLOWED_OCCUPATIONS)}.",
                400,
            )
        updates["occupation"] = occ_clean

    if "institution" in payload:
        inst = payload.get("institution")
        if inst is None:
            inst = ""
        if not isinstance(inst, str):
            raise ApiError("Institution / Company must be a string.", 400)
        inst_clean = inst.strip()
        if len(inst_clean) > 120:
            raise ApiError("Institution / Company cannot exceed 120 characters.", 400)
        updates["institution"] = inst_clean

    if "avatarUrl" in payload:
        avatar = payload.get("avatarUrl")
        if avatar is None:
            avatar = ""
        if not isinstance(avatar, str):
            raise ApiError("Avatar URL must be a string.", 400)
        if len(avatar) > 2_000_000:
            raise ApiError("Avatar image payload is too large (max ~1.5 MB).", 400)
        updates["avatarUrl"] = avatar

    updates["updated_at"] = _utc_now_iso()

    def _apply(record):
        record.update(updates)
        return record

    updated = storage.update_record(USERS_FILE, user_id, _apply)
    return sanitize_user(updated)


def reset_user_financial_data(user_id: str) -> dict:
    """Remove all expenses and budgets owned by the authenticated user."""
    storage = get_storage()
    expenses = storage.read_all("expenses.json")
    budgets = storage.read_all("budgets.json")

    remaining_expenses = [e for e in expenses if e.get("user_id") != user_id]
    remaining_budgets = [b for b in budgets if b.get("user_id") != user_id]

    deleted_expenses = len(expenses) - len(remaining_expenses)
    deleted_budgets = len(budgets) - len(remaining_budgets)

    storage.write_all("expenses.json", remaining_expenses)
    storage.write_all("budgets.json", remaining_budgets)

    return {
        "reset": True,
        "deleted_expenses": deleted_expenses,
        "deleted_budgets": deleted_budgets,
    }
