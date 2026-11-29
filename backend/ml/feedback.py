"""
Records user-confirmed expense categories (including manual overrides of AI predictions)
into backend/ml/dataset/user_feedback.csv for future offline retraining.
"""

import csv
import threading
from datetime import datetime, timezone
from pathlib import Path

from ml.train_model import FEEDBACK_PATH, preprocess_text
from utils.validators import ALLOWED_CATEGORIES

FEEDBACK_COLUMNS = [
    "description",
    "category",
    "predicted_category",
    "was_corrected",
    "timestamp",
]

_FEEDBACK_LOCK = threading.Lock()


def ensure_feedback_file(feedback_path: Path = FEEDBACK_PATH) -> Path:
    path = Path(feedback_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or path.stat().st_size == 0:
        with path.open("w", newline="", encoding="utf-8") as fh:
            writer = csv.writer(fh)
            writer.writerow(FEEDBACK_COLUMNS)
    return path


def record_user_feedback(
    description: str,
    confirmed_category: str,
    predicted_category: str | None = None,
    feedback_path: Path = FEEDBACK_PATH,
) -> bool:
    """
    Append a unique user-confirmed training example to user_feedback.csv.
    Returns True if a new feedback row was recorded, False if skipped/duplicate.
    """
    if not isinstance(description, str) or not description.strip():
        return False
    clean_desc = description.strip()
    norm_desc = preprocess_text(clean_desc)
    if not norm_desc:
        return False

    if confirmed_category not in ALLOWED_CATEGORIES:
        return False

    pred_clean = (
        predicted_category.strip()
        if isinstance(predicted_category, str)
        and predicted_category.strip() in ALLOWED_CATEGORIES
        else ""
    )
    was_corrected = bool(pred_clean and pred_clean != confirmed_category)

    with _FEEDBACK_LOCK:
        path = ensure_feedback_file(feedback_path)

        # Deduplicate on normalized description + confirmed category
        with path.open("r", newline="", encoding="utf-8") as fh:
            reader = csv.DictReader(fh)
            for row in reader:
                existing_norm = preprocess_text(row.get("description", ""))
                existing_cat = (row.get("category") or "").strip()
                if existing_norm == norm_desc and existing_cat == confirmed_category:
                    return False

        timestamp = datetime.now(timezone.utc).isoformat()
        with path.open("a", newline="", encoding="utf-8") as fh:
            writer = csv.writer(fh)
            writer.writerow(
                [
                    clean_desc,
                    confirmed_category,
                    pred_clean,
                    "true" if was_corrected else "false",
                    timestamp,
                ]
            )
    return True
