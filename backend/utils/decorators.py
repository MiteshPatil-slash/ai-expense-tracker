from functools import wraps
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from services.auth_service import get_user_by_id
from utils.errors import ApiError


def auth_required(fn):
    """Protect route with JWT verification and load verified user identity."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        user_id = get_jwt_identity()
        if not user_id:
            raise ApiError("Invalid authentication token.", 401)
        user = get_user_by_id(user_id)
        if not user:
            raise ApiError("Authenticated user account no longer exists.", 401)
        return fn(user_id, *args, **kwargs)

    return wrapper
