from flask import Blueprint, jsonify, request
from services.auth_service import (
    get_sanitized_user_by_id,
    reset_user_financial_data,
    update_user_profile,
)
from utils.decorators import auth_required
from utils.validators import require_json_body

settings_bp = Blueprint("settings", __name__, url_prefix="/api/settings")


@settings_bp.get("/profile")
@auth_required
def get_profile(user_id):
    user = get_sanitized_user_by_id(user_id)
    return jsonify({"profile": user}), 200


@settings_bp.put("/profile")
@auth_required
def update_profile(user_id):
    data = require_json_body(request)
    updated = update_user_profile(user_id, data)
    return jsonify({"profile": updated, "user": updated}), 200


@settings_bp.delete("/reset")
@auth_required
def reset_data(user_id):
    result = reset_user_financial_data(user_id)
    return jsonify(result), 200
