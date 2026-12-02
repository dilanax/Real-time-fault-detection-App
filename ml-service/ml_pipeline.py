from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline


FEATURE_COLUMNS = ["rpm", "speed", "ect", "iat", "tps", "maf", "map", "o2"]
LABEL_COLUMN = "label"
MODEL_VERSION = "rf-1.0.0"


def load_training_data(csv_path: Path) -> tuple[pd.DataFrame, pd.Series]:
    if not csv_path.is_file():
        raise FileNotFoundError(f"Training CSV not found: {csv_path}")

    frame = pd.read_csv(csv_path)
    missing = set(FEATURE_COLUMNS + [LABEL_COLUMN]) - set(frame.columns)
    if missing:
        raise ValueError(f"Training CSV is missing columns: {', '.join(sorted(missing))}")
    if frame.empty:
        raise ValueError("Training CSV contains no sensor samples")

    features = frame[FEATURE_COLUMNS].apply(pd.to_numeric, errors="coerce")
    features = features.mask(~np.isfinite(features))
    if features.isna().all(axis=1).any():
        raise ValueError("Every training row must contain at least one numeric sensor reading")
    if features.isna().all(axis=0).any():
        empty_columns = features.columns[features.isna().all()].tolist()
        raise ValueError(
            f"Training data has no values for sensor columns: {', '.join(empty_columns)}"
        )

    labels = frame[LABEL_COLUMN].astype("string").str.strip()
    if labels.isna().any() or labels.eq("").any():
        raise ValueError("Training labels must not be empty")
    labels = labels.str.upper().replace({"NORMAL": "normal"}).astype(str)
    invalid_labels = sorted(
        label
        for label in set(labels)
        if label != "normal" and not re.fullmatch(r"[PBCU][0-3][0-9A-F]{3}", label)
    )
    if invalid_labels:
        raise ValueError(
            "Training labels must be 'normal' or OBD-II DTC codes; invalid: "
            + ", ".join(invalid_labels)
        )
    return features, labels


def train_and_evaluate(
    csv_path: Path,
    model_path: Path,
    metrics_path: Path,
) -> dict[str, Any]:
    features, labels = load_training_data(csv_path)
    class_counts = labels.value_counts()
    if len(class_counts) < 2:
        raise ValueError("Training data must contain at least two classes")
    if class_counts.min() < 2:
        raise ValueError("Each class needs at least two labelled samples for stratified evaluation")

    test_count = max(round(len(labels) * 0.2), len(class_counts))
    if len(labels) - test_count < len(class_counts):
        raise ValueError("Not enough samples to create train and test sets for every class")

    x_train, x_test, y_train, y_test = train_test_split(
        features,
        labels,
        test_size=test_count,
        random_state=42,
        stratify=labels,
    )
    pipeline = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            (
                "classifier",
                RandomForestClassifier(
                    n_estimators=300,
                    class_weight="balanced_subsample",
                    random_state=42,
                    n_jobs=-1,
                ),
            ),
        ]
    )
    pipeline.fit(x_train, y_train)
    predictions = pipeline.predict(x_test)
    metrics = {
        "model_version": MODEL_VERSION,
        "dataset": str(csv_path),
        "samples": int(len(labels)),
        "features": FEATURE_COLUMNS,
        "accuracy": float(accuracy_score(y_test, predictions)),
        "classification_report": classification_report(
            y_test, predictions, output_dict=True, zero_division=0
        ),
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "scikit_learn_version": sklearn.__version__,
    }

    model_path.parent.mkdir(parents=True, exist_ok=True)
    metrics_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "pipeline": pipeline,
            "model_version": MODEL_VERSION,
            "feature_columns": FEATURE_COLUMNS,
        },
        model_path,
    )
    metrics_path.write_text(json.dumps(metrics, indent=2) + "\n", encoding="utf-8")
    return metrics
