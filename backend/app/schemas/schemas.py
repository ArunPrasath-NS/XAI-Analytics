from typing import List, Dict, Any, Optional
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field

# ----------------- User Schemas -----------------
class UserCreate(BaseModel):
    username: str
    email: str
    password: str
    full_name: Optional[str] = None

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    full_name: Optional[str] = None
    created_at: datetime
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class TokenPayload(BaseModel):
    sub: Optional[str] = None

# ----------------- Project Schemas -----------------
class ProjectCreate(BaseModel):
    name: str
    description: Optional[str] = None

class ProjectResponse(BaseModel):
    id: int
    user_id: int
    name: str
    description: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    class Config:
        from_attributes = True

# ----------------- Dataset Schemas -----------------
class DatasetColumnResponse(BaseModel):
    id: int
    column_name: str
    data_type: str
    inferred_type: str
    missing_count: int
    unique_count: int
    sample_values: Optional[List[Any]] = None
    statistics: Optional[Dict[str, Any]] = None
    class Config:
        from_attributes = True

class DatasetResponse(BaseModel):
    id: int
    project_id: Optional[int] = None
    name: str
    file_size: int
    row_count: int
    column_count: int
    file_format: str
    is_preprocessed: bool
    created_at: datetime
    columns: Optional[List[DatasetColumnResponse]] = []
    class Config:
        from_attributes = True

class DatasetPreviewResponse(BaseModel):
    dataset: DatasetResponse
    columns: List[str]
    column_types: Dict[str, str]
    head_rows: List[Dict[str, Any]]
    total_rows: int
    total_columns: int
    missing_cells_count: int
    duplicate_rows_count: int

# ----------------- Preprocessing Schemas -----------------
class PreprocessingRequest(BaseModel):
    missing_strategy: str = "median_mode" # mean, median, mode, drop, constant
    remove_duplicates: bool = True
    handle_outliers: bool = True
    outlier_method: str = "iqr_clip" # iqr_clip, zscore_clip, none
    encode_categoricals: bool = True
    encoding_method: str = "label" # label, onehot
    scale_features: bool = True
    scaling_method: str = "standard" # standard, minmax, robust
    target_column: Optional[str] = None

class PreprocessingResponse(BaseModel):
    dataset_id: int
    rows_before: int
    rows_after: int
    columns_before: int
    columns_after: int
    operations_applied: List[str]
    summary: str
    missing_values_treated: int
    duplicates_removed: int
    outliers_treated: int
    transformed_preview: List[Dict[str, Any]]

# ----------------- EDA Schemas -----------------
class EDASummaryResponse(BaseModel):
    dataset_id: int
    total_rows: int
    total_columns: int
    missing_values_by_column: Dict[str, int]
    duplicate_count: int
    numerical_columns: List[str]
    categorical_columns: List[str]
    descriptive_statistics: Dict[str, Dict[str, Any]]
    correlation_matrix: Optional[Dict[str, Dict[str, float]]] = None
    distributions: Dict[str, Dict[str, Any]] # histograms, value counts, box plots
    outlier_summary: Dict[str, int]

# ----------------- AutoML Schemas -----------------
class AutoMLTrainRequest(BaseModel):
    dataset_id: int
    project_id: Optional[int] = None
    name: str = "Automated ML Experiment"
    task_type: str = "classification" # classification, regression, clustering
    target_column: Optional[str] = None
    feature_columns: Optional[List[str]] = None
    test_size: float = 0.2
    tune_hyperparameters: bool = True
    selected_algorithms: Optional[List[str]] = None

class ModelMetricResponse(BaseModel):
    metric_name: str
    metric_value: float
    dataset_split: str
    additional_info: Optional[Dict[str, Any]] = None

class TrainedModelResponse(BaseModel):
    id: int
    experiment_id: int
    model_name: str
    algorithm: str
    hyperparameters: Optional[Dict[str, Any]] = None
    is_best: bool
    training_duration_seconds: float
    metrics: List[ModelMetricResponse] = []
    created_at: datetime
    class Config:
        from_attributes = True

class MLExperimentResponse(BaseModel):
    id: int
    name: str
    task_type: str
    target_column: Optional[str] = None
    feature_columns: List[str]
    status: str
    best_model_id: Optional[int] = None
    models: List[TrainedModelResponse] = Field(default=[], validation_alias="trained_models")
    created_at: datetime
    class Config:
        from_attributes = True
        populate_by_name = True

# ----------------- Explainable AI Schemas -----------------
class GlobalFeatureImportanceItem(BaseModel):
    feature: str
    importance: float
    mean_abs_shap: float
    impact_direction: str # "positive", "negative", "bimodal"

class LocalFeatureContribution(BaseModel):
    feature: str
    feature_value: Any
    contribution: float # shap or lime weight
    sign: str # "positive" (increases prediction) or "negative" (decreases)
    description: str

class XAIResponse(BaseModel):
    model_id: int
    model_name: str
    algorithm: str
    task_type: str
    base_value: float
    global_importance: List[GlobalFeatureImportanceItem]
    local_contributions: Optional[List[LocalFeatureContribution]] = None
    shap_summary: Optional[Dict[str, Any]] = None
    lime_explanation: Optional[Dict[str, Any]] = None
    natural_language_explanation: str
    summary_plot_data: Optional[Dict[str, Any]] = None

# ----------------- Prediction Schemas -----------------
class PredictionRequest(BaseModel):
    input_data: Dict[str, Any]

class PredictionResponse(BaseModel):
    id: Optional[int] = None
    model_id: int
    model_name: str
    task_type: str
    prediction: Any
    prediction_label: Optional[str] = None
    confidence_score: Optional[float] = None
    probabilities: Optional[Dict[str, float]] = None
    cluster_label: Optional[int] = None
    explanation_summary: str
    top_contributing_features: List[LocalFeatureContribution]
    recommendation: Optional[Dict[str, Any]] = None

# ----------------- Decision Support Schemas -----------------
class RecommendationItem(BaseModel):
    id: Optional[int] = None
    title: str
    category: str
    priority_level: str # HIGH, MEDIUM, LOW
    risk_level: str # HIGH, MODERATE, LOW
    influencing_factors: List[str]
    suggested_actions: List[str]
    decision_summary: str
    created_at: Optional[datetime] = None

class DecisionSupportResponse(BaseModel):
    model_id: int
    prediction_id: Optional[int] = None
    risk_assessment: str
    risk_level: str
    overall_decision_summary: str
    key_drivers: List[Dict[str, Any]]
    recommendations: List[RecommendationItem]
    statistical_insights: List[str]
    business_rules_applied: List[str]

# ----------------- Report Schemas -----------------
class ReportGenerateRequest(BaseModel):
    project_id: Optional[int] = None
    dataset_id: Optional[int] = None
    model_id: Optional[int] = None
    report_type: str = "pdf" # pdf, excel
    title: Optional[str] = None

class ReportResponse(BaseModel):
    id: int
    title: str
    report_type: str
    file_path: str
    file_size: int
    status: str
    download_url: str
    created_at: datetime

# ----------------- Dashboard Schemas -----------------
class DashboardStatsResponse(BaseModel):
    total_datasets: int
    total_records_analyzed: int
    total_models_trained: int
    best_model_name: Optional[str] = None
    best_model_metric: Optional[str] = None
    best_model_score: Optional[float] = None
    total_predictions: int
    recent_experiments: List[Dict[str, Any]]
    dataset_types_distribution: Dict[str, int]
    model_performance_chart: List[Dict[str, Any]]
    risk_distribution: Dict[str, int]
    top_global_features: List[Dict[str, Any]]

# ----------------- Power BI Schemas -----------------
class PowerBIEmbedConfigRequest(BaseModel):
    embed_url: str
    report_name: Optional[str] = "XAI Analytics Enterprise Report"
    page_name: Optional[str] = None
    width_percent: Optional[int] = 100
    height_px: Optional[int] = 750

class PowerBIEmbedConfigResponse(BaseModel):
    embed_url: str
    report_name: str
    page_name: Optional[str] = None
    width_percent: int
    height_px: int
    updated_at: datetime

# ----------------- Chatbot Schemas -----------------
class ChatbotMessageRequest(BaseModel):
    message: str
    dataset_id: Optional[int] = None
    model_id: Optional[int] = None
    conversation_id: Optional[str] = None

class ChatbotMessageResponse(BaseModel):
    reply: str
    intent: str
    suggestions: List[str]
    context_used: Dict[str, Any]
    timestamp: datetime
