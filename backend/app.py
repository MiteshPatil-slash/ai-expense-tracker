import re
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from werkzeug.exceptions import HTTPException

from config import Config
from routes.ai_routes import ai_bp
from routes.analytics_routes import analytics_bp
from routes.auth_routes import auth_bp
from routes.budget_routes import budget_bp
from routes.dashboard_routes import dashboard_bp
from routes.expense_routes import expense_bp
from routes.insights_routes import insights_bp
from routes.settings_routes import settings_bp
from services.json_storage import JsonStorageService
from utils.errors import ApiError, error_response


def create_app(config_object=Config):
    """Application factory creating and wiring the SpendWise AI Flask app."""
    app = Flask(__name__)
    app.config.from_object(config_object)

    local_origin_pattern = re.compile(r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$")
    cors_origins = list(app.config["CORS_ORIGINS"]) + [local_origin_pattern]
    CORS(
        app,
        resources={r"/api/*": {"origins": cors_origins}},
        supports_credentials=False,
    )

    storage = JsonStorageService(app.config["DATA_DIR"])
    app.extensions["storage"] = storage

    jwt = JWTManager(app)

    @jwt.expired_token_loader
    def handle_expired_token(_jwt_header, _jwt_payload):
        return error_response("Session expired. Please log in again.", 401)

    @jwt.invalid_token_loader
    def handle_invalid_token(_reason):
        return error_response("Invalid authentication token.", 401)

    @jwt.unauthorized_loader
    def handle_missing_token(_reason):
        return error_response("Authentication token is required.", 401)

    @jwt.revoked_token_loader
    def handle_revoked_token(_jwt_header, _jwt_payload):
        return error_response("Authentication token has been revoked.", 401)

    app.register_blueprint(auth_bp)
    app.register_blueprint(settings_bp)
    app.register_blueprint(budget_bp)
    app.register_blueprint(expense_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(insights_bp)
    app.register_blueprint(ai_bp)

    @app.after_request
    def disable_api_cache(response):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
        return response

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "storage": "json"}), 200

    @app.errorhandler(ApiError)
    def handle_api_error(err: ApiError):
        return err.to_response()

    @app.errorhandler(HTTPException)
    def handle_http_exception(err: HTTPException):
        return error_response(err.description or "HTTP error.", err.code or 500)

    @app.errorhandler(Exception)
    def handle_unexpected_error(err: Exception):
        if app.config.get("DEBUG") or app.config.get("TESTING"):
            return error_response(f"Internal server error: {err}", 500)
        return error_response("Internal server error.", 500)

    return app


app = create_app()


if __name__ == "__main__":
    app.run(
        host=app.config["HOST"],
        port=app.config["PORT"],
        debug=app.config["DEBUG"],
    )
