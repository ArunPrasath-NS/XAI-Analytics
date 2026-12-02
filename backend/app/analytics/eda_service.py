import numpy as np
import pandas as pd
from typing import Dict, Any, List
from backend.app.schemas.schemas import EDASummaryResponse

def generate_eda_report(df: pd.DataFrame, dataset_id: int) -> EDASummaryResponse:
    total_rows = len(df)
    total_columns = len(df.columns)

    missing_by_col = {col: int(df[col].isna().sum()) for col in df.columns}
    duplicate_count = int(df.duplicated().sum())

    num_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    cat_cols = df.select_dtypes(exclude=[np.number]).columns.tolist()

    # Descriptive Statistics
    desc_stats: Dict[str, Dict[str, Any]] = {}
    distributions: Dict[str, Dict[str, Any]] = {}
    outlier_summary: Dict[str, int] = {}

    for col in num_cols:
        series = df[col].dropna()
        if len(series) > 0:
            mean_val = float(series.mean())
            std_val = float(series.std()) if len(series) > 1 else 0.0
            min_val = float(series.min())
            max_val = float(series.max())
            median_val = float(series.median())
            q25 = float(series.quantile(0.25))
            q75 = float(series.quantile(0.75))
            iqr = q75 - q25

            # Outlier count (IQR rule)
            lower_b = q25 - 1.5 * iqr
            upper_b = q75 + 1.5 * iqr
            outlier_cnt = int(((series < lower_b) | (series > upper_b)).sum())
            outlier_summary[col] = outlier_cnt

            # Skewness
            skew_val = float(series.skew()) if len(series) > 2 else 0.0

            desc_stats[col] = {
                "count": int(series.count()),
                "mean": round(mean_val, 3),
                "std": round(std_val, 3),
                "min": round(min_val, 3),
                "q25": round(q25, 3),
                "median": round(median_val, 3),
                "q75": round(q75, 3),
                "max": round(max_val, 3),
                "skewness": round(skew_val, 3),
                "iqr": round(iqr, 3),
                "outliers_count": outlier_cnt
            }

            # Histogram bins (10 bins for clean visualization in Recharts)
            counts, bin_edges = np.histogram(series, bins=10)
            hist_data = []
            for i in range(len(counts)):
                label = f"{round(bin_edges[i], 1)} - {round(bin_edges[i+1], 1)}"
                hist_data.append({
                    "range": label,
                    "count": int(counts[i]),
                    "bin_start": float(bin_edges[i]),
                    "bin_end": float(bin_edges[i+1])
                })

            distributions[col] = {
                "type": "numerical",
                "histogram": hist_data,
                "box_plot": {
                    "min": round(min_val, 2),
                    "q1": round(q25, 2),
                    "median": round(median_val, 2),
                    "q3": round(q75, 2),
                    "max": round(max_val, 2),
                    "outliers_count": outlier_cnt
                }
            }

    # Categorical distributions
    for col in cat_cols:
        vc = df[col].astype(str).value_counts().head(10)
        cat_dist = [{"category": str(k), "count": int(v), "percentage": round(v / total_rows * 100, 1)} for k, v in vc.items()]
        distributions[col] = {
            "type": "categorical",
            "categories": cat_dist
        }

    # Correlation matrix for numerical columns
    corr_matrix: Dict[str, Dict[str, float]] = {}
    if len(num_cols) >= 2:
        num_df = df[num_cols].dropna()
        if len(num_df) > 1:
            raw_corr = num_df.corr().round(3).fillna(0).to_dict()
            for r_col, row_vals in raw_corr.items():
                corr_matrix[r_col] = {c_col: float(val) for c_col, val in row_vals.items()}

    return EDASummaryResponse(
        dataset_id=dataset_id,
        total_rows=total_rows,
        total_columns=total_columns,
        missing_values_by_column=missing_by_col,
        duplicate_count=duplicate_count,
        numerical_columns=num_cols,
        categorical_columns=cat_cols,
        descriptive_statistics=desc_stats,
        correlation_matrix=corr_matrix if corr_matrix else None,
        distributions=distributions,
        outlier_summary=outlier_summary
    )
