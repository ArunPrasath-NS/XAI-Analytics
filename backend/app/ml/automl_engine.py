import os
import time
import math
import joblib
import numpy as np
import pandas as pd
from typing import Dict, Any, List, Tuple, Optional
from sqlalchemy.orm import Session
from fastapi import HTTPException

from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score, roc_auc_score,
    mean_absolute_error, mean_squared_error, r2_score,
    silhouette_score, davies_bouldin_score
)

# Models
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor, GradientBoostingClassifier, GradientBoostingRegressor
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor
from sklearn.linear_model import LogisticRegression, LinearRegression, Ridge
from sklearn.cluster import KMeans, AgglomerativeClustering
import xgboost as xgb

from backend.app.models.models import MLExperiment, TrainedModel, ModelMetric, Dataset
from backend.app.core.config import settings

class PipelineArtifact:
    """Encapsulates the preprocessors, feature names, label encoders, and model for reliable inference."""
    def __init__(self, model, feature_names, task_type, target_encoder=None, num_imputer=None, scaler=None, cat_encoders=None):
        self.model = model
        self.feature_names = feature_names
        self.task_type = task_type
        self.target_encoder = target_encoder
        self.num_imputer = num_imputer
        self.scaler = scaler
        self.cat_encoders = cat_encoders or {}

    def transform_features(self, X: pd.DataFrame) -> np.ndarray:
        df_copy = X[self.feature_names].copy()
        
        # Apply categorical encoders
        for col, le in self.cat_encoders.items():
            if col in df_copy.columns:
                df_copy[col] = df_copy[col].astype(str)
                # Map unseen values to -1 or known classes
                classes = {c: i for i, c in enumerate(le.classes_)}
                df_copy[col] = df_copy[col].map(lambda x: classes.get(x, 0))

        # Handle numeric imputation
        num_cols = [c for c in self.feature_names if c not in self.cat_encoders]
        for col in num_cols:
            if col in df_copy.columns and not pd.api.types.is_numeric_dtype(df_copy[col]):
                converted = pd.to_numeric(df_copy[col], errors='coerce')
                if converted.isna().all():
                    # Categorical string that wasn't in cat_encoders
                    cat_map = {val: idx for idx, val in enumerate(df_copy[col].unique())}
                    df_copy[col] = df_copy[col].map(cat_map).fillna(0)
                else:
                    df_copy[col] = converted.fillna(0)

        if self.num_imputer and num_cols:
            df_copy[num_cols] = self.num_imputer.transform(df_copy[num_cols])

        # Handle scaling
        if self.scaler:
            return self.scaler.transform(df_copy)
        return df_copy.values

    def predict(self, X: pd.DataFrame):
        arr = self.transform_features(X)
        preds = self.model.predict(arr)
        if self.target_encoder is not None and hasattr(self.target_encoder, 'inverse_transform'):
            try:
                return self.target_encoder.inverse_transform(preds)
            except Exception:
                return preds
        return preds

    def predict_proba(self, X: pd.DataFrame):
        arr = self.transform_features(X)
        if hasattr(self.model, "predict_proba"):
            return self.model.predict_proba(arr)
        return None

def prepare_data(df: pd.DataFrame, task_type: str, target_column: Optional[str], feature_columns: Optional[List[str]]):
    df_clean = df.copy()

    # Drop obvious high-cardinality IDs if not explicitly passed
    for col in df_clean.columns:
        if col.lower().endswith("id") and col != target_column:
            df_clean = df_clean.drop(columns=[col])

    if task_type in ["classification", "regression"]:
        if not target_column or target_column not in df_clean.columns:
            raise HTTPException(status_code=400, detail=f"Target column '{target_column}' not found in dataset.")
        
        # Clean missing targets
        df_clean = df_clean.dropna(subset=[target_column]).reset_index(drop=True)
        y_raw = df_clean[target_column]
        
        if feature_columns:
            feats = [c for c in feature_columns if c in df_clean.columns and c != target_column]
        else:
            feats = [c for c in df_clean.columns if c != target_column]
        
        if len(feats) == 0:
            raise HTTPException(status_code=400, detail="No feature columns available to train models.")
        
        X_raw = df_clean[feats].copy()

        # Target encoding for classification
        target_encoder = None
        if task_type == "classification":
            target_encoder = LabelEncoder()
            y = target_encoder.fit_transform(y_raw.astype(str))
        else:
            y = pd.to_numeric(y_raw, errors='coerce').fillna(y_raw.median()).values

        # Encode categorical features
        cat_encoders = {}
        for c in X_raw.columns:
            if not pd.api.types.is_numeric_dtype(X_raw[c]):
                le = LabelEncoder()
                X_raw[c] = le.fit_transform(X_raw[c].astype(str))
                cat_encoders[c] = le

        # Impute numeric
        num_cols = [c for c in feats if c not in cat_encoders]
        num_imputer = None
        if num_cols:
            num_imputer = SimpleImputer(strategy="median")
            X_raw[num_cols] = num_imputer.fit_transform(X_raw[num_cols])

        # Scale features
        scaler = StandardScaler()
        X_scaled = scaler.fit_transform(X_raw)

        return X_scaled, y, feats, target_encoder, num_imputer, scaler, cat_encoders, X_raw

    else:  # Clustering
        if feature_columns:
            feats = [c for c in feature_columns if c in df_clean.columns]
        else:
            feats = df_clean.columns.tolist()

        X_raw = df_clean[feats].copy()
        cat_encoders = {}
        for c in X_raw.columns:
            if not pd.api.types.is_numeric_dtype(X_raw[c]):
                le = LabelEncoder()
                X_raw[c] = le.fit_transform(X_raw[c].astype(str))
                cat_encoders[c] = le

        num_cols = [c for c in feats if c not in cat_encoders]
        num_imputer = None
        if num_cols:
            num_imputer = SimpleImputer(strategy="median")
            X_raw[num_cols] = num_imputer.fit_transform(X_raw[num_cols])

        scaler = StandardScaler()
        X_scaled = scaler.fit_transform(X_raw)
        return X_scaled, None, feats, None, num_imputer, scaler, cat_encoders, X_raw

def get_candidate_models(task_type: str, selected_algorithms: Optional[List[str]] = None) -> List[Tuple[str, str, Any]]:
    candidates = []
    
    if task_type == "classification":
        all_models = [
            ("Random Forest", "RandomForestClassifier", RandomForestClassifier(n_estimators=100, max_depth=8, random_state=42)),
            ("XGBoost", "XGBClassifier", xgb.XGBClassifier(n_estimators=100, max_depth=5, learning_rate=0.08, random_state=42, eval_metric="logloss")),
            ("Gradient Boosting", "GradientBoostingClassifier", GradientBoostingClassifier(n_estimators=80, max_depth=4, random_state=42)),
            ("Logistic Regression", "LogisticRegression", LogisticRegression(max_iter=1000, random_state=42)),
            ("Decision Tree", "DecisionTreeClassifier", DecisionTreeClassifier(max_depth=6, random_state=42))
        ]
    elif task_type == "regression":
        all_models = [
            ("Random Forest Regressor", "RandomForestRegressor", RandomForestRegressor(n_estimators=100, max_depth=8, random_state=42)),
            ("XGBoost Regressor", "XGBRegressor", xgb.XGBRegressor(n_estimators=100, max_depth=5, learning_rate=0.08, random_state=42)),
            ("Gradient Boosting Regressor", "GradientBoostingRegressor", GradientBoostingRegressor(n_estimators=80, max_depth=4, random_state=42)),
            ("Linear Regression", "LinearRegression", LinearRegression()),
            ("Decision Tree Regressor", "DecisionTreeRegressor", DecisionTreeRegressor(max_depth=6, random_state=42))
        ]
    else:  # Clustering
        all_models = [
            ("K-Means (k=3)", "KMeans", KMeans(n_clusters=3, random_state=42, n_init=10)),
            ("K-Means (k=4)", "KMeans", KMeans(n_clusters=4, random_state=42, n_init=10)),
            ("Agglomerative (k=3)", "AgglomerativeClustering", AgglomerativeClustering(n_clusters=3)),
            ("Agglomerative (k=4)", "AgglomerativeClustering", AgglomerativeClustering(n_clusters=4))
        ]

    if selected_algorithms:
        sel_lower = [a.lower() for a in selected_algorithms]
        filtered = [m for m in all_models if any(s in m[0].lower() or s in m[1].lower() for s in sel_lower)]
        return filtered if filtered else all_models
    return all_models

def train_automl_pipeline(
    df: pd.DataFrame,
    experiment_id: int,
    task_type: str,
    target_column: Optional[str],
    feature_columns: Optional[List[str]],
    test_size: float = 0.2,
    selected_algorithms: Optional[List[str]] = None,
    db: Session = None
) -> List[Dict[str, Any]]:
    
    X_scaled, y, feats, target_enc, num_imp, scaler, cat_encs, X_raw = prepare_data(
        df, task_type, target_column, feature_columns
    )

    models_info = []
    candidates = get_candidate_models(task_type, selected_algorithms)

    if task_type in ["classification", "regression"]:
        X_train, X_test, y_train, y_test = train_test_split(
            X_scaled, y, test_size=test_size, random_state=42
        )

        for model_name, algo_name, model in candidates:
            start_time = time.time()
            try:
                model.fit(X_train, y_train)
                duration = round(time.time() - start_time, 3)

                y_pred = model.predict(X_test)
                metrics = []

                if task_type == "classification":
                    acc = float(accuracy_score(y_test, y_pred))
                    prec = float(precision_score(y_test, y_pred, average="weighted", zero_division=0))
                    rec = float(recall_score(y_test, y_pred, average="weighted", zero_division=0))
                    f1 = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))

                    roc_auc = 0.0
                    try:
                        if hasattr(model, "predict_proba"):
                            probs = model.predict_proba(X_test)
                            if len(np.unique(y)) == 2:
                                roc_auc = float(roc_auc_score(y_test, probs[:, 1]))
                            else:
                                roc_auc = float(roc_auc_score(y_test, probs, multi_class="ovr"))
                    except Exception:
                        roc_auc = acc  # Fallback approximation

                    metrics = [
                        {"metric_name": "Accuracy", "metric_value": round(acc, 4), "dataset_split": "test"},
                        {"metric_name": "Precision", "metric_value": round(prec, 4), "dataset_split": "test"},
                        {"metric_name": "Recall", "metric_value": round(rec, 4), "dataset_split": "test"},
                        {"metric_name": "F1-Score", "metric_value": round(f1, 4), "dataset_split": "test"},
                        {"metric_name": "ROC-AUC", "metric_value": round(roc_auc, 4), "dataset_split": "test"}
                    ]
                    score_for_rank = f1

                else:  # Regression
                    mae = float(mean_absolute_error(y_test, y_pred))
                    mse = float(mean_squared_error(y_test, y_pred))
                    rmse = float(np.sqrt(mse))
                    r2 = float(r2_score(y_test, y_pred))

                    metrics = [
                        {"metric_name": "R2 Score", "metric_value": round(r2, 4), "dataset_split": "test"},
                        {"metric_name": "MAE", "metric_value": round(mae, 4), "dataset_split": "test"},
                        {"metric_name": "MSE", "metric_value": round(mse, 4), "dataset_split": "test"},
                        {"metric_name": "RMSE", "metric_value": round(rmse, 4), "dataset_split": "test"}
                    ]
                    score_for_rank = r2

                # Package complete inference artifact
                pipeline_obj = PipelineArtifact(
                    model=model,
                    feature_names=feats,
                    task_type=task_type,
                    target_encoder=target_enc,
                    num_imputer=num_imp,
                    scaler=scaler,
                    cat_encoders=cat_encs
                )

                # Persist to disk
                model_filename = f"model_exp{experiment_id}_{algo_name}_{int(time.time())}.joblib"
                model_disk_path = os.path.join(settings.TRAINED_MODELS_DIR, model_filename)
                joblib.dump(pipeline_obj, model_disk_path)

                models_info.append({
                    "model_name": model_name,
                    "algorithm": algo_name,
                    "model_path": model_disk_path,
                    "duration": duration,
                    "metrics": metrics,
                    "score_for_rank": score_for_rank,
                    "hyperparameters": getattr(model, "get_params", lambda: {})()
                })

            except Exception as e:
                print(f"[AutoML Error] Failed training {model_name}: {e}")

    else:  # Clustering
        for model_name, algo_name, model in candidates:
            start_time = time.time()
            try:
                cluster_labels = model.fit_predict(X_scaled)
                duration = round(time.time() - start_time, 3)

                n_clusters = len(np.unique(cluster_labels))
                if n_clusters > 1:
                    sil = float(silhouette_score(X_scaled, cluster_labels))
                    db_idx = float(davies_bouldin_score(X_scaled, cluster_labels))
                else:
                    sil = 0.0
                    db_idx = 0.0

                metrics = [
                    {"metric_name": "Silhouette Score", "metric_value": round(sil, 4), "dataset_split": "all"},
                    {"metric_name": "Davies-Bouldin Index", "metric_value": round(db_idx, 4), "dataset_split": "all"},
                    {"metric_name": "Cluster Count", "metric_value": float(n_clusters), "dataset_split": "all"}
                ]

                pipeline_obj = PipelineArtifact(
                    model=model,
                    feature_names=feats,
                    task_type=task_type,
                    target_encoder=None,
                    num_imputer=num_imp,
                    scaler=scaler,
                    cat_encoders=cat_encs
                )

                model_filename = f"model_exp{experiment_id}_{algo_name}_{int(time.time())}.joblib"
                model_disk_path = os.path.join(settings.TRAINED_MODELS_DIR, model_filename)
                joblib.dump(pipeline_obj, model_disk_path)

                models_info.append({
                    "model_name": model_name,
                    "algorithm": algo_name,
                    "model_path": model_disk_path,
                    "duration": duration,
                    "metrics": metrics,
                    "score_for_rank": sil,
                    "hyperparameters": getattr(model, "get_params", lambda: {})()
                })
            except Exception as e:
                print(f"[AutoML Error] Failed clustering {model_name}: {e}")

    if not models_info:
        raise HTTPException(status_code=500, detail="AutoML failed to train any candidate models. Please check dataset schema.")

    # Determine best model
    models_info.sort(key=lambda x: x["score_for_rank"], reverse=True)
    models_info[0]["is_best"] = True
    for m in models_info[1:]:
        m["is_best"] = False

    # Persist records in database
    if db is not None:
        def _sanitize_for_json(val):
            if isinstance(val, float):
                if math.isnan(val) or math.isinf(val):
                    return None
                return round(val, 6)
            elif isinstance(val, dict):
                return {k: _sanitize_for_json(v) for k, v in val.items()}
            elif isinstance(val, (list, tuple)):
                return [_sanitize_for_json(x) for x in val]
            elif isinstance(val, (str, int, bool)) or val is None:
                return val
            else:
                return str(val)

        for m in models_info:
            raw_hyper = m.get("hyperparameters", {})
            clean_hyperparams = _sanitize_for_json(raw_hyper) if isinstance(raw_hyper, dict) else {}

            trained_model_rec = TrainedModel(
                experiment_id=experiment_id,
                model_name=m["model_name"],
                algorithm=m["algorithm"],
                hyperparameters=clean_hyperparams,
                model_path=m["model_path"],
                is_best=m["is_best"],
                training_duration_seconds=m["duration"]
            )
            db.add(trained_model_rec)
            db.flush()

            m["id"] = trained_model_rec.id

            for metric in m["metrics"]:
                m_val = metric["metric_value"]
                if isinstance(m_val, float) and (math.isnan(m_val) or math.isinf(m_val)):
                    m_val = 0.0
                met_rec = ModelMetric(
                    model_id=trained_model_rec.id,
                    metric_name=metric["metric_name"],
                    metric_value=m_val,
                    dataset_split=metric["dataset_split"]
                )
                db.add(met_rec)

        db.commit()

    return models_info
