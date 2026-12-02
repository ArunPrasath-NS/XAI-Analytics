import os
import shutil
import pandas as pd
import numpy as np
from typing import Dict, Any, List, Tuple
from sqlalchemy.orm import Session
from fastapi import UploadFile, HTTPException

from backend.app.models.models import Dataset, DatasetColumn, User, Project
from backend.app.core.config import settings

def infer_column_type(series: pd.Series) -> Tuple[str, str]:
    """Infers SQL data_type and high-level inferred_type."""
    if pd.api.types.is_numeric_dtype(series):
        if pd.api.types.is_integer_dtype(series):
            return "INTEGER", "numerical"
        return "FLOAT", "numerical"
    elif pd.api.types.is_datetime64_any_dtype(series):
        return "DATETIME", "datetime"
    elif pd.api.types.is_bool_dtype(series):
        return "BOOLEAN", "categorical"
    else:
        # Check if categorical or text
        unique_ratio = series.nunique() / max(len(series), 1)
        if unique_ratio < 0.2 or series.nunique() <= 30:
            return "VARCHAR", "categorical"
        return "TEXT", "text"

def calculate_column_stats(series: pd.Series, inferred_type: str) -> Dict[str, Any]:
    stats = {}
    if inferred_type == "numerical":
        clean_s = pd.to_numeric(series, errors='coerce').dropna()
        if len(clean_s) > 0:
            stats = {
                "mean": round(float(clean_s.mean()), 4),
                "std": round(float(clean_s.std()), 4) if len(clean_s) > 1 else 0.0,
                "min": round(float(clean_s.min()), 4),
                "max": round(float(clean_s.max()), 4),
                "median": round(float(clean_s.median()), 4),
                "q25": round(float(clean_s.quantile(0.25)), 4),
                "q75": round(float(clean_s.quantile(0.75)), 4),
            }
    elif inferred_type == "categorical":
        vc = series.astype(str).value_counts().head(10).to_dict()
        stats = {
            "top_categories": {str(k): int(v) for k, v in vc.items()}
        }
    return stats

def process_and_save_dataset_metadata(df: pd.DataFrame, dataset_record: Dataset, db: Session):
    dataset_record.row_count = int(len(df))
    dataset_record.column_count = int(len(df.columns))

    # Clear existing columns if any
    db.query(DatasetColumn).filter(DatasetColumn.dataset_id == dataset_record.id).delete()

    for col_name in df.columns:
        series = df[col_name]
        data_type, inferred_type = infer_column_type(series)
        missing_count = int(series.isna().sum())
        unique_count = int(series.nunique())
        
        # Non-null samples
        sample_vals = series.dropna().head(5).tolist()
        sample_vals = [int(x) if isinstance(x, (np.integer, int)) else 
                       float(x) if isinstance(x, (np.floating, float)) else str(x) 
                       for x in sample_vals]
        
        stats = calculate_column_stats(series, inferred_type)

        col_record = DatasetColumn(
            dataset_id=dataset_record.id,
            column_name=str(col_name),
            data_type=data_type,
            inferred_type=inferred_type,
            missing_count=missing_count,
            unique_count=unique_count,
            sample_values=sample_vals,
            statistics=stats
        )
        db.add(col_record)

    db.commit()
    db.refresh(dataset_record)
    return dataset_record

def save_uploaded_file(upload_file: UploadFile, user_id: int) -> Tuple[str, str, int]:
    filename = upload_file.filename or "uploaded_file.csv"
    ext = filename.split(".")[-1].lower()
    if ext not in ["csv", "xlsx", "xls"]:
        raise HTTPException(status_code=400, detail="Only CSV and Excel (.xlsx, .xls) files are supported.")

    user_dir = os.path.join(settings.UPLOAD_DIR, f"user_{user_id}")
    os.makedirs(user_dir, exist_ok=True)
    
    file_path = os.path.join(user_dir, filename)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(upload_file.file, buffer)

    file_size = os.path.getsize(file_path)
    return file_path, ext, file_size

from backend.app.core.database import resolve_backend_path

def load_dataset_dataframe(dataset: Dataset) -> pd.DataFrame:
    raw_path = dataset.preprocessed_path if dataset.is_preprocessed and dataset.preprocessed_path and os.path.exists(dataset.preprocessed_path) else dataset.file_path
    path = resolve_backend_path(raw_path)
    if not path or not os.path.exists(path):
        raise HTTPException(status_code=404, detail=f"Dataset file not found on disk at {raw_path}")
    
    if path.endswith(".csv"):
        return pd.read_csv(path)
    elif path.endswith(".xlsx") or path.endswith(".xls"):
        return pd.read_excel(path)
    else:
        return pd.read_csv(path)
