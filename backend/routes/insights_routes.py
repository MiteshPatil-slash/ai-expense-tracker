from flask import Blueprint, jsonify, request
from services.insight_service import build_insights_payload
from utils.decorators import auth_required

insights_bp = Blueprint("insights", __name__, url_prefix="/api/insights")


@insights_bp.get("")
@auth_required
def get_insights(user_id):
    month = request.args.get("month")
    year = request.args.get("year")
    exact_date = request.args.get("date")
    data = build_insights_payload(user_id, month=month, year=year, selected_date=exact_date)
    return jsonify(data), 200
