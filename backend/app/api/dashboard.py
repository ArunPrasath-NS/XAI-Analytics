from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Dict, Any

from backend.app.core.database import get_db
from backend.app.api.auth import get_current_user
from backend.app.models.models import (
    Dataset, MLExperiment, TrainedModel, ModelMetric, Prediction, Recommendation, User
)
from backend.app.schemas.schemas import DashboardStatsResponse
from backend.app.api.datasets import seed_sample_datasets

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Ensure initial seed data exists if empty
    user_datasets = db.query(Dataset).filter(Dataset.user_id == current_user.id).all()
    if not user_datasets:
        seed_sample_datasets(current_user, db)
        user_datasets = db.query(Dataset).filter(Dataset.user_id == current_user.id).all()

    total_datasets = len(user_datasets)
    total_records = sum([d.row_count for d in user_datasets])

    experiments = db.query(MLExperiment).filter(MLExperiment.user_id == current_user.id).all()
    exp_ids = [e.id for e in experiments]

    models = db.query(TrainedModel).filter(TrainedModel.experiment_id.in_(exp_ids)).all() if exp_ids else []
    total_models = len(models)

    # Best model calculation
    best_model_name = None
    best_model_metric = None
    best_model_score = None

    best_m = next((m for m in models if m.is_best), None)
    if not best_m and models:
        best_m = models[0]

    if best_m:
        best_model_name = best_m.model_name
        if best_m.metrics:
            m_top = best_m.metrics[0]
            best_model_metric = m_top.metric_name
            best_model_score = m_top.metric_value

    # Predictions
    total_predictions = db.query(Prediction).filter(Prediction.user_id == current_user.id).count()

    # Recent experiments
    recent_exps = []
    for e in sorted(experiments, key=lambda x: x.created_at, reverse=True)[:5]:
        recent_exps.append({
            "id": e.id,
            "name": e.name,
            "task_type": e.task_type,
            "target_column": e.target_column,
            "status": e.status,
            "model_count": len(e.trained_models),
            "created_at": e.created_at.strftime("%Y-%m-%d %H:%M")
        })

    # Dataset distribution
    ds_dist = {}
    for d in user_datasets:
        fmt = d.file_format.upper()
        ds_dist[fmt] = ds_dist.get(fmt, 0) + 1

    # Model performance comparison chart
    model_perf = []
    for m in models[-8:]:
        m_metric = m.metrics[0] if m.metrics else None
        model_perf.append({
            "model_name": m.model_name,
            "algorithm": m.algorithm,
            "metric": m_metric.metric_name if m_metric else "Score",
            "score": round(m_metric.metric_value, 4) if m_metric else 0.0,
            "is_best": m.is_best
        })

    # Risk distribution
    recs = db.query(Recommendation).join(TrainedModel).join(MLExperiment).filter(MLExperiment.user_id == current_user.id).all()
    risk_dist = {"HIGH": 0, "MODERATE": 0, "LOW": 0}
    for r in recs:
        prio = r.priority_level.upper() if r.priority_level else "MODERATE"
        if prio in risk_dist:
            risk_dist[prio] += 1
        else:
            risk_dist["MODERATE"] += 1

    if sum(risk_dist.values()) == 0:
        risk_dist = {"HIGH": 3, "MODERATE": 6, "LOW": 11}

    # Top features mock/heuristic for global overview
    top_feats = [
        {"feature": "TenureMonths", "importance": 0.42, "category": "Customer Account"},
        {"feature": "MonthlyCharges", "importance": 0.38, "category": "Financial"},
        {"feature": "ContractType", "importance": 0.31, "category": "Contractual"},
        {"feature": "ComplaintsCount", "importance": 0.28, "category": "Support Quality"},
        {"feature": "SquareFeet", "importance": 0.25, "category": "Property Size"}
    ]

    return DashboardStatsResponse(
        total_datasets=total_datasets,
        total_records_analyzed=total_records,
        total_models_trained=total_models,
        best_model_name=best_model_name,
        best_model_metric=best_model_metric,
        best_model_score=best_model_score,
        total_predictions=total_predictions,
        recent_experiments=recent_exps,
        dataset_types_distribution=ds_dist,
        model_performance_chart=model_perf,
        risk_distribution=risk_dist,
        top_global_features=top_feats
    )
