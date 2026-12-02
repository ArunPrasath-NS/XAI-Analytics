from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.api.auth import get_current_user
from backend.app.models.models import Dataset, User
from backend.app.schemas.schemas import EDASummaryResponse
from backend.app.services.dataset_service import load_dataset_dataframe
from backend.app.analytics.eda_service import generate_eda_report

router = APIRouter(prefix="/eda", tags=["Exploratory Data Analysis"])

@router.get("/{dataset_id}", response_model=EDASummaryResponse)
def get_exploratory_data_analysis(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    df = load_dataset_dataframe(dataset)
    report = generate_eda_report(df, dataset_id)
    return report
