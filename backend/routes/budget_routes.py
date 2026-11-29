from flask import Blueprint, jsonify, request
from services.budget_service import (
    create_budget,
    get_budgets_overview,
    upsert_budget,
)
from utils.decorators import auth_required
from utils.validators import require_json_body

budget_bp = Blueprint("budgets", __name__, url_prefix="/api/budgets")


@budget_bp.get("")
@auth_required
def get_budgets(user_id):
    month = request.args.get("month")
    year = request.args.get("year")
    overview = get_budgets_overview(user_id, month=month, year=year)
    return jsonify(overview), 200


@budget_bp.post("")
@auth_required
def post_budget(user_id):
    data = require_json_body(request)
    created = create_budget(user_id, data)
    return jsonify({"budget": created}), 201


@budget_bp.put("")
@auth_required
def put_budget(user_id):
    data = require_json_body(request)
    updated = upsert_budget(user_id, data)
    return jsonify({"budget": updated}), 200
