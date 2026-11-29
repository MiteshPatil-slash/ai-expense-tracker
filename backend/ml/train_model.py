"""
Trains and evaluates SpendWise AI's TF-IDF + Logistic Regression expense classifier.
Run directly via: python ml/train_model.py (from backend/)
"""

import re
import sys
from pathlib import Path

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from utils.validators import ALLOWED_CATEGORIES  # noqa: E402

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


def load_and_clean_csv(csv_path: Path) -> pd.DataFrame:
    if not csv_path.exists():
        raise FileNotFoundError(f"Training dataset not found: {csv_path}")

    df = pd.read_csv(csv_path, encoding="utf-8")
    required_cols = {"description", "category"}
    if not required_cols.issubset(set(df.columns)):
        raise ValueError(
            f"Dataset {csv_path} must contain columns: {sorted(required_cols)}"
        )

    df = df[["description", "category"]].copy()
    df["description"] = df["description"].fillna("").astype(str).str.strip()
    df["category"] = df["category"].fillna("").astype(str).str.strip()

    # Remove empty descriptions and invalid categories
    df = df[df["description"].str.len() > 0]
    df = df[df["category"].isin(ALLOWED_CATEGORIES)]
    df["clean_text"] = df["description"].apply(preprocess_text)
    df = df[df["clean_text"].str.len() > 0]

    return df.reset_index(drop=True)


def build_pipeline(random_seed: int = RANDOM_SEED) -> Pipeline:
    """TF-IDF (word n-grams + char_wb n-grams) + Logistic Regression pipeline."""
    vectorizer = FeatureUnion(
        [
            (
                "word_tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    sublinear_tf=True,
                    min_df=1,
                    max_features=12000,
                    strip_accents="unicode",
                ),
            ),
            (
                "char_tfidf",
                TfidfVectorizer(
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    sublinear_tf=True,
                    min_df=2,
                    max_features=15000,
                ),
            ),
        ]
    )

    classifier = LogisticRegression(
        C=2.5,
        max_iter=1500,
        class_weight="balanced",
        random_state=random_seed,
    )

    return Pipeline(
        [
            ("features", vectorizer),
            ("classifier", classifier),
        ]
    )


def train_and_evaluate(
    dataset_path: Path = DATASET_PATH,
    feedback_path: Path | None = None,
    model_output_path: Path = MODEL_PATH,
    include_feedback: bool = False,
    test_size: float = 0.2,
    random_seed: int = RANDOM_SEED,
    verbose: bool = True,
) -> dict:
    """Load dataset, train TF-IDF + LogisticRegression, evaluate on held-out test set, and save model."""
    df = load_and_clean_csv(dataset_path)
    base_count = len(df)
    feedback_count = 0

    if include_feedback and feedback_path is not None and feedback_path.exists():
        fb_df = load_and_clean_csv(feedback_path)
        feedback_count = len(fb_df)
        if feedback_count > 0:
            df = pd.concat([df, fb_df], ignore_index=True)

    # Deduplicate using normalized description (latest confirmed label wins if conflict)
    df = df.drop_duplicates(subset=["clean_text"], keep="last").reset_index(drop=True)

    if len(df) < 40:
        raise ValueError(
            f"Not enough valid training rows ({len(df)}). Need at least 40 rows."
        )

    class_counts = df["category"].value_counts().sort_index()
    if len(class_counts) < 2:
        raise ValueError("Dataset must contain at least 2 valid categories.")

    min_class_count = int(class_counts.min())
    stratify_target = df["category"] if min_class_count >= 2 else None

    X_train, X_test, y_train, y_test = train_test_split(
        df["clean_text"],
        df["category"],
        test_size=test_size,
        random_state=random_seed,
        stratify=stratify_target,
    )

    pipeline = build_pipeline(random_seed=random_seed)
    pipeline.fit(X_train, y_train)

    y_pred = pipeline.predict(X_test)
    labels = sorted(df["category"].unique().tolist())

    accuracy = float(accuracy_score(y_test, y_pred))
    precision = float(precision_score(y_test, y_pred, average="weighted", zero_division=0))
    recall = float(recall_score(y_test, y_pred, average="weighted", zero_division=0))
    f1 = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))
    conf_matrix = confusion_matrix(y_test, y_pred, labels=labels)
    cls_report = classification_report(y_test, y_pred, labels=labels, zero_division=0)

    metrics = {
        "dataset_rows": int(len(df)),
        "base_rows": int(base_count),
        "feedback_rows": int(feedback_count),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "accuracy": round(accuracy, 4),
        "precision_weighted": round(precision, 4),
        "recall_weighted": round(recall, 4),
        "f1_weighted": round(f1, 4),
        "labels": labels,
        "confusion_matrix": conf_matrix.tolist(),
    }

    artifact = {
        "pipeline": pipeline,
        "labels": labels,
        "metrics": metrics,
        "random_seed": random_seed,
    }

    model_output_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, model_output_path)

    if verbose:
        print("=== SpendWise AI Expense Classifier Training Report ===")
        print(f"Dataset path      : {dataset_path}")
        if include_feedback:
            print(f"Feedback rows     : {feedback_count}")
        print(f"Total unique rows : {len(df)} (Train: {len(X_train)}, Test: {len(X_test)})")
        print("\nClass Distribution:")
        for cat, cnt in class_counts.items():
            print(f"  {cat:<15} {cnt}")
        print("\nHeld-Out Test Metrics:")
        print(f"  Accuracy          : {accuracy:.4f} ({accuracy * 100:.2f}%)")
        print(f"  Precision (wtd)   : {precision:.4f}")
        print(f"  Recall (wtd)      : {recall:.4f}")
        print(f"  F1-Score (wtd)    : {f1:.4f}")
        print("\nClassification Report:")
        print(cls_report)
        print("Confusion Matrix (rows=true, cols=pred):")
        print(pd.DataFrame(conf_matrix, index=labels, columns=labels).to_string())
        print(f"\nSaved model to    : {model_output_path}")

    return metrics


if __name__ == "__main__":
    try:
        train_and_evaluate()
    except Exception as exc:
        print(f"Training failed: {exc}", file=sys.stderr)
        sys.exit(1)
