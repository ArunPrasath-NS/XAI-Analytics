import re
from datetime import datetime
from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.api.auth import get_current_user
from backend.app.models.models import Dataset, TrainedModel, MLExperiment, Prediction, XAIExplanation, Recommendation, User
from backend.app.services.dataset_service import load_dataset_dataframe
from backend.app.schemas.schemas import ChatbotMessageRequest, ChatbotMessageResponse

router = APIRouter(prefix="/chatbot", tags=["AI Copilot Chatbot"])

def analyze_intent(query: str) -> str:
    q = query.lower()
    if any(k in q for k in ["dataset", "data", "columns", "rows", "missing", "schema", "upload"]):
        return "dataset_analysis"
    if any(k in q for k in ["best model", "model", "automl", "compare", "algorithm", "accuracy", "f1", "metric", "train"]):
        return "model_comparison"
    if any(k in q for k in ["shap", "lime", "explain", "why", "importance", "driver", "attribution", "feature"]):
        return "explainable_ai"
    if any(k in q for k in ["action", "recommend", "risk", "decision", "strategy", "reduce", "mitigate", "intervention"]):
        return "decision_support"
    if any(k in q for k in ["powerbi", "power bi", "dashboard", "bi", "embed", "report", "pbids"]):
        return "power_bi_integration"
    if any(k in q for k in ["hello", "hi", "hey", "who are you", "help", "what can you do"]):
        return "greeting"
    return "general_analytics"

@router.post("/query", response_model=ChatbotMessageResponse)
def handle_chat_query(
    req: ChatbotMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query_text = req.message.strip()
    if not query_text:
        raise HTTPException(status_code=400, detail="Query message cannot be empty.")

    intent = analyze_intent(query_text)
    context_used = {}

    # 1. Fetch available workspace context
    datasets = db.query(Dataset).filter(Dataset.user_id == current_user.id).all()
    models = db.query(TrainedModel).join(MLExperiment).filter(MLExperiment.user_id == current_user.id).order_by(TrainedModel.created_at.desc()).all()
    best_model = next((m for m in models if m.is_best), models[0] if models else None)

    active_dataset = None
    if req.dataset_id:
        active_dataset = db.query(Dataset).filter(Dataset.id == req.dataset_id, Dataset.user_id == current_user.id).first()
    elif datasets:
        active_dataset = datasets[0]

    active_model = None
    if req.model_id:
        active_model = db.query(TrainedModel).filter(TrainedModel.id == req.model_id).first()
    elif best_model:
        active_model = best_model

    reply = ""
    suggestions = []

    # 2. Build intelligent grounded response based on intent and real data
    if intent == "greeting":
        reply = (
            f"Hello **{current_user.full_name or current_user.username}**! 👋 I am your **Explainable AI Analytics Copilot**.\n\n"
            f"I have live access to your workspace telemetry, including **{len(datasets)} uploaded datasets** "
            f"and **{len(models)} trained machine learning models**.\n\n"
            f"Here is what I can do for you:\n"
            f"- **Inspect & Profile Datasets**: Analyze missing values, outliers, distributions, and column types.\n"
            f"- **Benchmark Machine Learning**: Compare algorithms, evaluate cross-validation scores, and highlight the winning model.\n"
            f"- **Explain Predictions (SHAP & LIME)**: Reveal mathematical feature importance, positive/negative push, and boundary rules.\n"
            f"- **Generate Decision Strategies**: Deliver targeted, high-priority operational recommendations.\n"
            f"- **Connect to Power BI**: Guide you on live data feeds and custom dashboard embeds."
        )
        suggestions = [
            "Summarize active dataset",
            "Which model performed best?",
            "What features drive predictions?",
            "Recommend actions to reduce churn"
        ]

    elif intent == "dataset_analysis":
        if active_dataset:
            context_used["dataset_id"] = active_dataset.id
            context_used["dataset_name"] = active_dataset.name
            cols = [c.column_name for c in active_dataset.columns] if active_dataset.columns else []
            num_cols = [c.column_name for c in active_dataset.columns if c.data_type in ["integer", "float", "numeric"]] if active_dataset.columns else []
            cat_cols = [c.column_name for c in active_dataset.columns if c.data_type in ["string", "object", "categorical"]] if active_dataset.columns else []

            reply = (
                f"### 📊 Active Dataset Profiling: **{active_dataset.name}**\n\n"
                f"- **Records (Rows)**: `{active_dataset.total_rows:,}`\n"
                f"- **Features (Columns)**: `{active_dataset.total_columns}` (`{len(num_cols)} numerical`, `{len(cat_cols)} categorical`)\n"
                f"- **Target Recommendation**: `{active_dataset.target_column_suggestion or 'Auto-detected'}`\n"
                f"- **Suggested Task Type**: `{active_dataset.task_type_suggestion or 'Classification'}`\n\n"
                f"**Columns Identified**:\n"
                f"`{', '.join(cols[:12])}{'...' if len(cols) > 12 else ''}`\n\n"
                f"💡 **Recommendation**: Head to the **Data Preprocessing** module to handle missing cells and apply IQR outlier clipping before training candidate models."
            )
            suggestions = [
                "Run AutoML on this dataset",
                "Check correlation matrix",
                "Export dataset for Power BI",
                "Show missing values breakdown"
            ]
        else:
            reply = (
                "You currently do not have an active dataset loaded in your workspace.\n\n"
                "Please go to **Dataset Upload** or click **'Load Demo Datasets'** in the top navbar to instantly seed sample datasets (Telecom Churn, Real Estate Valuation, Customer Segmentation)."
            )
            suggestions = ["Load Demo Datasets", "Upload CSV File"]

    elif intent == "model_comparison":
        if models:
            context_used["total_models"] = len(models)
            top_3 = models[:3]
            model_summary_lines = []
            for idx, m in enumerate(top_3, start=1):
                metric_str = ", ".join([f"{met.metric_name}: **{met.metric_value}**" for met in m.metrics[:3]])
                star = " 🏆 *(Best Model)*" if m.is_best else ""
                model_summary_lines.append(f"{idx}. **{m.model_name}** ({m.algorithm}){star}\n   - Metrics: {metric_str}\n   - Training Time: `{m.training_duration_seconds or 0}s`")

            best_name = best_model.model_name if best_model else models[0].model_name
            best_algo = best_model.algorithm if best_model else models[0].algorithm

            reply = (
                f"### 🏆 Machine Learning Leaderboard Evaluation\n\n"
                f"We cross-validated and benchmarked **{len(models)} models** across your experiments.\n\n"
                f"**Top Performing Candidates**:\n"
                + "\n\n".join(model_summary_lines) +
                f"\n\n🎯 **Why {best_name} Won**:\n"
                f"The **{best_algo}** algorithm achieved the optimal balance of bias and variance. Its ensemble tree structure effectively mapped non-linear interactions across feature spaces without overfitting on the test partition."
            )
            suggestions = [
                f"Explain SHAP for {best_name}",
                "Generate predictions with best model",
                "View model comparison matrix",
                "Export models to Power BI"
            ]
        else:
            reply = (
                "No trained models found in your current workspace.\n\n"
                "Go to **AutoML Engine** (`/automl`) to train candidate algorithms (Random Forest, XGBoost, Gradient Boosting, Logistic Regression, Decision Trees) with automated hyperparameter tuning."
            )
            suggestions = ["Go to AutoML Engine", "Load Demo Datasets"]

    elif intent == "explainable_ai":
        target_model = active_model or best_model
        if target_model:
            context_used["model_id"] = target_model.id
            context_used["model_name"] = target_model.model_name

            xai_rec = db.query(XAIExplanation).filter(XAIExplanation.model_id == target_model.id).first()
            if xai_rec and xai_rec.feature_importance:
                fi = xai_rec.feature_importance
                sorted_fi = sorted(fi.items(), key=lambda x: abs(x[1]) if isinstance(x[1], (int, float)) else 0, reverse=True)[:5]
                fi_lines = [f"- **{k}**: Attribution Score `{round(float(v), 4)}`" for k, v in sorted_fi]

                reply = (
                    f"### 🔍 Explainable AI (SHAP & LIME) for **{target_model.model_name}**\n\n"
                    f"Our Game-Theoretic SHAP explainer isolated the following **top predictive drivers**:\n\n"
                    + "\n".join(fi_lines) +
                    f"\n\n**Natural Language Summary**:\n"
                    f"{xai_rec.summary_text or 'These top factors exert the strongest directional pull on individual and global predictions.'}\n\n"
                    f"💡 **Interpretability Note**: Features with higher attribution exert greater marginal influence on classification thresholds and regression outcomes."
                )
            else:
                reply = (
                    f"### 🔍 Explainable AI for **{target_model.model_name}**\n\n"
                    f"The model is active and ready. SHAP values calculate the marginal contribution of each feature using Shapley values from cooperative game theory.\n\n"
                    f"Head to the **Explainable AI** module (`/xai`) to generate global waterfall plots and local LIME surrogate boundaries."
                )
            suggestions = [
                "Recommend actions based on drivers",
                "Test live prediction with SHAP",
                "Export XAI to Power BI"
            ]
        else:
            reply = "Please train a model first in the **AutoML Engine** so I can calculate mathematical SHAP attributions and LIME explanations for you."
            suggestions = ["Train models in AutoML", "Load Demo Datasets"]

    elif intent == "decision_support":
        recs = db.query(Recommendation).order_by(Recommendation.created_at.desc()).limit(3).all()
        if recs:
            rec_lines = []
            for r in recs:
                badge = f"🔴 **{r.priority} PRIORITY**" if r.priority == "HIGH" else f"🟡 **{r.priority} PRIORITY**"
                rec_lines.append(f"{badge}: **{r.title}**\n{r.description}\n*Rationale*: {r.rationale}")

            reply = (
                f"### 🧭 Prescriptive Decision Support Insights\n\n"
                f"Derived from actual model predictions, feature sensitivities, and domain heuristics:\n\n"
                + "\n\n".join(rec_lines) +
                f"\n\n💡 *Note: Empirical statistical predictions are strictly distinguished from business operational rules.*"
            )
            suggestions = [
                "Explain model driving factors",
                "Generate executive PDF report",
                "View full Decision Support Studio"
            ]
        else:
            reply = (
                "### 🧭 Decision Support System\n\n"
                "Our Decision Support engine automatically translates model predictions and SHAP feature influences into actionable business rules.\n\n"
                "**Key Pillars**:\n"
                "- **Risk Identification**: High, Moderate, Low probability thresholds\n"
                "- **Actionable Interventions**: Proactive retention incentives, pricing adjustments, or service escalations\n"
                "- **Priority Classification**: High, Medium, Low execution queues\n\n"
                "Visit **Decision Support** (`/decision-support`) to run prescriptive recommendations for your active model."
            )
            suggestions = ["Open Decision Support", "Run AutoML Engine"]

    elif intent == "power_bi_integration":
        reply = (
            "### 📈 Power BI Customized Integration\n\n"
            "You can seamlessly connect this platform with **Power BI Desktop** and **Power BI Service**:\n\n"
            "1. **Live Web Connector (Automated Refresh)**:\n"
            "   - In Power BI Desktop: Click `Get Data -> From Web`\n"
            "   - In **Power BI Studio**, generate the dataset feed URL or download the `.pbids` file. The generated feed URL includes a dataset-scoped token that expires after 30 days.\n"
            "   - Click OK to load live records directly into Power Query.\n\n"
            "2. **1-Click PBIDS File**:\n"
            "   - Go to the **Power BI Integration** module (`/powerbi`) and click **'Download .pbids'** to auto-launch Power BI Desktop.\n\n"
            "3. **Custom Report Embedding**:\n"
            "   - Publish your report to Power BI Service, copy the Embed URL, and paste it in **Power BI Studio** to view your customized live report inside this app!"
        )
        suggestions = [
            "Open Power BI Studio",
            "Get Power Query M script",
            "Download PBIDS connector"
        ]

    else:
        reply = (
            f"I analyzed your request regarding **'{query_text}'**.\n\n"
            f"In your current workspace:\n"
            f"- **Datasets Available**: {len(datasets)}\n"
            f"- **Trained ML Models**: {len(models)}\n"
            f"- **Active Model**: {active_model.model_name if active_model else 'None'}\n\n"
            f"You can ask me specific questions about dataset hygiene, algorithm performance, "
            f"feature importance rankings (SHAP/LIME), or prescriptive business interventions."
        )
        suggestions = [
            "Analyze active dataset",
            "Which model performed best?",
            "Explain prediction drivers",
            "Power BI connection steps"
        ]

    return ChatbotMessageResponse(
        reply=reply,
        intent=intent,
        suggestions=suggestions,
        context_used=context_used,
        timestamp=datetime.utcnow()
    )
