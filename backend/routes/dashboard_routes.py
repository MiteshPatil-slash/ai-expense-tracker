from flask import Blueprint, jsonify, request
from services.dashboard_service import get_dashboard_data
from utils.decorators import auth_required

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.get("")
@auth_required
def dashboard_overview(user_id):
    month = request.args.get("month")
    year = request.args.get("year")
    exact_date = request.args.get("date")
    data = get_dashboard_data(user_id, month=month, year=year, selected_date=exact_date)
    return jsonify(data), 200
