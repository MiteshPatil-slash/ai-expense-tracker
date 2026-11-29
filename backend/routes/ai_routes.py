from flask import Blueprint, current_app, jsonify, request

from ml.predictor import ModelNotTrainedError, get_predictor, predict_expense_category
from utils.decorators import auth_required
from utils.errors import ApiError
from utils.validators import require_json_body

ai_bp = Blueprint("ai", __name__, url_prefix="/api/ai")


@ai_bp.post("/predict-category")
@auth_required
def predict_category(_user_id):
    data = require_json_body(request)
    raw_description = data.get("description", "")

    if not isinstance(raw_description, str) or not raw_description.strip():
        raise ApiError("Expense description is required for prediction.", 400)

    cleaned_description = raw_description.strip()
    if len(cleaned_description) > 200:
        raise ApiError("Expense description cannot exceed 200 characters.", 400)

    custom_model_path = current_app.config.get("ML_MODEL_PATH")
    try:
        if custom_model_path is not None:
            prediction = predict_expense_category(
                cleaned_description, model_path=custom_model_path
            )
        else:
            prediction = get_predictor().predict(cleaned_description)
    except ValueError as err:
        raise ApiError(str(err), 400) from err
    except ModelNotTrainedError as err:
        raise ApiError(
            "ML categorization model is currently unavailable. Please train the model first.",
            503,
        ) from err
    except Exception as err:
        raise ApiError("Unable to predict expense category right now.", 500) from err

    return (
        jsonify(
            {
                "success": True,
                "predicted_category": prediction["predicted_category"],
                "confidence": prediction["confidence"],
                "probabilities": prediction["probabilities"],
            }
        ),
        200,
    )
