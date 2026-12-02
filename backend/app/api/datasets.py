import os
import shutil
import pandas as pd
import numpy as np
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import List, Optional

from backend.app.core.database import get_db
from backend.app.api.auth import get_current_user
from backend.app.models.models import Dataset, DatasetColumn, User, Project
from backend.app.schemas.schemas import DatasetResponse, DatasetPreviewResponse
from backend.app.services.dataset_service import (
    save_uploaded_file, process_and_save_dataset_metadata, load_dataset_dataframe
)
from backend.app.core.config import settings

router = APIRouter(prefix="/datasets", tags=["Datasets"])

@router.post("/upload", response_model=DatasetResponse)
def upload_dataset(
    file: UploadFile = File(...),
    project_id: Optional[int] = Form(None),
    dataset_name: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    file_path, ext, file_size = save_uploaded_file(file, current_user.id)
    name = dataset_name or file.filename or "dataset"

    # Read dataframe
    try:
        if ext == "csv":
            df = pd.read_csv(file_path)
        else:
            df = pd.read_excel(file_path)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse uploaded dataset file: {str(e)}")

    dataset = Dataset(
        project_id=project_id,
        user_id=current_user.id,
        name=name,
        file_path=file_path,
        file_size=file_size,
        file_format=ext
    )
    db.add(dataset)
    db.commit()
    db.refresh(dataset)

    # Compute schema & column profiles
    process_and_save_dataset_metadata(df, dataset, db)
    return dataset

@router.get("", response_model=List[DatasetResponse])
def get_user_datasets(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    datasets = db.query(Dataset).filter(Dataset.user_id == current_user.id).order_by(Dataset.created_at.desc()).all()
    # If user has no datasets yet, auto-seed sample datasets!
    if not datasets:
        seed_sample_datasets(current_user, db)
        datasets = db.query(Dataset).filter(Dataset.user_id == current_user.id).order_by(Dataset.created_at.desc()).all()
    return datasets

@router.get("/{dataset_id}", response_model=DatasetResponse)
def get_dataset(dataset_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    return ds

@router.get("/{dataset_id}/preview", response_model=DatasetPreviewResponse)
def get_dataset_preview(dataset_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    df = load_dataset_dataframe(ds)
    cols = df.columns.tolist()
    col_types = {col: str(df[col].dtype) for col in cols}

    head_df = df.head(15).replace({np.nan: None})
    head_rows = head_df.to_dict(orient="records")

    total_missing = int(df.isna().sum().sum())
    total_duplicates = int(df.duplicated().sum())

    return DatasetPreviewResponse(
        dataset=ds,
        columns=cols,
        column_types=col_types,
        head_rows=head_rows,
        total_rows=len(df),
        total_columns=len(cols),
        missing_cells_count=total_missing,
        duplicate_rows_count=total_duplicates
    )

@router.delete("/{dataset_id}")
def delete_dataset(dataset_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ds = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.user_id == current_user.id).first()
    if not ds:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    
    # Remove files
    if os.path.exists(ds.file_path):
        try:
            os.remove(ds.file_path)
        except Exception:
            pass
    if ds.preprocessed_path and os.path.exists(ds.preprocessed_path):
        try:
            os.remove(ds.preprocessed_path)
        except Exception:
            pass

    db.delete(ds)
    db.commit()
    return {"message": "Dataset deleted successfully."}

@router.post("/seed-samples", response_model=List[DatasetResponse])
def seed_samples_endpoint(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return seed_sample_datasets(current_user, db)

def seed_sample_datasets(user: User, db: Session) -> List[Dataset]:
    samples = [
        ("Telecom Customer Churn", "customer_churn.csv", "csv"),
        ("Real Estate Housing Valuation", "housing_prices.csv", "csv"),
        ("Customer Spending Segmentation", "customer_segmentation.csv", "csv")
    ]
    created = []
    user_dir = os.path.join(settings.UPLOAD_DIR, f"user_{user.id}")
    os.makedirs(user_dir, exist_ok=True)

    for name, sample_file, fmt in samples:
        src_path = os.path.join(settings.SAMPLE_DATA_DIR, sample_file)
        if os.path.exists(src_path):
            dest_path = os.path.join(user_dir, sample_file)
            shutil.copyfile(src_path, dest_path)
            file_size = os.path.getsize(dest_path)
            
            df = pd.read_csv(dest_path)
            ds = Dataset(
                user_id=user.id,
                name=name,
                file_path=dest_path,
                file_size=file_size,
                file_format=fmt
            )
            db.add(ds)
            db.commit()
            db.refresh(ds)
            process_and_save_dataset_metadata(df, ds, db)
            created.append(ds)

    return created
