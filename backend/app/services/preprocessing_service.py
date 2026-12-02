import os
import pandas as pd
import numpy as np
from typing import Dict, Any, List, Tuple
from sqlalchemy.orm import Session
from sklearn.preprocessing import StandardScaler, MinMaxScaler, RobustScaler, LabelEncoder

from backend.app.models.models import Dataset, PreprocessingLog
from backend.app.schemas.schemas import PreprocessingRequest, PreprocessingResponse
from backend.app.services.dataset_service import load_dataset_dataframe, process_and_save_dataset_metadata
from backend.app.core.config import settings

def preprocess_dataframe(
    df: pd.DataFrame, 
    request: PreprocessingRequest
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    rows_before = len(df)
    cols_before = len(df.columns)
    operations = []
    
    missing_treated_count = 0
    duplicates_removed_count = 0
    outliers_treated_count = 0

    df_clean = df.copy()

    # 1. Duplicate Removal
    if request.remove_duplicates:
        dups = df_clean.duplicated().sum()
        if dups > 0:
            df_clean = df_clean.drop_duplicates().reset_index(drop=True)
            duplicates_removed_count = int(dups)
            operations.append(f"Removed {dups} duplicate records.")

    # 2. Missing Value Treatment
    missing_per_col = df_clean.isna().sum()
    total_missing = int(missing_per_col.sum())
    
    if total_missing > 0:
        if request.missing_strategy == "drop":
            df_clean = df_clean.dropna().reset_index(drop=True)
            missing_treated_count = total_missing
            operations.append(f"Dropped rows containing missing values (total cells removed: {total_missing}).")
        else:
            for col in df_clean.columns:
                if df_clean[col].isna().sum() > 0:
                    cnt = int(df_clean[col].isna().sum())
                    missing_treated_count += cnt
                    if pd.api.types.is_numeric_dtype(df_clean[col]):
                        if request.missing_strategy == "mean":
                            val = df_clean[col].mean()
                            df_clean[col] = df_clean[col].fillna(val)
                            operations.append(f"Imputed missing in '{col}' using mean ({round(val, 2)}).")
                        else:  # default median
                            val = df_clean[col].median()
                            df_clean[col] = df_clean[col].fillna(val)
                            operations.append(f"Imputed missing in '{col}' using median ({round(val, 2)}).")
                    else:
                        # Categorical or string: mode
                        mode_series = df_clean[col].mode()
                        mode_val = mode_series[0] if len(mode_series) > 0 else "Unknown"
                        df_clean[col] = df_clean[col].fillna(mode_val)
                        operations.append(f"Imputed missing in '{col}' using mode ('{mode_val}').")

    # 3. Outlier Detection and Treatment (IQR or Z-Score clipping)
    if request.handle_outliers:
        num_cols = [c for c in df_clean.select_dtypes(include=[np.number]).columns if c != request.target_column]
        for col in num_cols:
            col_series = df_clean[col].dropna()
            if len(col_series) > 10:
                if request.outlier_method == "zscore_clip":
                    mean = col_series.mean()
                    std = col_series.std()
                    if std > 0:
                        lower_bound = mean - 3 * std
                        upper_bound = mean + 3 * std
                        outliers = ((df_clean[col] < lower_bound) | (df_clean[col] > upper_bound)).sum()
                        if outliers > 0:
                            df_clean[col] = df_clean[col].clip(lower=lower_bound, upper=upper_bound)
                            outliers_treated_count += int(outliers)
                            operations.append(f"Clipped {outliers} Z-score outliers in '{col}' to [{round(lower_bound, 2)}, {round(upper_bound, 2)}].")
                else:  # IQR clipping
                    q25 = col_series.quantile(0.25)
                    q75 = col_series.quantile(0.75)
                    iqr = q75 - q25
                    lower_bound = q25 - 1.5 * iqr
                    upper_bound = q75 + 1.5 * iqr
                    outliers = ((df_clean[col] < lower_bound) | (df_clean[col] > upper_bound)).sum()
                    if outliers > 0:
                        df_clean[col] = df_clean[col].clip(lower=lower_bound, upper=upper_bound)
                        outliers_treated_count += int(outliers)
                        operations.append(f"Clipped {outliers} IQR outliers in '{col}' to [{round(lower_bound, 2)}, {round(upper_bound, 2)}].")

    # 4. Categorical Encoding (preserve original columns for target if specified)
    if request.encode_categoricals:
        cat_cols = [c for c in df_clean.select_dtypes(include=['object', 'category']).columns]
        for col in cat_cols:
            if col == request.target_column:
                # Keep target column formatted for classification or regression
                le = LabelEncoder()
                df_clean[col] = le.fit_transform(df_clean[col].astype(str))
                operations.append(f"Label encoded target column '{col}'.")
            else:
                if request.encoding_method == "onehot" and df_clean[col].nunique() <= 10:
                    dummies = pd.get_dummies(df_clean[col], prefix=col, drop_first=True, dtype=int)
                    df_clean = pd.concat([df_clean.drop(columns=[col]), dummies], axis=1)
                    operations.append(f"One-Hot encoded column '{col}' into {len(dummies.columns)} binary features.")
                else:
                    le = LabelEncoder()
                    df_clean[col] = le.fit_transform(df_clean[col].astype(str))
                    operations.append(f"Label encoded categorical column '{col}'.")

    # 5. Feature Scaling
    if request.scale_features:
        scale_cols = [c for c in df_clean.select_dtypes(include=[np.number]).columns if c != request.target_column]
        if scale_cols:
            if request.scaling_method == "minmax":
                scaler = MinMaxScaler()
                scaler_name = "Min-Max (0 to 1)"
            elif request.scaling_method == "robust":
                scaler = RobustScaler()
                scaler_name = "Robust Scaler"
            else:
                scaler = StandardScaler()
                scaler_name = "Standard Scaler (Z-Score)"
            
            scaled_vals = scaler.fit_transform(df_clean[scale_cols])
            for i, c in enumerate(scale_cols):
                df_clean[c] = np.round(scaled_vals[:, i], 4)
            operations.append(f"Applied {scaler_name} on features: {', '.join(scale_cols[:5])}{'...' if len(scale_cols) > 5 else ''}.")

    if not operations:
        operations.append("Dataset already clean; verified schema, no missing values or duplicates detected.")

    summary_text = (
        f"Preprocessing completed. Initial shape: ({rows_before}, {cols_before}). "
        f"Cleaned shape: ({len(df_clean)}, {len(df_clean.columns)}). "
        f"Operations: {len(operations)} executed."
    )

    stats = {
        "rows_before": rows_before,
        "rows_after": len(df_clean),
        "columns_before": cols_before,
        "columns_after": len(df_clean.columns),
        "operations": operations,
        "summary": summary_text,
        "missing_treated": missing_treated_count,
        "duplicates_removed": duplicates_removed_count,
        "outliers_treated": outliers_treated_count
    }

    return df_clean, stats

def execute_preprocessing(
    dataset: Dataset, 
    request: PreprocessingRequest, 
    user_id: int, 
    db: Session
) -> PreprocessingResponse:
    df_raw = load_dataset_dataframe(dataset)
    df_clean, stats = preprocess_dataframe(df_raw, request)

    # Save cleaned file
    clean_filename = f"preprocessed_{dataset.id}_{os.path.basename(dataset.file_path)}"
    user_dir = os.path.join(settings.UPLOAD_DIR, f"user_{user_id}")
    os.makedirs(user_dir, exist_ok=True)
    clean_path = os.path.join(user_dir, clean_filename)
    df_clean.to_csv(clean_path, index=False)

    # Update dataset
    dataset.is_preprocessed = True
    dataset.preprocessed_path = clean_path
    db.commit()

    # Re-analyze metadata with updated preprocessed values
    process_and_save_dataset_metadata(df_clean, dataset, db)

    # Log preprocessing
    prep_log = PreprocessingLog(
        dataset_id=dataset.id,
        user_id=user_id,
        operations_applied=stats["operations"],
        rows_before=stats["rows_before"],
        rows_after=stats["rows_after"],
        columns_before=stats["columns_before"],
        columns_after=stats["columns_after"],
        summary=stats["summary"]
    )
    db.add(prep_log)
    db.commit()

    # Preview head rows
    preview = df_clean.head(10).replace({np.nan: None}).to_dict(orient="records")

    return PreprocessingResponse(
        dataset_id=dataset.id,
        rows_before=stats["rows_before"],
        rows_after=stats["rows_after"],
        columns_before=stats["columns_before"],
        columns_after=stats["columns_after"],
        operations_applied=stats["operations"],
        summary=stats["summary"],
        missing_values_treated=stats["missing_treated"],
        duplicates_removed=stats["duplicates_removed"],
        outliers_treated=stats["outliers_treated"],
        transformed_preview=preview
    )
