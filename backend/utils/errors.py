from flask import jsonify


class ApiError(Exception):
    """Custom domain exception mapped cleanly to JSON HTTP responses."""

    def __init__(self, message: str, status_code: int = 400, details=None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.details = details

    def to_response(self):
        payload = {"error": self.message}
        if self.details is not None:
            payload["details"] = self.details
        return jsonify(payload), self.status_code


def error_response(message: str, status_code: int = 400, details=None):
    payload = {"error": message}
    if details is not None:
        payload["details"] = details
    return jsonify(payload), status_code
