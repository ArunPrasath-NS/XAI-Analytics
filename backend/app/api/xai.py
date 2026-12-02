from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from typing import Dict, Any, Optional

from backend.app.core.database import get_db
from backend.app.api.auth import get_current_user
from backend.app.models.models import TrainedModel, MLExperiment, User
from backend.app.schemas.schemas import XAIResponse
from backend.app.xai.xai_engine import compute_model_xai

router = APIRouter(prefix="/xai", tags=["Explainable AI"])

@router.post("/shap/{model_id}", response_model=XAIResponse)
def get_shap_explanation(
    model_id: int,
    input_sample: Optional[Dict[str, Any]] = Body(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    model = db.query(TrainedModel).join(MLExperiment).filter(
        TrainedModel.id == model_id, MLExperiment.user_id == current_user.id
    ).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found.")

    dataset = model.experiment.dataset if model.experiment else None
    response = compute_model_xai(model_record=model, input_sample=input_sample, dataset=dataset, db=db)
    return response

@router.post("/lime/{model_id}")
def get_lime_explanation(
    model_id: int,
    input_sample: Dict[str, Any] = Body(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    model = db.query(TrainedModel).join(MLExperiment).filter(
        TrainedModel.id == model_id, MLExperiment.user_id == current_user.id
    ).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found.")

    dataset = model.experiment.dataset if model.experiment else None
    response = compute_model_xai(model_record=model, input_sample=input_sample, dataset=dataset, db=db)
    return {
        "model_id": model.id,
        "lime_explanation": response.lime_explanation,
        "local_contributions": response.local_contributions,
        "natural_language_explanation": response.natural_language_explanation
    }
