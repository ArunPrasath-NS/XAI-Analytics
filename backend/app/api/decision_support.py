from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from typing import Dict, Any, Optional

from backend.app.core.database import get_db
from backend.app.api.auth import get_current_user
from backend.app.models.models import TrainedModel, MLExperiment, Recommendation, User
from backend.app.schemas.schemas import DecisionSupportResponse
from backend.app.xai.xai_engine import compute_model_xai
from backend.app.analytics.decision_support import generate_decision_recommendations

router = APIRouter(prefix="/decision-support", tags=["Decision Support"])

@router.post("/{model_id}", response_model=DecisionSupportResponse)
def get_decision_support(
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
    xai_res = compute_model_xai(model_record=model, input_sample=input_sample, dataset=dataset, db=db)

    # Use first local feature contribution or global top features
    top_contribs = xai_res.local_contributions
    if not top_contribs:
        # Map global features into dummy contributions
        from backend.app.schemas.schemas import LocalFeatureContribution
        top_contribs = [
            LocalFeatureContribution(
                feature=g.feature,
                feature_value="Dataset mean",
                contribution=g.importance,
                sign="positive",
                description=f"Global importance: {g.importance}"
            )
            for g in xai_res.global_importance[:5]
        ]

    ds_response = generate_decision_recommendations(
        model_record=model,
        prediction_result="Elevated Condition" if model.experiment.task_type == "classification" else "Reference Estimate",
        probabilities={"Target": 0.85},
        top_features=top_contribs,
        task_type=model.experiment.task_type,
        input_data=input_sample or {},
        db=db
    )
    return ds_response

@router.get("/{model_id}/recommendations")
def list_recommendations(
    model_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    model = db.query(TrainedModel).join(MLExperiment).filter(
        TrainedModel.id == model_id, MLExperiment.user_id == current_user.id
    ).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found.")

    recs = db.query(Recommendation).filter(Recommendation.model_id == model_id).order_by(Recommendation.created_at.desc()).all()
    return recs
