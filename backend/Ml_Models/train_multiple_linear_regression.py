import argparse
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


DATA_FILE = "carepilot_synthetic_hospital_comparison.csv"
DEFAULT_TARGET = "suitability_score"
GROUP_COLUMN = "query_id"
IDENTIFIER_COLUMNS = {"query_id", "hospital_id"}
LEAKAGE_COLUMNS = {"target_rank"}


def parse_args():
    parser = argparse.ArgumentParser(
        description="Train and evaluate multiple linear regression with a group-based split."
    )
    parser.add_argument("--data", default=DATA_FILE)
    parser.add_argument("--target", default=DEFAULT_TARGET)
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--random-state", type=int, default=42)
    parser.add_argument("--output-dir", default="output")
    return parser.parse_args()


def main():
    args = parse_args()
    data_path = Path(args.data)
    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(data_path)
    if args.target not in df.columns:
        raise ValueError(f"Target '{args.target}' not found in {data_path}")
    if GROUP_COLUMN not in df.columns:
        raise ValueError(f"Group column '{GROUP_COLUMN}' not found in {data_path}")
    if df.isna().any().any():
        raise ValueError("Dataset contains missing values; this pipeline requires complete data.")

    excluded = IDENTIFIER_COLUMNS | LEAKAGE_COLUMNS | {args.target}
    feature_columns = [column for column in df.columns if column not in excluded]

    X = df[feature_columns]
    y = df[args.target]
    groups = df[GROUP_COLUMN]

    splitter = GroupShuffleSplit(
        n_splits=1, test_size=args.test_size, random_state=args.random_state
    )
    train_indices, test_indices = next(splitter.split(X, y, groups=groups))

    categorical_columns = [
        column for column in feature_columns if X[column].dtype == "object"
    ]
    numerical_columns = [
        column for column in feature_columns if column not in categorical_columns
    ]

    preprocessing = ColumnTransformer(
        transformers=[
            ("numerical", StandardScaler(), numerical_columns),
            (
                "categorical",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                categorical_columns,
            ),
        ]
    )
    model = Pipeline(
        steps=[
            ("preprocessing", preprocessing),
            ("regression", LinearRegression()),
        ]
    )

    model.fit(X.iloc[train_indices], y.iloc[train_indices])
    predictions = model.predict(X.iloc[test_indices])
    actual = y.iloc[test_indices]

    metrics = {
        "target": args.target,
        "split": "GroupShuffleSplit",
        "group_column": GROUP_COLUMN,
        "test_size": args.test_size,
        "random_state": args.random_state,
        "train_rows": len(train_indices),
        "test_rows": len(test_indices),
        "train_groups": int(groups.iloc[train_indices].nunique()),
        "test_groups": int(groups.iloc[test_indices].nunique()),
        "MAE": float(mean_absolute_error(actual, predictions)),
        "RMSE": float(np.sqrt(mean_squared_error(actual, predictions))),
        "R2": float(r2_score(actual, predictions)),
    }

    predictions_output = df.iloc[test_indices][[GROUP_COLUMN, "hospital_id"]].copy()
    predictions_output["actual"] = actual.to_numpy()
    predictions_output["predicted"] = predictions
    predictions_output["residual"] = (
        predictions_output["actual"] - predictions_output["predicted"]
    )

    with (output_dir / "metrics.json").open("w", encoding="utf-8") as file:
        json.dump(metrics, file, indent=2)
    predictions_output.to_csv(output_dir / "test_predictions.csv", index=False)
    joblib.dump(model, output_dir / "multiple_linear_regression.joblib")

    print(json.dumps(metrics, indent=2))
    print(f"\nArtifacts written to: {output_dir.resolve()}")


if __name__ == "__main__":
    main()
