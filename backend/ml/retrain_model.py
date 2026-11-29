"""
Manual offline retraining script combining the base training dataset
with verified user feedback from backend/ml/dataset/user_feedback.csv.
Run via: python ml/retrain_model.py (from backend/)
"""

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from ml.common import DATASET_PATH, FEEDBACK_PATH, MODEL_PATH  # noqa: E402
from ml.train_model import train_and_evaluate  # noqa: E402


def retrain_with_feedback(
    dataset_path: Path = DATASET_PATH,
    feedback_path: Path = FEEDBACK_PATH,
    model_output_path: Path = MODEL_PATH,
    verbose: bool = True,
) -> dict:
    """Retrain the expense classifier combining base data and valid user feedback."""
    return train_and_evaluate(
        dataset_path=dataset_path,
        feedback_path=feedback_path,
        model_output_path=model_output_path,
        include_feedback=True,
        verbose=verbose,
    )


if __name__ == "__main__":
    try:
        metrics = retrain_with_feedback(verbose=True)
        print(
            f"\nRetraining completed successfully. "
            f"Held-out accuracy: {metrics['accuracy'] * 100:.2f}% "
            f"(Base rows: {metrics['base_rows']}, Feedback rows: {metrics['feedback_rows']})"
        )
    except Exception as exc:
        print(f"Retraining failed: {exc}", file=sys.stderr)
        sys.exit(1)
