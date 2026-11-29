from flask import Blueprint, jsonify, request
from services.auth_service import (
    get_sanitized_user_by_id,
    login_user,
    register_user,
)
from utils.decorators import auth_required
from utils.validators import require_json_body

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register():
    data = require_json_body(request)
    full_name = data.get("fullName", data.get("name", ""))
    email = data.get("email", "")
    password = data.get("password", "")
    result = register_user(full_name, email, password)
    return jsonify(result), 201


@auth_bp.post("/login")
def login():
    data = require_json_body(request)
    email = data.get("email", "")
    password = data.get("password", "")
    result = login_user(email, password)
    return jsonify(result), 200


@auth_bp.get("/me")
@auth_required
def me(user_id):
    user = get_sanitized_user_by_id(user_id)
    return jsonify({"user": user}), 200
