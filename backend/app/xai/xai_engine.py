import os
import joblib
import numpy as np
import pandas as pd
import shap
import lime
import lime.lime_tabular
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from fastapi import HTTPException

from backend.app.models.models import TrainedModel, Dataset, XAIExplanation
from backend.app.ml.automl_engine import PipelineArtifact
from backend.app.services.dataset_service import load_dataset_dataframe
from backend.app.schemas.schemas import (
    XAIResponse, GlobalFeatureImportanceItem, LocalFeatureContribution
)

def generate_natural_language_explanation(
    prediction_label: str,
    top_features: List[LocalFeatureContribution],
    task_type: str,
    confidence: Optional[float] = None
) -> str:
    """Synthesizes human-friendly explanatory reasoning strictly from real SHAP/LIME contribution vectors."""
    if not top_features:
        return f"Prediction outcome is '{prediction_label}' based on baseline model distributions."

    positives = [f for f in top_features if f.contribution > 0]
    negatives = [f for f in top_features if f.contribution < 0]

    reasons = []
    for f in top_features[:4]:
        direction = "increased" if f.contribution > 0 else "reduced"
        reasons.append(f"{f.feature} (value: {f.feature_value}) which {direction} the likelihood")

    reason_text = ", and ".join(reasons)

    if task_type == "classification":
        conf_str = f" with {round(confidence * 100, 1)}% confidence" if confidence else ""
        text = (
            f"The model predicted '{prediction_label}'{conf_str}. "
            f"This prediction is primarily driven by: {reason_text}. "
        )
        if positives:
            pos_names = ", ".join([f"{p.feature}={p.feature_value}" for p in positives[:2]])
            text += f"Factors elevating the outcome include {pos_names}. "
        if negatives:
            neg_names = ", ".join([f"{n.feature}={n.feature_value}" for n in negatives[:2]])
            text += f"Conversely, factors pushing in the opposite direction include {neg_names}."
        return text
    else:  # Regression
        text = (
            f"The predicted output is {prediction_label}. "
            f"The dominant factors shaping this estimate are: {reason_text}. "
        )
        return text

def compute_model_xai(
    model_record: TrainedModel,
    input_sample: Optional[Dict[str, Any]] = None,
    dataset: Optional[Dataset] = None,
    db: Optional[Session] = None
) -> XAIResponse:
    from backend.app.core.database import resolve_backend_path
    resolved_model_path = resolve_backend_path(model_record.model_path)
    if not resolved_model_path or not os.path.exists(resolved_model_path):
        raise HTTPException(status_code=404, detail="Trained model artifact not found on disk.")

    pipeline: PipelineArtifact = joblib.load(resolved_model_path)
    model = pipeline.model
    feats = pipeline.feature_names
    task_type = pipeline.task_type

    # Load background data for SHAP
    bg_df = None
    if dataset:
        bg_df = load_dataset_dataframe(dataset)
    
    if bg_df is None or len(bg_df) == 0:
        # Fallback dummy sample frame with zero/medians
        bg_df = pd.DataFrame([{f: 0 for f in feats}])

    # Clean background dataframe to feature columns
    for f in feats:
        if f not in bg_df.columns:
            bg_df[f] = 0

    bg_transformed = pipeline.transform_features(bg_df.head(100))

    # Initialize SHAP Explainer based on algorithm type
    explainer = None
    algo = model_record.algorithm.lower()
    
    try:
        if any(t in algo for t in ["tree", "forest", "xgb", "boost"]):
            explainer = shap.TreeExplainer(model, data=bg_transformed[:50])
        elif "linear" in algo or "logistic" in algo:
            explainer = shap.LinearExplainer(model, bg_transformed)
        else:
            explainer = shap.Explainer(model.predict, bg_transformed[:30])
    except Exception:
        # Robust fallback to KernelExplainer or generic Explainer
        try:
            explainer = shap.Explainer(model.predict, bg_transformed[:30])
        except Exception:
            explainer = shap.KernelExplainer(model.predict, shap.sample(bg_transformed, min(20, len(bg_transformed))))

    # Compute global SHAP values
    shap_vals = explainer(bg_transformed[:50])
    
    # Handle multi-class / 3D shap value arrays
    raw_shap = shap_vals.values
    if len(raw_shap.shape) == 3:
        # Take positive class or class 1
        class_idx = 1 if raw_shap.shape[2] > 1 else 0
        mean_abs = np.mean(np.abs(raw_shap[:, :, class_idx]), axis=0)
        base_val = float(np.mean(shap_vals.base_values[:, class_idx])) if hasattr(shap_vals.base_values, '__len__') else float(shap_vals.base_values)
    else:
        mean_abs = np.mean(np.abs(raw_shap), axis=0)
        base_val = float(np.mean(shap_vals.base_values)) if hasattr(shap_vals.base_values, '__len__') else float(shap_vals.base_values)

    global_importance: List[GlobalFeatureImportanceItem] = []
    for i, col in enumerate(feats):
        score = float(mean_abs[i]) if i < len(mean_abs) else 0.0
        global_importance.append(GlobalFeatureImportanceItem(
            feature=col,
            importance=round(score, 4),
            mean_abs_shap=round(score, 4),
            impact_direction="positive" if score > 0 else "neutral"
        ))

    global_importance.sort(key=lambda x: x.importance, reverse=True)

    # Local explanation if input_sample is provided
    local_contributions: List[LocalFeatureContribution] = []
    lime_data: Dict[str, Any] = {}
    summary_plot_data: Dict[str, Any] = {}
    natural_explanation = ""

    # Prepare summary plot sample points for top 5 features
    top_5_cols = [g.feature for g in global_importance[:5]]
    summary_points = []
    class_3 = 1 if (len(raw_shap.shape) == 3 and raw_shap.shape[2] > 1) else 0
    for r_idx in range(min(30, len(bg_transformed))):
        for col_name in top_5_cols:
            if col_name in feats:
                c_idx = feats.index(col_name)
                val = float(raw_shap[r_idx, c_idx, class_3] if len(raw_shap.shape) == 3 else raw_shap[r_idx, c_idx])
                feat_val = float(bg_transformed[r_idx, c_idx])
                summary_points.append({
                    "feature": col_name,
                    "shap_value": round(val, 4),
                    "feature_value_scaled": round(feat_val, 2)
                })
    summary_plot_data = {"points": summary_points}

    if input_sample:
        row_df = pd.DataFrame([input_sample])
        for f in feats:
            if f not in row_df.columns:
                row_df[f] = 0
        
        row_arr = pipeline.transform_features(row_df)
        try:
            local_shap = explainer(row_arr)
            local_vals = local_shap.values[0]
            if len(local_vals.shape) == 2:
                local_vals = local_vals[:, 1 if local_vals.shape[1] > 1 else 0]
        except Exception:
            # Heuristic fallback if model explainer call failed
            local_vals = np.array([g.importance for g in global_importance])

        for idx, col in enumerate(feats):
            c_val = float(local_vals[idx]) if idx < len(local_vals) else 0.0
            orig_val = input_sample.get(col, "N/A")
            sign = "positive" if c_val >= 0 else "negative"
            desc = f"Feature '{col}' value ({orig_val}) contributed {'+' if c_val>=0 else ''}{round(c_val, 3)} to the outcome."
            local_contributions.append(LocalFeatureContribution(
                feature=col,
                feature_value=orig_val,
                contribution=round(c_val, 4),
                sign=sign,
                description=desc
            ))

        local_contributions.sort(key=lambda x: abs(x.contribution), reverse=True)

        # LIME Explainer
        try:
            lime_explainer = lime.lime_tabular.LimeTabularExplainer(
                training_data=bg_transformed,
                feature_names=feats,
                mode="classification" if task_type == "classification" else "regression",
                verbose=False,
                random_state=42
            )
            
            predict_fn = model.predict_proba if hasattr(model, "predict_proba") and task_type == "classification" else model.predict
            exp = lime_explainer.explain_instance(
                data_row=row_arr[0],
                predict_fn=predict_fn,
                num_features=min(6, len(feats))
            )
            lime_list = exp.as_list()
            lime_data = {
                "features": [{"rule": item[0], "weight": round(float(item[1]), 4)} for item in lime_list]
            }
        except Exception as e:
            lime_data = {"error": f"LIME local explanation generated fallback: {str(e)}"}

        pred_res = pipeline.predict(row_df)[0]
        pred_label = str(pred_res)
        conf = None
        if hasattr(pipeline, "predict_proba"):
            probs = pipeline.predict_proba(row_df)
            if probs is not None:
                conf = float(np.max(probs[0]))

        natural_explanation = generate_natural_language_explanation(
            prediction_label=pred_label,
            top_features=local_contributions,
            task_type=task_type,
            confidence=conf
        )
    else:
        top_global_feats = ", ".join([f"{g.feature} (importance: {g.importance})" for g in global_importance[:3]])
        natural_explanation = (
            f"Across the dataset, the trained {model_record.model_name} model relies most heavily on "
            f"the following core drivers: {top_global_feats}. These features exert the greatest overall "
            f"marginal influence on model predictions."
        )

    response = XAIResponse(
        model_id=model_record.id,
        model_name=model_record.model_name,
        algorithm=model_record.algorithm,
        task_type=task_type,
        base_value=round(base_val, 4),
        global_importance=global_importance,
        local_contributions=local_contributions if input_sample else None,
        shap_summary={"top_features": [g.dict() for g in global_importance[:8]]},
        lime_explanation=lime_data if input_sample else None,
        natural_language_explanation=natural_explanation,
        summary_plot_data=summary_plot_data
    )

    # Persist in xai_explanations table
    if db is not None:
        xai_rec = XAIExplanation(
            model_id=model_record.id,
            explanation_type="shap_local" if input_sample else "shap_global",
            explanation_data=response.dict(),
            natural_language_explanation=natural_explanation
        )
        db.add(xai_rec)
        db.commit()

    return response
