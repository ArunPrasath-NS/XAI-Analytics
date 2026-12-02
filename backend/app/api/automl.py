import math
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional, Any

from backend.app.core.database import get_db
from backend.app.api.auth import get_current_user
from backend.app.models.models import Dataset, MLExperiment, TrainedModel, ModelMetric, User
from backend.app.schemas.schemas import (
    AutoMLTrainRequest, MLExperimentResponse, TrainedModelResponse, ModelMetricResponse
)
from backend.app.services.dataset_service import load_dataset_dataframe
from backend.app.ml.automl_engine import train_automl_pipeline

def _sanitize_val(val: Any) -> Any:
    if isinstance(val, float):
        if math.isnan(val) or math.isinf(val):
            return None
        return val
    elif isinstance(val, dict):
        return {k: _sanitize_val(v) for k, v in val.items()}
    elif isinstance(val, (list, tuple)):
        return [_sanitize_val(x) for x in val]
    return val

router = APIRouter(prefix="/automl", tags=["Automated Machine Learning"])

@router.post("/train", response_model=MLExperimentResponse)
def train_automl(
    req: AutoMLTrainRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    dataset = db.query(Dataset).filter(Dataset.id == req.dataset_id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    df = load_dataset_dataframe(dataset)
    if len(df) < 5:
        raise HTTPException(status_code=400, detail="Dataset must have at least 5 rows to train machine learning models.")

    # Create Experiment Record
    exp = MLExperiment(
        project_id=req.project_id,
        dataset_id=dataset.id,
        user_id=current_user.id,
        name=req.name,
        task_type=req.task_type,
        target_column=req.target_column,
        feature_columns=req.feature_columns or [c for c in df.columns if c != req.target_column],
        status="running"
    )
    db.add(exp)
    db.commit()
    db.refresh(exp)

    try:
        models_info = train_automl_pipeline(
            df=df,
            experiment_id=exp.id,
            task_type=req.task_type,
            target_column=req.target_column,
            feature_columns=req.feature_columns,
            test_size=req.test_size,
            selected_algorithms=req.selected_algorithms,
            db=db
        )
        exp.status = "completed"
        db.commit()
    except Exception as e:
        exp.status = "failed"
        exp.error_message = str(e)
        db.commit()
        raise HTTPException(status_code=500, detail=f"AutoML training failed: {str(e)}")

    db.refresh(exp)
    return exp

@router.get("/experiments", response_model=List[MLExperimentResponse])
def list_experiments(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    exps = db.query(MLExperiment).filter(MLExperiment.user_id == current_user.id).order_by(MLExperiment.created_at.desc()).all()
    return exps

@router.get("/experiments/{experiment_id}", response_model=MLExperimentResponse)
def get_experiment_details(experiment_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    exp = db.query(MLExperiment).filter(MLExperiment.id == experiment_id, MLExperiment.user_id == current_user.id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found.")
    return exp

@router.get("/models/{model_id}", response_model=TrainedModelResponse)
def get_model_details(model_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    model = db.query(TrainedModel).join(MLExperiment).filter(
        TrainedModel.id == model_id, MLExperiment.user_id == current_user.id
    ).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found.")
    return model

@router.get("/compare")
def compare_models(experiment_id: Optional[int] = None, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = db.query(TrainedModel).join(MLExperiment).filter(MLExperiment.user_id == current_user.id)
    if experiment_id:
        query = query.filter(MLExperiment.id == experiment_id)
    models = query.order_by(TrainedModel.created_at.desc()).all()

    comparison_data = []
    for m in models:
        metric_dict = {}
        for met in m.metrics:
            val = met.metric_value
            if isinstance(val, float) and (math.isnan(val) or math.isinf(val)):
                val = 0.0
            metric_dict[met.metric_name] = val

        task_type = "classification"
        if m.experiment and m.experiment.task_type:
            task_type = m.experiment.task_type

        comparison_data.append({
            "model_id": m.id,
            "experiment_id": m.experiment_id,
            "model_name": m.model_name,
            "algorithm": m.algorithm,
            "is_best": bool(m.is_best),
            "duration_seconds": m.training_duration_seconds or 0.0,
            "task_type": task_type,
            "metrics": metric_dict,
            "hyperparameters": _sanitize_val(m.hyperparameters) or {}
        })

    return {"models": comparison_data}
