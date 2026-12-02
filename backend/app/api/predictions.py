import os
import joblib
import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from backend.app.core.database import get_db
from backend.app.api.auth import get_current_user
from backend.app.models.models import TrainedModel, MLExperiment, Prediction, User
from backend.app.schemas.schemas import PredictionRequest, PredictionResponse
from backend.app.ml.automl_engine import PipelineArtifact
from backend.app.xai.xai_engine import compute_model_xai
from backend.app.analytics.decision_support import generate_decision_recommendations

router = APIRouter(prefix="/predictions", tags=["Predictions"])

@router.post("/{model_id}", response_model=PredictionResponse)
def make_prediction(
    model_id: int,
    req: PredictionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    model_rec = db.query(TrainedModel).join(MLExperiment).filter(
        TrainedModel.id == model_id, MLExperiment.user_id == current_user.id
    ).first()
    if not model_rec:
        raise HTTPException(status_code=404, detail="Model not found.")

    from backend.app.core.database import resolve_backend_path
    resolved_model_path = resolve_backend_path(model_rec.model_path)
    if not resolved_model_path or not os.path.exists(resolved_model_path):
        raise HTTPException(status_code=404, detail="Trained model artifact missing from disk.")

    pipeline: PipelineArtifact = joblib.load(resolved_model_path)
    feats = pipeline.feature_names
    task_type = pipeline.task_type

    input_data = req.input_data
    row_df = pd.DataFrame([input_data])
    for f in feats:
        if f not in row_df.columns:
            row_df[f] = 0

    # Execute inference
    try:
        raw_pred = pipeline.predict(row_df)[0]
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Inference execution failed: {str(e)}")

    prediction_val = int(raw_pred) if isinstance(raw_pred, (np.integer, int)) else \
                     float(raw_pred) if isinstance(raw_pred, (np.floating, float)) else str(raw_pred)

    conf_score = None
    probs_dict = None
    cluster_num = None

    if task_type == "classification":
        if hasattr(pipeline, "predict_proba"):
            probs = pipeline.predict_proba(row_df)
            if probs is not None:
                p_arr = probs[0]
                conf_score = float(np.max(p_arr))
                classes = getattr(pipeline.model, "classes_", [f"Class_{i}" for i in range(len(p_arr))])
                if pipeline.target_encoder is not None and hasattr(pipeline.target_encoder, "classes_"):
                    classes = pipeline.target_encoder.classes_
                probs_dict = {str(classes[i]): round(float(p_arr[i]), 4) for i in range(len(p_arr))}
    elif task_type == "clustering":
        cluster_num = int(raw_pred)

    # Compute on-the-fly XAI
    dataset = model_rec.experiment.dataset if model_rec.experiment else None
    xai_resp = compute_model_xai(model_record=model_rec, input_sample=input_data, dataset=dataset, db=db)

    # Generate Decision Support
    ds_resp = generate_decision_recommendations(
        model_record=model_rec,
        prediction_result=prediction_val,
        probabilities=probs_dict,
        top_features=xai_resp.local_contributions or [],
        task_type=task_type,
        input_data=input_data,
        db=db
    )

    # Save to predictions table
    pred_rec = Prediction(
        model_id=model_rec.id,
        user_id=current_user.id,
        input_data=input_data,
        prediction_result={"prediction": prediction_val, "probabilities": probs_dict},
        confidence_score=conf_score,
        explanation_summary=xai_resp.natural_language_explanation
    )
    db.add(pred_rec)
    db.commit()
    db.refresh(pred_rec)

    return PredictionResponse(
        id=pred_rec.id,
        model_id=model_rec.id,
        model_name=model_rec.model_name,
        task_type=task_type,
        prediction=prediction_val,
        prediction_label=str(prediction_val),
        confidence_score=round(conf_score, 4) if conf_score else None,
        probabilities=probs_dict,
        cluster_label=cluster_num,
        explanation_summary=xai_resp.natural_language_explanation,
        top_contributing_features=xai_resp.local_contributions or [],
        recommendation=ds_resp.dict()
    )

@router.get("/history/{model_id}")
def get_prediction_history(
    model_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    preds = db.query(Prediction).filter(
        Prediction.model_id == model_id, Prediction.user_id == current_user.id
    ).order_by(Prediction.created_at.desc()).limit(20).all()

    return [
        {
            "id": p.id,
            "input_data": p.input_data,
            "prediction_result": p.prediction_result,
            "confidence_score": p.confidence_score,
            "explanation_summary": p.explanation_summary,
            "created_at": p.created_at
        }
        for p in preds
    ]
