from collections import defaultdict
from datetime import date
from services.budget_service import get_budget_for_month
from services.expense_service import list_user_expenses
from services.insight_service import build_insights_payload
from utils.validators import ALLOWED_CATEGORIES, parse_month_year, validate_expense_date

DASHBOARD_COMPACT_CATEGORIES = ["Food", "Transport", "Shopping", "Education", "Others"]


def _extract_year_month(date_str: str):
    if not isinstance(date_str, str) or len(date_str) < 7:
        return None, None
    try:
        return int(date_str[0:4]), int(date_str[5:7])
    except ValueError:
        return None, None


def _last_six_months(anchor_month: int, anchor_year: int):
    months = []
    for offset in range(5, -1, -1):
        m = anchor_month - offset
        y = anchor_year
        while m <= 0:
            m += 12
            y -= 1
        d = date(y, m, 1)
        months.append((y, m, d.strftime("%b")))
    return months


def get_dashboard_data(user_id: str, month=None, year=None, selected_date=None) -> dict:
    clean_date = None
    if isinstance(selected_date, str) and selected_date.strip():
        clean_date = validate_expense_date(selected_date)
        sel_year = int(clean_date[0:4])
        sel_month = int(clean_date[5:7])
    else:
        sel_month, sel_year = parse_month_year(month, year, default_today=True)

    all_expenses = list_user_expenses(user_id)

    month_expenses = [
        e
        for e in all_expenses
        if (
            e.get("expense_date", "") == clean_date
            if clean_date
            else _extract_year_month(e.get("expense_date", "")) == (sel_year, sel_month)
        )
    ]
    month_expenses.sort(
        key=lambda e: (e.get("expense_date", ""), e.get("created_at", "")),
        reverse=True,
    )

    total_spending = round(sum(float(e.get("amount", 0)) for e in month_expenses), 2)
    budget_record = get_budget_for_month(user_id, sel_month, sel_year)
    monthly_budget = float(budget_record["amount"]) if budget_record else 0.0
    has_budget = budget_record is not None

    remaining_budget = round(monthly_budget - total_spending, 2) if has_budget else 0.0
    if has_budget and monthly_budget > 0:
        budget_used_percent = round((total_spending / monthly_budget) * 100, 1)
    else:
        budget_used_percent = 0.0

    if not has_budget:
        budget_status = "no_budget"
    elif monthly_budget > 0 and total_spending > monthly_budget:
        budget_status = "exceeded"
    elif monthly_budget > 0 and (total_spending / monthly_budget) >= 0.8:
        budget_status = "warning"
    else:
        budget_status = "on_track"

    cat_totals = defaultdict(float)
    for e in month_expenses:
        cat_totals[e.get("category", "Others")] += float(e.get("amount", 0))

    full_category_values = [round(cat_totals.get(cat, 0.0), 2) for cat in ALLOWED_CATEGORIES]

    # Compact 5-category totals (rolls extra categories into Others if compact mode used)
    compact_totals = {c: round(cat_totals.get(c, 0.0), 2) for c in DASHBOARD_COMPACT_CATEGORIES}
    for cat in ALLOWED_CATEGORIES:
        if cat not in compact_totals:
            compact_totals["Others"] = round(compact_totals["Others"] + cat_totals.get(cat, 0.0), 2)
    compact_values = [compact_totals[c] for c in DASHBOARD_COMPACT_CATEGORIES]

    month_totals_map = defaultdict(float)
    for e in all_expenses:
        ey, em = _extract_year_month(e.get("expense_date", ""))
        if ey and em:
            month_totals_map[(ey, em)] += float(e.get("amount", 0))

    trend_slots = _last_six_months(sel_month, sel_year)
    trend_labels = [label for _, _, label in trend_slots]
    trend_values = [round(month_totals_map.get((y, m), 0.0), 2) for y, m, _ in trend_slots]

    insights_payload = build_insights_payload(user_id, sel_month, sel_year)

    return {
        "month": sel_month,
        "year": sel_year,
        "has_budget": has_budget,
        "summary": {
            "total_spending": total_spending,
            "monthly_budget": monthly_budget if has_budget else None,
            "remaining_budget": remaining_budget if has_budget else None,
            "budget_used_percent": budget_used_percent,
            "expense_count": len(month_expenses),
            "budget_status": budget_status,
        },
        "recent_expenses": month_expenses[:5],
        "category_spending": {
            "labels": ALLOWED_CATEGORIES,
            "values": full_category_values,
            "compact_labels": DASHBOARD_COMPACT_CATEGORIES,
            "compact_values": compact_values,
        },
        "monthly_trends": {
            "labels": trend_labels,
            "values": trend_values,
        },
        "insights": insights_payload.get("cards"),
        "notifications": insights_payload.get("notifications", []),
    }
