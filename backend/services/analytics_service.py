from collections import defaultdict
from datetime import date
from services.budget_service import get_budget_for_month
from services.expense_service import list_user_expenses
from services.insight_service import build_insights_payload
from utils.validators import ALLOWED_CATEGORIES, parse_month_year, validate_expense_date


def _extract_year_month(date_str: str):
    if not isinstance(date_str, str) or len(date_str) < 7:
        return None, None
    try:
        return int(date_str[0:4]), int(date_str[5:7])
    except ValueError:
        return None, None


def _prev_month(month: int, year: int):
    if month == 1:
        return 12, year - 1
    return month - 1, year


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


def get_analytics_data(user_id: str, month=None, year=None, selected_date=None) -> dict:
    clean_date = None
    if isinstance(selected_date, str) and selected_date.strip():
        clean_date = validate_expense_date(selected_date)
        sel_year = int(clean_date[0:4])
        sel_month = int(clean_date[5:7])
    else:
        sel_month, sel_year = parse_month_year(month, year, default_today=True)

    prev_month, prev_year = _prev_month(sel_month, sel_year)
    all_expenses = list_user_expenses(user_id)

    this_month_expenses = [
        e
        for e in all_expenses
        if (
            e.get("expense_date", "") == clean_date
            if clean_date
            else _extract_year_month(e.get("expense_date", "")) == (sel_year, sel_month)
        )
    ]
    prev_month_expenses = [
        e
        for e in all_expenses
        if _extract_year_month(e.get("expense_date", "")) == (prev_year, prev_month)
    ]

    total_spending = round(sum(float(e.get("amount", 0)) for e in this_month_expenses), 2)
    prev_total_spending = round(sum(float(e.get("amount", 0)) for e in prev_month_expenses), 2)

    budget_record = get_budget_for_month(user_id, sel_month, sel_year)
    monthly_budget = float(budget_record["amount"]) if budget_record else 0.0
    has_budget = budget_record is not None
    budget_used_percent = (
        round((total_spending / monthly_budget) * 100, 1)
        if has_budget and monthly_budget > 0
        else 0.0
    )

    # Active months across user history for true average monthly spending
    month_totals = defaultdict(float)
    for e in all_expenses:
        ey, em = _extract_year_month(e.get("expense_date", ""))
        if ey and em:
            month_totals[(ey, em)] += float(e.get("amount", 0))

    average_monthly = (
        round(sum(month_totals.values()) / len(month_totals), 2)
        if month_totals
        else 0.0
    )

    if prev_total_spending > 0:
        month_change_pct = round(
            ((total_spending - prev_total_spending) / prev_total_spending) * 100, 1
        )
    else:
        month_change_pct = None

    this_cat_totals = defaultdict(float)
    this_cat_counts = defaultdict(int)
    for e in this_month_expenses:
        cat = e.get("category", "Others")
        this_cat_totals[cat] += float(e.get("amount", 0))
        this_cat_counts[cat] += 1

    prev_cat_totals = defaultdict(float)
    for e in prev_month_expenses:
        cat = e.get("category", "Others")
        prev_cat_totals[cat] += float(e.get("amount", 0))

    category_breakdown = []
    for cat in ALLOWED_CATEGORIES:
        amt = round(this_cat_totals.get(cat, 0.0), 2)
        pct = round((amt / total_spending) * 100, 1) if total_spending > 0 else 0.0
        category_breakdown.append(
            {
                "name": cat,
                "amount": amt,
                "percent": pct,
                "count": this_cat_counts.get(cat, 0),
            }
        )

    non_zero_cats = [c for c in category_breakdown if c["amount"] > 0]
    highest_cat = (
        max(non_zero_cats, key=lambda c: c["amount"]) if non_zero_cats else None
    )
    lowest_cat = (
        min(non_zero_cats, key=lambda c: c["amount"]) if non_zero_cats else None
    )

    # Category Insights
    increased_cat = None
    max_delta = 0.0
    for cat in ALLOWED_CATEGORIES:
        delta = this_cat_totals.get(cat, 0.0) - prev_cat_totals.get(cat, 0.0)
        if delta > max_delta:
            max_delta = delta
            prev_amt = prev_cat_totals.get(cat, 0.0)
            pct_inc = round((delta / prev_amt) * 100, 1) if prev_amt > 0 else None
            increased_cat = {
                "name": cat,
                "delta": round(delta, 2),
                "percent_increase": pct_inc,
            }

    potential_saving = None
    if highest_cat:
        # Suggest trimming top discretionary or highest category by 10%
        target = next(
            (
                c
                for c in sorted(non_zero_cats, key=lambda x: x["amount"], reverse=True)
                if c["name"] in {"Food", "Shopping", "Entertainment", "Others"}
            ),
            highest_cat,
        )
        suggested_save = round(target["amount"] * 0.1, 2)
        if suggested_save > 0:
            potential_saving = f"{target['name']} (~₹{suggested_save:,.0f}/mo)"

    trend_slots = _last_six_months(sel_month, sel_year)
    trend_labels = [label for _, _, label in trend_slots]
    trend_values = [round(month_totals.get((y, m), 0.0), 2) for y, m, _ in trend_slots]

    amounts = [float(e.get("amount", 0)) for e in this_month_expenses]
    daily_totals = defaultdict(float)
    for e in this_month_expenses:
        daily_totals[e.get("expense_date", "")] += float(e.get("amount", 0))

    insights_payload = build_insights_payload(user_id, sel_month, sel_year)

    return {
        "month": sel_month,
        "year": sel_year,
        "has_data": len(all_expenses) > 0,
        "summary": {
            "total_spending": total_spending,
            "previous_month_spending": prev_total_spending,
            "month_change_percent": month_change_pct,
            "average_monthly": average_monthly,
            "highest_category": highest_cat["name"] if highest_cat else None,
            "lowest_category": lowest_cat["name"] if lowest_cat else None,
            "monthly_budget": monthly_budget if has_budget else None,
            "budget_used_percent": budget_used_percent,
        },
        "category_breakdown": category_breakdown,
        "monthly_trends": {
            "labels": trend_labels,
            "values": trend_values,
        },
        "month_comparison": {
            "labels": ALLOWED_CATEGORIES,
            "last_month": [round(prev_cat_totals.get(c, 0.0), 2) for c in ALLOWED_CATEGORIES],
            "this_month": [round(this_cat_totals.get(c, 0.0), 2) for c in ALLOWED_CATEGORIES],
        },
        "category_insights": {
            "highest": (
                f"{highest_cat['name']} (₹{highest_cat['amount']:,.0f})"
                if highest_cat
                else None
            ),
            "increased": (
                f"{increased_cat['name']} (+₹{increased_cat['delta']:,.0f})"
                if increased_cat
                else None
            ),
            "saving": potential_saving,
        },
        "key_insights": insights_payload.get("cards"),
        "expense_statistics": {
            "count": len(this_month_expenses),
            "average_expense": round(total_spending / len(amounts), 2) if amounts else 0.0,
            "max_expense": round(max(amounts), 2) if amounts else 0.0,
            "min_expense": round(min(amounts), 2) if amounts else 0.0,
            "active_days": len(daily_totals),
        },
    }
