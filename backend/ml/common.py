"""
Lightweight shared constants and text normalization for SpendWise AI ML modules.
Kept free of heavy third-party imports so Flask app startup stays instantaneous.
"""

import re
from pathlib import Path

ML_DIR = Path(__file__).resolve().parent
DATASET_PATH = ML_DIR / "dataset" / "expense_training.csv"
FEEDBACK_PATH = ML_DIR / "dataset" / "user_feedback.csv"
MODEL_DIR = ML_DIR / "models"
MODEL_PATH = MODEL_DIR / "expense_classifier.joblib"

RANDOM_SEED = 42


def preprocess_text(text: str) -> str:
    """Normalize description text consistently for training and inference."""
    cleaned = str(text or "").strip().lower()
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned
