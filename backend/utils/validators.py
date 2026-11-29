import re
from datetime import date, datetime
from utils.errors import ApiError

# Single source of truth matching frontend src/constants/categories.js
ALLOWED_CATEGORIES = [
    "Food",
    "Transport",
    "Shopping",
    "Education",
    "Bills",
    "Entertainment",
    "Groceries",
    "Others",
]

ALLOWED_PAYMENT_METHODS = [
    "UPI",
    "Cash",
    "Card",
    "Bank Transfer",
]

ALLOWED_OCCUPATIONS = [
    "Student",
    "Employed / Salaried",
    "Self-Employed / Freelancer",
    "Business Owner",
    "Homemaker",
    "Other",
]

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_REGEX = re.compile(r"^[+\d][\d\s()-]{6,20}$")


def require_json_body(request):
    """Safely parse a JSON request body or raise a 400 ApiError."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("Request body must be a valid JSON object.", 400)
    return data


def validate_email(email: str) -> str:
    if not isinstance(email, str) or not email.strip():
        raise ApiError("Email address is required.", 400)
    cleaned = email.strip().lower()
    if len(cleaned) > 254 or not EMAIL_REGEX.match(cleaned):
        raise ApiError("Please provide a valid email address.", 400)
    return cleaned


def validate_password(password: str, field_name: str = "Password") -> str:
    if not isinstance(password, str) or not password:
        raise ApiError(f"{field_name} is required.", 400)
    if len(password) < 6:
        raise ApiError(f"{field_name} must be at least 6 characters long.", 400)
    if len(password) > 128:
        raise ApiError(f"{field_name} must not exceed 128 characters.", 400)
    return password


def validate_name(name: str, field_name: str = "Name") -> str:
    if not isinstance(name, str) or not name.strip():
        raise ApiError(f"{field_name} is required.", 400)
    cleaned = name.strip()
    if len(cleaned) < 2 or len(cleaned) > 100:
        raise ApiError(f"{field_name} must be between 2 and 100 characters.", 400)
    return cleaned


def validate_optional_phone(phone) -> str:
    if phone is None:
        return ""
    if not isinstance(phone, str):
        raise ApiError("Phone number must be a text string.", 400)
    cleaned = phone.strip()
    if not cleaned:
        return ""
    if not PHONE_REGEX.match(cleaned):
        raise ApiError("Please enter a valid phone number.", 400)
    return cleaned


def validate_amount(value, allow_zero: bool = False, field_name: str = "Amount") -> float:
    if value is None or value == "":
        raise ApiError(f"{field_name} is required.", 400)
    try:
        num = float(value)
    except (TypeError, ValueError):
        raise ApiError(f"{field_name} must be a valid number.", 400)

    if num != num or num in (float("inf"), float("-inf")):
        raise ApiError(f"{field_name} must be a finite number.", 400)
    if allow_zero:
        if num < 0:
            raise ApiError(f"{field_name} cannot be negative.", 400)
    else:
        if num <= 0:
            raise ApiError(f"{field_name} must be greater than 0.", 400)
    return round(num, 2)


def validate_category(category: str) -> str:
    if not isinstance(category, str) or not category.strip():
        raise ApiError("Category is required.", 400)
    cleaned = category.strip()
    if cleaned not in ALLOWED_CATEGORIES:
        raise ApiError(
            f"Invalid category '{cleaned}'. Allowed categories: {', '.join(ALLOWED_CATEGORIES)}.",
            400,
        )
    return cleaned


def validate_payment_method(method) -> str:
    if method is None or method == "":
        return "UPI"
    if not isinstance(method, str):
        raise ApiError("Payment method must be a string.", 400)
    cleaned = method.strip()
    if cleaned not in ALLOWED_PAYMENT_METHODS:
        raise ApiError(
            f"Invalid payment method '{cleaned}'. Allowed: {', '.join(ALLOWED_PAYMENT_METHODS)}.",
            400,
        )
    return cleaned


def validate_expense_date(date_str: str) -> str:
    if not isinstance(date_str, str) or not date_str.strip():
        raise ApiError("Expense date is required.", 400)
    cleaned = date_str.strip()
    try:
        datetime.strptime(cleaned, "%Y-%m-%d")
    except ValueError:
        raise ApiError("Expense date must be formatted as YYYY-MM-DD.", 400)
    return cleaned


def parse_month_year(month_arg=None, year_arg=None, default_today: bool = True):
    """Parse optional month (1-12) and year (2000-2100) query/body values."""
    today = date.today()

    if month_arg is None or month_arg == "":
        month = today.month if default_today else None
    else:
        try:
            month = int(month_arg)
        except (TypeError, ValueError):
            raise ApiError("Month must be an integer between 1 and 12.", 400)
        if month < 1 or month > 12:
            raise ApiError("Month must be between 1 and 12.", 400)

    if year_arg is None or year_arg == "":
        year = today.year if default_today else None
    else:
        try:
            year = int(year_arg)
        except (TypeError, ValueError):
            raise ApiError("Year must be a valid 4-digit year.", 400)
        if year < 2000 or year > 2100:
            raise ApiError("Year must be between 2000 and 2100.", 400)

    return month, year
