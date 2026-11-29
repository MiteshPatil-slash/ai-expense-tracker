from collections import defaultdict
from services.budget_service import get_budget_for_month
from services.expense_service import list_user_expenses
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


def build_insights_payload(user_id: str, month=None, year=None, selected_date=None) -> dict:
    """
    Generate deterministic, rule-based financial insights solely from
    the authenticated user's persisted expenses and budgets.
    """
    clean_date = None
    if isinstance(selected_date, str) and selected_date.strip():
        clean_date = validate_expense_date(selected_date)
        sel_year = int(clean_date[0:4])
        sel_month = int(clean_date[5:7])
    else:
        sel_month, sel_year = parse_month_year(month, year, default_today=True)

    prev_month, prev_year = _prev_month(sel_month, sel_year)

    all_expenses = list_user_expenses(user_id)
    this_expenses = [
        e
        for e in all_expenses
        if (
            e.get("expense_date", "") == clean_date
            if clean_date
            else _extract_year_month(e.get("expense_date", "")) == (sel_year, sel_month)
        )
    ]
    prev_expenses = [
        e
        for e in all_expenses
        if _extract_year_month(e.get("expense_date", "")) == (prev_year, prev_month)
    ]

    budget_record = get_budget_for_month(user_id, sel_month, sel_year)
    monthly_budget = float(budget_record["amount"]) if budget_record else 0.0
    has_budget = budget_record is not None

    this_total = round(sum(float(e.get("amount", 0)) for e in this_expenses), 2)
    prev_total = round(sum(float(e.get("amount", 0)) for e in prev_expenses), 2)

    this_cats = defaultdict(float)
    for e in this_expenses:
        this_cats[e.get("category", "Others")] += float(e.get("amount", 0))

    prev_cats = defaultdict(float)
    for e in prev_expenses:
        prev_cats[e.get("category", "Others")] += float(e.get("amount", 0))

    if not this_expenses and not has_budget:
        return {
            "month": sel_month,
            "year": sel_year,
            "has_data": False,
            "cards": None,
            "items": [],
            "notifications": [],
        }

    items = []
    notifications = []

    # 1. Summary insight
    if this_expenses:
        top_cat, top_amt = max(this_cats.items(), key=lambda x: x[1])
        top_pct = round((top_amt / this_total) * 100, 1) if this_total > 0 else 0.0
        if has_budget and monthly_budget > 0:
            used_pct = round((this_total / monthly_budget) * 100, 1)
            summary_text = (
                f"You spent ₹{this_total:,.0f} across {len(this_expenses)} expense(s) "
                f"({used_pct}% of your ₹{monthly_budget:,.0f} budget). "
                f"{top_cat} leads at {top_pct}%."
            )
        else:
            summary_text = (
                f"You spent ₹{this_total:,.0f} across {len(this_expenses)} expense(s) this month. "
                f"{top_cat} accounts for {top_pct}% (₹{top_amt:,.0f}) of total spending."
            )
        items.append(
            {
                "id": "monthly-summary",
                "type": "summary",
                "tone": "lavender",
                "title": "Monthly Summary",
                "message": summary_text,
            }
        )
    else:
        summary_text = (
            f"Monthly budget is set to ₹{monthly_budget:,.0f} with ₹0 spent so far. "
            "Add your first expense to start tracking patterns."
        )
        items.append(
            {
                "id": "monthly-summary",
                "type": "summary",
                "tone": "lavender",
                "title": "Budget Ready",
                "message": summary_text,
            }
        )

    # 2. Saving / Comparison insight
    saving_text = None
    if prev_total > 0 and this_total > 0:
        diff_pct = round(((this_total - prev_total) / prev_total) * 100, 1)
        if diff_pct <= -5:
            saving_text = (
                f"Great progress: total spending dropped by {abs(diff_pct)}% "
                f"(₹{prev_total - this_total:,.0f} less than last month)."
            )
            items.append(
                {
                    "id": "month-drop",
                    "type": "positive",
                    "tone": "mint",
                    "title": "Spending Reduction",
                    "message": saving_text,
                }
            )

    if not saving_text and this_expenses:
        top_cat, top_amt = max(this_cats.items(), key=lambda x: x[1])
        top_pct = round((top_amt / this_total) * 100, 1) if this_total > 0 else 0.0
        discretionary = [
            (c, this_cats[c])
            for c in ("Food", "Shopping", "Entertainment", "Others")
            if this_cats.get(c, 0) > 0
        ]
        if discretionary:
            target_cat, target_amt = max(discretionary, key=lambda x: x[1])
            cut_amount = round(target_amt * 0.1, 0)
            saving_text = (
                f"Trimming {target_cat} (₹{target_amt:,.0f}) by 10% could save roughly "
                f"₹{cut_amount:,.0f} this month."
            )
        elif top_pct >= 40:
            saving_text = (
                f"{top_cat} represents {top_pct}% of your spending; setting a sub-limit "
                f"for {top_cat} can help balance monthly cash flow."
            )
        else:
            saving_text = (
                f"Your spending is well distributed, with {top_cat} as your top category "
                f"at ₹{top_amt:,.0f}."
            )
        items.append(
            {
                "id": "saving-opportunity",
                "type": "saving",
                "tone": "mint",
                "title": "Saving Opportunity",
                "message": saving_text,
            }
        )
    elif not saving_text:
        saving_text = "Log expenses across categories to uncover tailored saving opportunities."

    # 3. Budget / Category spike alert
    alert_text = None
    if has_budget and monthly_budget > 0 and this_total > monthly_budget:
        over_amt = round(this_total - monthly_budget, 2)
        alert_text = (
            f"Budget exceeded by ₹{over_amt:,.0f}. Total spending is "
            f"₹{this_total:,.0f} against your ₹{monthly_budget:,.0f} budget."
        )
        notifications.append(alert_text)
        items.append(
            {
                "id": "budget-exceeded",
                "type": "warning",
                "tone": "peach",
                "title": "Overspending Alert",
                "message": alert_text,
            }
        )
    elif has_budget and monthly_budget > 0 and (this_total / monthly_budget) >= 0.8:
        used_pct = round((this_total / monthly_budget) * 100, 1)
        remaining = round(monthly_budget - this_total, 2)
        alert_text = (
            f"Approaching budget limit: {used_pct}% used with ₹{remaining:,.0f} remaining."
        )
        notifications.append(alert_text)
        items.append(
            {
                "id": "budget-warning",
                "type": "warning",
                "tone": "peach",
                "title": "Budget Warning",
                "message": alert_text,
            }
        )

    # Check significant category spikes compared to previous month
    biggest_spike = None
    for cat in ALLOWED_CATEGORIES:
        cur_val = this_cats.get(cat, 0.0)
        prev_val = prev_cats.get(cat, 0.0)
        if prev_val > 0 and cur_val > prev_val:
            pct_up = round(((cur_val - prev_val) / prev_val) * 100, 1)
            if pct_up >= 20 and (biggest_spike is None or pct_up > biggest_spike[2]):
                biggest_spike = (cat, cur_val - prev_val, pct_up)

    if biggest_spike:
        cat_name, delta_amt, pct_up = biggest_spike
        spike_msg = (
            f"{cat_name} spending increased by {pct_up}% (+₹{delta_amt:,.0f}) "
            "compared to last month."
        )
        notifications.append(spike_msg)
        items.append(
            {
                "id": f"spike-{cat_name.lower()}",
                "type": "spike",
                "tone": "peach",
                "title": f"{cat_name} Spending Increase",
                "message": spike_msg,
            }
        )
        if not alert_text:
            alert_text = spike_msg

    if not alert_text:
        if not has_budget:
            alert_text = "No monthly budget configured yet. Set a budget in Settings to track limits."
            items.append(
                {
                    "id": "no-budget-tip",
                    "type": "tip",
                    "tone": "peach",
                    "title": "Set a Monthly Budget",
                    "message": alert_text,
                }
            )
        else:
            remaining = round(monthly_budget - this_total, 2)
            alert_text = f"On track: ₹{remaining:,.0f} remaining in your monthly budget."
            items.append(
                {
                    "id": "budget-on-track",
                    "type": "positive",
                    "tone": "mint",
                    "title": "Budget Status",
                    "message": alert_text,
                }
            )

    return {
        "month": sel_month,
        "year": sel_year,
        "has_data": True,
        "cards": {
            "summary": summary_text,
            "saving": saving_text,
            "alert": alert_text,
        },
        "items": items,
        "notifications": notifications,
    }
