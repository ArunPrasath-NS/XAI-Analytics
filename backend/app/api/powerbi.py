import os
import json
import time
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
from urllib.parse import urlencode
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from sqlalchemy import text

from backend.app.core.database import get_db, engine
from backend.app.core.config import settings
from backend.app.core.security import create_access_token, decode_access_token
from backend.app.api.auth import get_current_user, oauth2_scheme
from backend.app.models.models import (
    Dataset, TrainedModel, MLExperiment, Prediction, XAIExplanation, User, PowerBIFeatureImportance
)
from backend.app.services.dataset_service import load_dataset_dataframe
from backend.app.schemas.schemas import PowerBIEmbedConfigRequest, PowerBIEmbedConfigResponse

router = APIRouter(prefix="/powerbi", tags=["Power BI Integration"])

# In-memory user embed configuration store (per user)
_user_embed_configs: Dict[int, Dict[str, Any]] = {}

def get_dataset_feed_user(
    dataset_id: int,
    access_token: Optional[str] = Query(None),
    bearer_token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> User:
    if bearer_token:
        return get_current_user(token=bearer_token, db=db)

    payload = decode_access_token(access_token) if access_token else None
    expected_scope = f"powerbi:dataset:{dataset_id}"
    if not payload or payload.get("scope") != expected_scope:
        raise HTTPException(
            status_code=401,
            detail="A valid dataset feed token is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("user_id")
    user = db.query(User).filter(User.id == user_id).first() if user_id else None
    if not user:
        raise HTTPException(status_code=401, detail="Dataset feed token is no longer valid.")
    return user

def create_dataset_feed_url(request: Request, dataset_id: int, user: User) -> str:
    token = create_access_token(
        data={
            "sub": user.username,
            "user_id": user.id,
            "scope": f"powerbi:dataset:{dataset_id}",
        },
        expires_delta=timedelta(days=30),
    )
    endpoint = request.url_for("get_dataset_powerbi_feed", dataset_id=dataset_id)
    return f"{endpoint}?{urlencode({'access_token': token})}"

@router.get("/feed/datasets/{dataset_id}")
def get_dataset_powerbi_feed(
    dataset_id: int,
    limit: Optional[int] = Query(None, description="Max rows to return for Power BI"),
    current_user: User = Depends(get_dataset_feed_user),
    db: Session = Depends(get_db)
):
    """
    Direct REST feed for Power BI 'Get Data -> From Web'.
    Returns flat, clean JSON records with column type hints for automated schema mapping.
    """
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    df = load_dataset_dataframe(dataset)
    if limit and limit > 0:
        df = df.head(limit)

    # Sanitize NaN/Inf for Power BI JSON consumption
    df = df.where(df.notnull(), None)
    records = df.to_dict(orient="records")

    return {
        "dataset_id": dataset.id,
        "dataset_name": dataset.name,
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "columns": list(df.columns),
        "generated_at": datetime.utcnow().isoformat(),
        "data": records
    }

@router.get("/feed/models")
def get_models_powerbi_feed(
    experiment_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Feeds trained models leaderboard, accuracy, F1-score, RMSE, and hyperparameters to Power BI.
    """
    query = db.query(TrainedModel).join(MLExperiment).filter(MLExperiment.user_id == current_user.id)
    if experiment_id:
        query = query.filter(MLExperiment.id == experiment_id)
    models = query.order_by(TrainedModel.created_at.desc()).all()

    feed_records = []
    for m in models:
        row = {
            "model_id": m.id,
            "experiment_id": m.experiment_id,
            "model_name": m.model_name,
            "algorithm": m.algorithm,
            "is_best": bool(m.is_best),
            "training_duration_seconds": m.training_duration_seconds or 0.0,
            "task_type": m.experiment.task_type if m.experiment else "classification",
            "created_at": m.created_at.isoformat() if m.created_at else None
        }
        # Flatten metrics as top-level columns for Power BI tabular models
        for met in m.metrics:
            val = met.metric_value
            if val is not None and not (isinstance(val, float) and (val != val)):
                clean_col = f"Metric_{met.metric_name.replace(' ', '_').replace('-', '_')}"
                row[clean_col] = val

        feed_records.append(row)

    return {
        "report": "Trained Models Benchmark Feed",
        "total_models": len(feed_records),
        "generated_at": datetime.utcnow().isoformat(),
        "data": feed_records
    }

@router.get("/feed/xai/{model_id}")
def get_xai_powerbi_feed(
    model_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Feeds feature importances and SHAP global attribution rankings to Power BI bar & tornado charts.
    """
    model = db.query(TrainedModel).join(MLExperiment).filter(
        TrainedModel.id == model_id, MLExperiment.user_id == current_user.id
    ).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found.")

    xai_rec = db.query(XAIExplanation).filter(XAIExplanation.model_id == model_id).order_by(XAIExplanation.created_at.desc()).first()
    
    importance_records = []
    if xai_rec and xai_rec.feature_importance:
        fi_dict = xai_rec.feature_importance
        for rank, (feat, score) in enumerate(sorted(fi_dict.items(), key=lambda x: abs(x[1]) if isinstance(x[1], (int, float)) else 0, reverse=True), start=1):
            importance_records.append({
                "model_id": model_id,
                "model_name": model.model_name,
                "algorithm": model.algorithm,
                "feature_rank": rank,
                "feature_name": feat,
                "importance_score": round(float(score), 4) if isinstance(score, (int, float)) else 0.0,
                "absolute_importance": round(abs(float(score)), 4) if isinstance(score, (int, float)) else 0.0
            })

    return {
        "model_id": model.id,
        "model_name": model.model_name,
        "algorithm": model.algorithm,
        "feature_count": len(importance_records),
        "data": importance_records
    }

@router.get("/feed/predictions/{model_id}")
def get_predictions_powerbi_feed(
    model_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Feeds model predictions, input features, and confidence scores for Power BI operational dashboards.
    """
    model = db.query(TrainedModel).join(MLExperiment).filter(
        TrainedModel.id == model_id, MLExperiment.user_id == current_user.id
    ).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found.")

    preds = db.query(Prediction).filter(Prediction.model_id == model_id).order_by(Prediction.created_at.desc()).all()
    
    rows = []
    for p in preds:
        rec = {
            "prediction_id": p.id,
            "model_id": p.model_id,
            "predicted_label": str(p.predicted_value),
            "confidence_score": p.prediction_probability,
            "risk_level": "HIGH" if (p.prediction_probability or 0) > 0.65 else ("MODERATE" if (p.prediction_probability or 0) > 0.35 else "LOW"),
            "created_at": p.created_at.isoformat() if p.created_at else None
        }
        if p.input_data and isinstance(p.input_data, dict):
            for k, v in p.input_data.items():
                rec[f"Feature_{k}"] = v
        rows.append(rec)

    return {
        "model_id": model_id,
        "total_predictions": len(rows),
        "data": rows
    }

@router.get("/pbids/{dataset_id}")
def download_powerbi_pbids(
    dataset_id: int,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Generates and returns an official Power BI Data Source (.pbids) file.
    Double-clicking this file opens Power BI Desktop and connects to the active dataset directly.
    """
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    api_url = create_dataset_feed_url(request, dataset.id, current_user)

    pbids_content = {
        "version": "0.1",
        "connections": [
            {
                "details": {
                    "protocol": "http",
                    "address": {
                        "url": api_url
                    },
                    "authentication": None,
                    "query": None
                },
                "options": {},
                "mode": None
            }
        ]
    }

    content_str = json.dumps(pbids_content, indent=2)
    filename = f"XAI_Dataset_{dataset.id}_{dataset.name.replace(' ', '_')}.pbids"

    return Response(
        content=content_str,
        media_type="application/json",
        headers={
            "Content-Disposition": f"attachment; filename={filename}"
        }
    )

@router.get("/m-query/{dataset_id}")
def get_powerquery_m_code(
    dataset_id: int,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Returns copy-paste Power Query M code for the Power BI Desktop Advanced Editor.
    """
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    api_url = create_dataset_feed_url(request, dataset.id, current_user)
    
    m_code = f"""// Power Query M script for XAI Analytics Platform
// Paste this code into Power BI Desktop -> Advanced Editor
let
    Source = Json.Document(Web.Contents("{api_url}")),
    DataList = Source[data],
    TableConversion = Table.FromList(DataList, Splitter.SplitByNothing(), null, null, ExtraValues.Error),
    ExpandedColumns = Table.ExpandRecordColumn(TableConversion, "Column1", Record.FieldNames(TableConversion{{0}}[Column1]))
in
    ExpandedColumns"""

    return {
        "dataset_id": dataset.id,
        "dataset_name": dataset.name,
        "api_url": api_url,
        "m_code": m_code,
        "python_script": f"""# Power BI Desktop Python Script Data Connector
import pandas as pd
import requests

url = "{api_url}"
response = requests.get(url).json()
df = pd.DataFrame(response['data'])
"""
    }

@router.get("/embed-config", response_model=PowerBIEmbedConfigResponse)
def get_embed_config(current_user: User = Depends(get_current_user)):
    """
    Retrieves the customized Power BI Report Embed URL and layout settings for the active user.
    """
    config = _user_embed_configs.get(current_user.id)
    if not config:
        # Default sample embed report (Public Power BI interactive demo showcase)
        config = {
            "embed_url": "https://app.powerbi.com/view?r=eyJrIjoiOGZkNGVhNzQtNzIxZS00ZGY2LTg2ZjYtNzE2MGMxYWIzMDExIiwidCI6IjNlZjI2ODIzLTBkNjUtNDcxZS1iMDM5LTYxMTZlY2Y4Yzg1YiIsImMiOjN9",
            "report_name": "Executive Analytics & Performance Insights",
            "page_name": "Executive Summary",
            "width_percent": 100,
            "height_px": 750,
            "updated_at": datetime.utcnow()
        }
        _user_embed_configs[current_user.id] = config

    return config

@router.post("/embed-config", response_model=PowerBIEmbedConfigResponse)
def save_embed_config(
    req: PowerBIEmbedConfigRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Saves a customized Power BI embed URL, report name, and dimensions.
    """
    config = {
        "embed_url": req.embed_url.strip(),
        "report_name": req.report_name or "Custom Power BI Report",
        "page_name": req.page_name,
        "width_percent": req.width_percent or 100,
        "height_px": req.height_px or 750,
        "updated_at": datetime.utcnow()
    }
    _user_embed_configs[current_user.id] = config
    return config


# ==============================================================================
# DIRECT SQL INTEGRATION FOR POWER BI
# ==============================================================================

class SQLPreviewRequest(BaseModel):
    query_type: Optional[str] = "leaderboard"
    custom_sql: Optional[str] = None
    limit: Optional[int] = 50


def ensure_powerbi_views_and_tables(db: Session):
    """Ensures SQL views and flattened feature importance tables exist."""
    try:
        drop_views = """
        DROP VIEW IF EXISTS vw_powerbi_model_leaderboard;
        DROP VIEW IF EXISTS vw_powerbi_predictions_monitoring;
        DROP VIEW IF EXISTS vw_powerbi_prescriptive_decisions;
        DROP VIEW IF EXISTS vw_powerbi_dataset_inventory;
        """
        for s in drop_views.strip().split(";"):
            if s.strip():
                try:
                    db.execute(text(s.strip()))
                except Exception:
                    pass

        views_sql = """
        CREATE VIEW vw_powerbi_model_leaderboard AS
        SELECT 
            m.id AS model_id,
            e.id AS experiment_id,
            e.name AS experiment_name,
            e.task_type,
            d.name AS dataset_name,
            m.model_name,
            m.algorithm,
            m.is_best,
            ROUND(m.training_duration_seconds, 3) AS training_duration_seconds,
            ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%accuracy%' THEN met.metric_value END), 4) AS accuracy,
            ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%precision%' THEN met.metric_value END), 4) AS precision_score,
            ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%recall%' THEN met.metric_value END), 4) AS recall_score,
            ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%f1%' THEN met.metric_value END), 4) AS f1_score,
            ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%roc%' THEN met.metric_value END), 4) AS roc_auc,
            ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%mae%' THEN met.metric_value END), 4) AS mae,
            ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%rmse%' THEN met.metric_value END), 4) AS rmse,
            ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%r2%' THEN met.metric_value END), 4) AS r2_score,
            ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%silhouette%' THEN met.metric_value END), 4) AS silhouette_score,
            m.created_at
        FROM trained_models m
        JOIN ml_experiments e ON m.experiment_id = e.id
        LEFT JOIN datasets d ON e.dataset_id = d.id
        LEFT JOIN model_metrics met ON m.id = met.model_id
        GROUP BY m.id, e.id, e.name, e.task_type, d.name, m.model_name, m.algorithm, m.is_best, m.training_duration_seconds, m.created_at;

        CREATE VIEW vw_powerbi_predictions_monitoring AS
        SELECT 
            p.id AS prediction_id,
            p.model_id,
            m.model_name,
            m.algorithm,
            e.task_type,
            p.user_id,
            ROUND(p.confidence_score, 4) AS confidence_score,
            CASE 
                WHEN p.confidence_score >= 0.70 THEN 'HIGH_CONFIDENCE'
                WHEN p.confidence_score >= 0.40 THEN 'MODERATE_CONFIDENCE'
                ELSE 'LOW_CONFIDENCE'
            END AS confidence_tier,
            CASE 
                WHEN p.confidence_score >= 0.65 THEN 'HIGH_RISK'
                WHEN p.confidence_score >= 0.35 THEN 'MODERATE_RISK'
                ELSE 'LOW_RISK'
            END AS risk_tier,
            p.created_at
        FROM predictions p
        JOIN trained_models m ON p.model_id = m.id
        JOIN ml_experiments e ON m.experiment_id = e.id;

        CREATE VIEW vw_powerbi_prescriptive_decisions AS
        SELECT 
            r.id AS recommendation_id,
            r.model_id,
            m.model_name,
            r.prediction_id,
            r.title,
            r.category,
            r.priority_level,
            r.risk_level,
            r.decision_summary,
            r.created_at
        FROM recommendations r
        JOIN trained_models m ON r.model_id = m.id;

        CREATE VIEW vw_powerbi_dataset_inventory AS
        SELECT 
            d.id AS dataset_id,
            d.user_id,
            d.name AS dataset_name,
            d.row_count,
            d.column_count,
            d.file_format,
            d.is_preprocessed,
            COUNT(c.id) AS registered_columns,
            d.created_at
        FROM datasets d
        LEFT JOIN dataset_columns c ON d.id = c.dataset_id
        GROUP BY d.id, d.user_id, d.name, d.row_count, d.column_count, d.file_format, d.is_preprocessed, d.created_at;
        """
        for stmt in views_sql.strip().split(";"):
            clean = stmt.strip()
            if clean:
                db.execute(text(clean))
        db.commit()
    except Exception as e:
        db.rollback()
        print(f"[Power BI View Notice] {e}")

    try:
        if db.query(PowerBIFeatureImportance).count() == 0:
            sync_shap_features_to_sql(db)
    except Exception as e:
        print(f"[Power BI Sync Notice] {e}")


def sync_shap_features_to_sql(db: Session) -> int:
    """Syncs JSON-based SHAP feature importances into flat SQL table."""
    exps = db.query(XAIExplanation).all()
    inserted = 0
    for exp in exps:
        data = exp.explanation_data
        if isinstance(data, str):
            try:
                data = json.loads(data)
            except Exception:
                continue
        if not isinstance(data, dict):
            continue
        gi = data.get("global_importance") or []
        model = db.query(TrainedModel).filter(TrainedModel.id == exp.model_id).first()
        model_name = model.model_name if model else f"Model_{exp.model_id}"
        algo = model.algorithm if model else "Unknown"

        existing = db.query(PowerBIFeatureImportance).filter(PowerBIFeatureImportance.model_id == exp.model_id).count()
        if existing == 0:
            for rank, item in enumerate(gi, 1):
                feat = item.get("feature") or item.get("feature_name") or "feature"
                imp = float(item.get("importance") or item.get("mean_abs_shap") or 0.0)
                mean_abs = float(item.get("mean_abs_shap") or abs(imp))
                direction = item.get("impact_direction") or ("positive" if imp >= 0 else "negative")
                rec = PowerBIFeatureImportance(
                    model_id=exp.model_id,
                    model_name=model_name,
                    algorithm=algo,
                    feature_name=feat,
                    importance_score=imp,
                    mean_abs_shap=mean_abs,
                    impact_direction=direction,
                    feature_rank=rank
                )
                db.add(rec)
                inserted += 1
    db.commit()
    return inserted


@router.get("/sql/connection-info")
def get_sql_connection_info(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Returns connection credentials and instructions for Power BI Desktop SQL connectors.
    """
    ensure_powerbi_views_and_tables(db)
    dialect = engine.dialect.name
    db_path = settings.DATABASE_URL.replace("sqlite:///", "") if dialect == "sqlite" else ""
    abs_db_path = os.path.abspath(db_path) if db_path else ""

    return {
        "engine": dialect,
        "is_sqlite": dialect == "sqlite",
        "is_postgresql": dialect == "postgresql",
        "host": "127.0.0.1",
        "port": 5432 if dialect == "postgresql" else None,
        "database_name": "xai_analytics" if dialect == "postgresql" else "xai_platform.db",
        "sqlite_absolute_path": abs_db_path,
        "recommended_connectors": [
            {
                "name": "PostgreSQL Database",
                "availability": "Native Power BI Connector",
                "instructions": "Open Power BI -> Get Data -> PostgreSQL database. Enter Server (127.0.0.1:5432) and Database (xai_analytics), then choose DirectQuery or Import."
            },
            {
                "name": "ODBC (SQLite3 / PostgreSQL)",
                "availability": "Native Power BI Connector",
                "instructions": "Open Power BI -> Get Data -> ODBC. Select 'SQLite3 Datasource' or paste connection string: Driver={SQLite3 ODBC Driver};Database=" + abs_db_path + ";"
            },
            {
                "name": "Power BI Direct SQL Query",
                "availability": "Advanced Query Option",
                "instructions": "In the Get Data dialog, expand 'Advanced options' and paste any of the generated SQL queries below to load transformed results directly into visuals."
            }
        ]
    }


@router.get("/sql/queries")
def get_powerbi_sql_queries(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Returns pre-crafted SQL queries for Power BI Desktop with recommended visual types and field mappings.
    """
    ensure_powerbi_views_and_tables(db)

    queries = {
        "leaderboard": {
            "title": "AutoML Model Leaderboard & Accuracy Comparison",
            "recommended_visual": "Clustered Column Chart / Grouped Bar Chart",
            "visual_icon": "BarChart3",
            "field_mapping": {
                "x_axis": "model_name",
                "y_axis": "f1_score (or accuracy)",
                "legend": "algorithm",
                "tooltips": ["accuracy", "precision_score", "recall_score", "training_duration_seconds"]
            },
            "description": "Visualizes comparative model performance across all trained algorithms (Random Forest, XGBoost, etc.) to immediately highlight the top-performing model.",
            "sql": """SELECT 
    model_id,
    experiment_name,
    model_name,
    algorithm,
    is_best,
    accuracy,
    precision_score,
    recall_score,
    f1_score,
    roc_auc,
    training_duration_seconds
FROM vw_powerbi_model_leaderboard
ORDER BY f1_score DESC;"""
        },
        "shap_features": {
            "title": "SHAP Global Feature Importance (Tornado Chart)",
            "recommended_visual": "Horizontal Clustered Bar Chart / Tornado Chart",
            "visual_icon": "Sliders",
            "field_mapping": {
                "y_axis": "feature_name",
                "x_axis": "mean_abs_shap (or importance_score)",
                "legend": "impact_direction",
                "tooltips": ["feature_rank", "algorithm", "model_name"]
            },
            "description": "Visualizes the global feature importance rankings synthesized from SHAP values to explain which drivers contribute most to the predictions.",
            "sql": """SELECT 
    model_name,
    algorithm,
    feature_name,
    mean_abs_shap,
    importance_score,
    impact_direction,
    feature_rank
FROM powerbi_shap_feature_importance
ORDER BY feature_rank ASC
LIMIT 20;"""
        },
        "predictions": {
            "title": "Predictions Confidence & Risk Assessment",
            "recommended_visual": "Donut Chart & Scatter Plot / Histogram",
            "visual_icon": "PieChart",
            "field_mapping": {
                "legend": "risk_tier (HIGH_RISK, MODERATE_RISK, LOW_RISK)",
                "values": "Count of prediction_id",
                "detail_x": "confidence_score",
                "tooltips": ["model_name", "confidence_tier"]
            },
            "description": "Segments model inference predictions by risk exposure and prediction probability distributions for operational monitoring.",
            "sql": """SELECT 
    prediction_id,
    model_name,
    algorithm,
    confidence_score,
    confidence_tier,
    risk_tier,
    created_at
FROM vw_powerbi_predictions_monitoring
ORDER BY created_at DESC;"""
        },
        "prescriptive_decisions": {
            "title": "Prescriptive Decision Support Matrix",
            "recommended_visual": "Matrix / Table Visual with Conditional Formatting",
            "visual_icon": "Sparkles",
            "field_mapping": {
                "rows": "priority_level (HIGH, MEDIUM, LOW)",
                "columns": "category",
                "values": "decision_summary",
                "tooltips": ["model_name", "risk_level"]
            },
            "description": "Surfaces actionable governance recommendations, prioritizing operational actions derived from explainable AI insights.",
            "sql": """SELECT 
    recommendation_id,
    model_name,
    title,
    category,
    priority_level,
    risk_level,
    decision_summary,
    created_at
FROM vw_powerbi_prescriptive_decisions
ORDER BY created_at DESC;"""
        },
        "dataset_inventory": {
            "title": "Dataset Inventory & Schema Profiling",
            "recommended_visual": "Multi-Row Card & Table Visual",
            "visual_icon": "Database",
            "field_mapping": {
                "fields": ["dataset_name", "row_count", "column_count", "file_format", "is_preprocessed", "registered_columns"]
            },
            "description": "Summary metadata of all uploaded and preprocessed analytical datasets available for reporting.",
            "sql": """SELECT 
    dataset_id,
    dataset_name,
    row_count,
    column_count,
    file_format,
    is_preprocessed,
    registered_columns,
    created_at
FROM vw_powerbi_dataset_inventory;"""
        }
    }

    return {"queries": queries}


@router.post("/sql/preview")
def preview_sql_query(
    req: SQLPreviewRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Executes a SQL query safely and returns tabular data with column types and timing for instant preview.
    """
    ensure_powerbi_views_and_tables(db)

    # Resolve SQL statement
    sql_to_run = ""
    if req.custom_sql and req.custom_sql.strip():
        sql_to_run = req.custom_sql.strip()
    else:
        q_map = {
            "leaderboard": "SELECT model_id, experiment_name, model_name, algorithm, is_best, accuracy, precision_score, recall_score, f1_score, roc_auc, training_duration_seconds FROM vw_powerbi_model_leaderboard ORDER BY f1_score DESC;",
            "shap_features": "SELECT model_name, algorithm, feature_name, mean_abs_shap, importance_score, impact_direction, feature_rank FROM powerbi_shap_feature_importance ORDER BY feature_rank ASC;",
            "predictions": "SELECT prediction_id, model_name, algorithm, confidence_score, confidence_tier, risk_tier, created_at FROM vw_powerbi_predictions_monitoring ORDER BY created_at DESC;",
            "prescriptive_decisions": "SELECT recommendation_id, model_name, title, category, priority_level, risk_level, decision_summary, created_at FROM vw_powerbi_prescriptive_decisions ORDER BY created_at DESC;",
            "dataset_inventory": "SELECT dataset_id, dataset_name, row_count, column_count, file_format, is_preprocessed, registered_columns, created_at FROM vw_powerbi_dataset_inventory;"
        }
        sql_to_run = q_map.get(req.query_type or "leaderboard", q_map["leaderboard"])

    # Basic safety check: only read-only statements
    lower_sql = sql_to_run.lower().strip()
    if not (lower_sql.startswith("select") or lower_sql.startswith("with")):
        raise HTTPException(status_code=400, detail="Only SELECT and WITH read-only queries are permitted.")

    # Apply limit if not present
    if "limit" not in lower_sql:
        sql_to_run = f"{sql_to_run.rstrip(';')} LIMIT {req.limit or 50};"

    start_t = time.time()
    try:
        result = db.execute(text(sql_to_run))
        columns = list(result.keys())
        raw_rows = result.fetchall()
        
        rows = []
        for r in raw_rows:
            row_dict = {}
            for col, val in zip(columns, r):
                if isinstance(val, datetime):
                    row_dict[col] = val.isoformat()
                else:
                    row_dict[col] = val
            rows.append(row_dict)

        dur_ms = round((time.time() - start_t) * 1000, 2)
        return {
            "status": "success",
            "columns": columns,
            "rows": rows,
            "row_count": len(rows),
            "execution_time_ms": dur_ms,
            "sql_executed": sql_to_run
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"SQL Query Execution Error: {str(e)}")


@router.post("/sql/sync")
def trigger_sql_sync(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Manually triggers re-sync of views and flattened SHAP tables for Power BI.
    """
    ensure_powerbi_views_and_tables(db)
    count = sync_shap_features_to_sql(db)
    return {
        "status": "success",
        "message": f"Successfully synchronized SQL views and synced {count} SHAP feature importance records.",
        "timestamp": datetime.utcnow().isoformat()
    }


@router.get("/sql/download-views")
def download_powerbi_sql_script(
    current_user: User = Depends(get_current_user)
):
    """
    Downloads the full DDL script for Power BI SQL views (powerbi_views.sql).
    """
    candidates = [
        os.path.join(os.path.dirname(settings.BASE_DIR), "database", "powerbi_views.sql"),
        os.path.join(settings.BASE_DIR, "database", "powerbi_views.sql"),
        os.path.join(os.getcwd(), "database", "powerbi_views.sql")
    ]
    sql_path = next((p for p in candidates if os.path.exists(p)), None)
    if not sql_path:
        raise HTTPException(status_code=404, detail="powerbi_views.sql not found.")

    with open(sql_path, "r", encoding="utf-8") as f:
        content = f.read()

    return Response(
        content=content,
        media_type="text/plain",
        headers={
            "Content-Disposition": "attachment; filename=powerbi_views.sql"
        }
    )


@router.get("/dashboard-data")
def get_powerbi_dashboard_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Returns complete, multi-page data tailored for the native Power BI Interactive Canvas.
    """
    ensure_powerbi_views_and_tables(db)

    # 1. Models & Leaderboard
    models_res = db.execute(text("""
        SELECT model_id, experiment_name, model_name, algorithm, is_best, 
               accuracy, precision_score, recall_score, f1_score, roc_auc, 
               training_duration_seconds, created_at
        FROM vw_powerbi_model_leaderboard
        ORDER BY f1_score DESC
        LIMIT 15;
    """)).fetchall()

    leaderboard = []
    best_acc = 0.0
    best_f1 = 0.0
    best_model_name = "N/A"
    for r in models_res:
        acc = float(r.accuracy) if r.accuracy is not None else 0.0
        f1 = float(r.f1_score) if r.f1_score is not None else 0.0
        if acc > best_acc:
            best_acc = acc
            best_model_name = r.model_name
        if f1 > best_f1:
            best_f1 = f1
        leaderboard.append({
            "model_id": r.model_id,
            "experiment_name": r.experiment_name,
            "model_name": r.model_name,
            "algorithm": r.algorithm,
            "is_best": bool(r.is_best),
            "accuracy": round(acc, 4),
            "precision_score": round(float(r.precision_score or 0.0), 4),
            "recall_score": round(float(r.recall_score or 0.0), 4),
            "f1_score": round(f1, 4),
            "roc_auc": round(float(r.roc_auc or 0.0), 4),
            "training_duration_seconds": round(float(r.training_duration_seconds or 0.0), 3)
        })

    # 2. SHAP Features
    shap_res = db.execute(text("""
        SELECT model_name, algorithm, feature_name, mean_abs_shap, importance_score, impact_direction, feature_rank
        FROM powerbi_shap_feature_importance
        ORDER BY feature_rank ASC
        LIMIT 15;
    """)).fetchall()
    shap_features = [
        {
            "model_name": r.model_name,
            "algorithm": r.algorithm,
            "feature_name": r.feature_name,
            "mean_abs_shap": round(float(r.mean_abs_shap or 0.0), 4),
            "importance_score": round(float(r.importance_score or 0.0), 4),
            "impact_direction": r.impact_direction or "positive",
            "feature_rank": r.feature_rank
        }
        for r in shap_res
    ]

    # 3. Predictions & Risk
    pred_res = db.execute(text("""
        SELECT prediction_id, model_name, algorithm, confidence_score, confidence_tier, risk_tier, created_at
        FROM vw_powerbi_predictions_monitoring
        ORDER BY created_at DESC
        LIMIT 50;
    """)).fetchall()
    predictions = []
    risk_counts = {"HIGH_RISK": 0, "MODERATE_RISK": 0, "LOW_RISK": 0}
    for r in pred_res:
        t = r.risk_tier or "LOW_RISK"
        risk_counts[t] = risk_counts.get(t, 0) + 1
        predictions.append({
            "prediction_id": r.prediction_id,
            "model_name": r.model_name,
            "algorithm": r.algorithm,
            "confidence_score": round(float(r.confidence_score or 0.0), 4),
            "confidence_tier": r.confidence_tier,
            "risk_tier": t,
            "created_at": r.created_at.isoformat() if hasattr(r.created_at, "isoformat") else (str(r.created_at) if r.created_at else None)
        })

    # 4. Decisions
    dec_res = db.execute(text("""
        SELECT recommendation_id, model_name, title, category, priority_level, risk_level, decision_summary, created_at
        FROM vw_powerbi_prescriptive_decisions
        ORDER BY created_at DESC
        LIMIT 10;
    """)).fetchall()
    decisions = [
        {
            "recommendation_id": r.recommendation_id,
            "model_name": r.model_name,
            "title": r.title,
            "category": r.category,
            "priority_level": r.priority_level,
            "risk_level": r.risk_level,
            "decision_summary": r.decision_summary
        }
        for r in dec_res
    ]

    # 5. Datasets
    ds_res = db.execute(text("""
        SELECT dataset_id, dataset_name, row_count, column_count, file_format, is_preprocessed, registered_columns
        FROM vw_powerbi_dataset_inventory
        LIMIT 10;
    """)).fetchall()
    datasets_list = [
        {
            "dataset_id": r.dataset_id,
            "dataset_name": r.dataset_name,
            "row_count": r.row_count,
            "column_count": r.column_count,
            "file_format": r.file_format,
            "is_preprocessed": bool(r.is_preprocessed)
        }
        for r in ds_res
    ]

    total_preds = len(predictions)
    high_risk_count = risk_counts.get("HIGH_RISK", 0)
    high_risk_pct = round((high_risk_count / total_preds * 100) if total_preds > 0 else 0.0, 1)

    return {
        "kpis": {
            "best_model_name": best_model_name,
            "best_accuracy": round(best_acc, 4),
            "best_f1_score": round(best_f1, 4),
            "total_models": len(leaderboard),
            "total_datasets": len(datasets_list),
            "total_predictions": total_preds,
            "high_risk_percentage": high_risk_pct
        },
        "leaderboard": leaderboard,
        "shap_features": shap_features,
        "predictions": predictions,
        "risk_distribution": [
            {"name": "High Risk", "value": risk_counts.get("HIGH_RISK", 0), "color": "#EF4444"},
            {"name": "Moderate Risk", "value": risk_counts.get("MODERATE_RISK", 0), "color": "#F59E0B"},
            {"name": "Low Risk", "value": risk_counts.get("LOW_RISK", 0), "color": "#10B981"}
        ],
        "decisions": decisions,
        "datasets": datasets_list
    }


