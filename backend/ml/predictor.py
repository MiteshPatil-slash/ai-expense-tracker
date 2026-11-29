"""
Reusable inference service for SpendWise AI expense category prediction.
Loads the trained Joblib TF-IDF + Logistic Regression pipeline efficiently
without retraining on application startup.
"""

import threading
from pathlib import Path
import joblib

from ml.common import MODEL_PATH, preprocess_text


class ModelNotTrainedError(RuntimeError):
    """Raised when the serialized ML model file is missing or invalid."""


class ExpenseCategoryPredictor:
    """Thread-safe lazy loader & inference wrapper for expense_classifier.joblib."""

    def __init__(self, model_path: Path = MODEL_PATH):
        self.model_path = Path(model_path)
        self._lock = threading.Lock()
        self._artifact = None
        self._loaded_mtime = None

    def clear_cache(self):
        with self._lock:
            self._artifact = None
            self._loaded_mtime = None

    def _ensure_loaded(self):
        if not self.model_path.exists():
            raise ModelNotTrainedError(
                "Expense categorization model has not been trained yet."
            )

        current_mtime = self.model_path.stat().st_mtime
        with self._lock:
            if self._artifact is None or self._loaded_mtime != current_mtime:
                try:
                    loaded = joblib.load(self.model_path)
                except Exception as exc:
                    raise ModelNotTrainedError(
                        "Unable to load trained expense categorization model."
                    ) from exc
                if isinstance(loaded, dict) and "pipeline" in loaded:
                    self._artifact = loaded
                else:
                    self._artifact = {"pipeline": loaded, "labels": list(loaded.classes_)}
                self._loaded_mtime = current_mtime
            return self._artifact

    def predict(self, description: str) -> dict:
        if not isinstance(description, str) or not description.strip():
            raise ValueError("Expense description must be a non-empty string.")

        cleaned = preprocess_text(description)
        if not cleaned:
            raise ValueError(
                "Expense description must contain readable letters or numbers."
            )

        artifact = self._ensure_loaded()
        pipeline = artifact["pipeline"]
        classes = list(pipeline.classes_)
        probs = pipeline.predict_proba([cleaned])[0]

        prob_pairs = sorted(
            ((cls, float(prob)) for cls, prob in zip(classes, probs)),
            key=lambda item: item[1],
            reverse=True,
        )

        top_category, top_confidence = prob_pairs[0]
        return {
            "predicted_category": top_category,
            "confidence": round(top_confidence, 4),
            "probabilities": {cls: round(prob, 4) for cls, prob in prob_pairs},
        }


_DEFAULT_PREDICTOR = ExpenseCategoryPredictor()


def get_predictor() -> ExpenseCategoryPredictor:
    return _DEFAULT_PREDICTOR


def predict_expense_category(description: str, model_path: Path | None = None) -> dict:
    if model_path is not None:
        return ExpenseCategoryPredictor(model_path).predict(description)
    return _DEFAULT_PREDICTOR.predict(description)
