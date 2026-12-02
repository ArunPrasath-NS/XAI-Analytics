from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from backend.app.core.database import get_db
from backend.app.api.auth import get_current_user
from backend.app.models.models import Dataset, PreprocessingLog, User
from backend.app.schemas.schemas import PreprocessingRequest, PreprocessingResponse
from backend.app.services.preprocessing_service import execute_preprocessing

router = APIRouter(prefix="/preprocessing", tags=["Preprocessing"])

@router.post("/{dataset_id}", response_model=PreprocessingResponse)
def trigger_preprocessing(
    dataset_id: int,
    request: PreprocessingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    response = execute_preprocessing(dataset, request, current_user.id, db)
    return response

@router.get("/{dataset_id}/summary")
def get_preprocessing_summary(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    logs = db.query(PreprocessingLog).filter(PreprocessingLog.dataset_id == dataset_id).order_by(PreprocessingLog.created_at.desc()).all()
    return {
        "dataset_id": dataset_id,
        "is_preprocessed": dataset.is_preprocessed,
        "logs": [
            {
                "id": log.id,
                "operations_applied": log.operations_applied,
                "rows_before": log.rows_before,
                "rows_after": log.rows_after,
                "columns_before": log.columns_before,
                "columns_after": log.columns_after,
                "summary": log.summary,
                "created_at": log.created_at
            }
            for log in logs
        ]
    }
