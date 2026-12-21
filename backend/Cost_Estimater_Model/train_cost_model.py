import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder


BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "synthetic_hospital_cost_dataset.csv"
MODEL_PATH = BASE_DIR / "random_forest_cost_model.joblib"
METRICS_PATH = BASE_DIR / "model_metrics.json"


def main() -> None:
    data = pd.read_csv(DATA_PATH)
    target = "estimated_total_cost_inr"

    # Charge components exactly sum to the target, so including them would leak
    # the answer. Identifier and constant-status columns are also unsuitable predictors.
    leakage_columns = {
        target,
        "synthetic_record_id",
        "cost_estimate_status",
        "room_charges_inr",
        "consultation_charges_inr",
        "diagnostic_charges_inr",
        "procedure_charges_inr",
        "medicine_charges_inr",
        "ICU_charges_inr",
        "other_charges_inr",
    }
    features = [column for column in data.columns if column not in leakage_columns]
    X = data[features]
    y = data[target]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    numeric_features = X.select_dtypes(include="number").columns.tolist()
    categorical_features = [column for column in features if column not in numeric_features]

    numeric_pipeline = Pipeline(
        steps=[("imputer", SimpleImputer(strategy="median"))]
    )
    categorical_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OneHotEncoder(handle_unknown="ignore")),
        ]
    )
    preprocessor = ColumnTransformer(
        transformers=[
            ("numeric", numeric_pipeline, numeric_features),
            ("categorical", categorical_pipeline, categorical_features),
        ],
        sparse_threshold=0.0,
    )
    model = Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            (
                "regressor",
                RandomForestRegressor(
                    n_estimators=200,
                    max_depth=25,
                    min_samples_leaf=2,
                    random_state=42,
                    n_jobs=-1,
                ),
            ),
        ]
    )

    model.fit(X_train, y_train)
    predictions = model.predict(X_test)
    rmse = mean_squared_error(y_test, predictions) ** 0.5
    metrics = {
        "mae": float(mean_absolute_error(y_test, predictions)),
        "rmse": float(rmse),
        "r2": float(r2_score(y_test, predictions)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "random_state": 42,
        "excluded_leakage_columns": sorted(leakage_columns - {target}),
    }

    joblib.dump(model, MODEL_PATH)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
