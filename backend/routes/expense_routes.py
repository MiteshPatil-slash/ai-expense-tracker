from flask import Blueprint, jsonify, request
from services.expense_service import (
    create_expense,
    delete_expense,
    get_expense_by_id,
    query_expenses,
    update_expense,
)
from utils.decorators import auth_required
from utils.validators import require_json_body

expense_bp = Blueprint("expenses", __name__, url_prefix="/api/expenses")


@expense_bp.get("")
@auth_required
def list_expenses(user_id):
    result = query_expenses(user_id, request.args)
    return jsonify(result), 200


@expense_bp.post("")
@auth_required
def add_expense(user_id):
    data = require_json_body(request)
    created = create_expense(user_id, data)
    return jsonify({"expense": created}), 201


@expense_bp.get("/<string:expense_id>")
@auth_required
def get_expense(user_id, expense_id):
    expense = get_expense_by_id(user_id, expense_id)
    return jsonify({"expense": expense}), 200


@expense_bp.put("/<string:expense_id>")
@auth_required
def edit_expense(user_id, expense_id):
    data = require_json_body(request)
    updated = update_expense(user_id, expense_id, data)
    return jsonify({"expense": updated}), 200


@expense_bp.delete("/<string:expense_id>")
@auth_required
def remove_expense(user_id, expense_id):
    result = delete_expense(user_id, expense_id)
    return jsonify(result), 200
