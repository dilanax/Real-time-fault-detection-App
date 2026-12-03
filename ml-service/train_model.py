from __future__ import annotations

import argparse
import json
from pathlib import Path

from ml_pipeline import train_and_evaluate


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Train and evaluate the Random Forest from labelled OBD sensor samples."
    )
    parser.add_argument("--data", required=True, type=Path, help="Labelled sensor readings CSV")
    parser.add_argument(
        "--model-out",
        type=Path,
        default=Path(__file__).parent / "models" / "fault_rf.joblib",
    )
    parser.add_argument(
        "--metrics-out",
        type=Path,
        default=Path(__file__).parent / "models" / "evaluation.json",
    )
    args = parser.parse_args()
    try:
        metrics = train_and_evaluate(args.data, args.model_out, args.metrics_out)
    except (FileNotFoundError, ValueError) as error:
        parser.error(str(error))
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
