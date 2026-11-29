from flask import Blueprint, jsonify, request
from services.analytics_service import get_analytics_data
from utils.decorators import auth_required

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")


@analytics_bp.get("")
@auth_required
def analytics_overview(user_id):
    month = request.args.get("month")
    year = request.args.get("year")
    exact_date = request.args.get("date")
    data = get_analytics_data(user_id, month=month, year=year, selected_date=exact_date)
    return jsonify(data), 200
