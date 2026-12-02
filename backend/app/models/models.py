from datetime import datetime, timezone
from sqlalchemy import (
    Column, Integer, String, Boolean, Float, Text, ForeignKey, DateTime, JSON
)
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

def utc_now():
    return datetime.now(timezone.utc)

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, index=True, nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(150), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    projects = relationship("Project", back_populates="owner", cascade="all, delete-orphan")
    datasets = relationship("Dataset", back_populates="owner", cascade="all, delete-orphan")
    experiments = relationship("MLExperiment", back_populates="owner", cascade="all, delete-orphan")
    predictions = relationship("Prediction", back_populates="user", cascade="all, delete-orphan")
    reports = relationship("GeneratedReport", back_populates="user", cascade="all, delete-orphan")


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(150), nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    owner = relationship("User", back_populates="projects")
    datasets = relationship("Dataset", back_populates="project")
    experiments = relationship("MLExperiment", back_populates="project")
    reports = relationship("GeneratedReport", back_populates="project")


class Dataset(Base):
    __tablename__ = "datasets"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="SET NULL"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_size = Column(Integer, default=0)
    row_count = Column(Integer, default=0)
    column_count = Column(Integer, default=0)
    file_format = Column(String(20), default="csv")
    is_preprocessed = Column(Boolean, default=False)
    preprocessed_path = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    owner = relationship("User", back_populates="datasets")
    project = relationship("Project", back_populates="datasets")
    columns = relationship("DatasetColumn", back_populates="dataset", cascade="all, delete-orphan")
    preprocessing_logs = relationship("PreprocessingLog", back_populates="dataset", cascade="all, delete-orphan")
    experiments = relationship("MLExperiment", back_populates="dataset", cascade="all, delete-orphan")


class DatasetColumn(Base):
    __tablename__ = "dataset_columns"

    id = Column(Integer, primary_key=True, index=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False)
    column_name = Column(String(255), nullable=False)
    data_type = Column(String(50), nullable=False)
    inferred_type = Column(String(50), nullable=False)  # numerical, categorical, text, datetime
    missing_count = Column(Integer, default=0)
    unique_count = Column(Integer, default=0)
    sample_values = Column(JSON, nullable=True)
    statistics = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    dataset = relationship("Dataset", back_populates="columns")


class PreprocessingLog(Base):
    __tablename__ = "preprocessing_logs"

    id = Column(Integer, primary_key=True, index=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    operations_applied = Column(JSON, nullable=False)
    rows_before = Column(Integer, nullable=False)
    rows_after = Column(Integer, nullable=False)
    columns_before = Column(Integer, nullable=False)
    columns_after = Column(Integer, nullable=False)
    summary = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    dataset = relationship("Dataset", back_populates="preprocessing_logs")


class MLExperiment(Base):
    __tablename__ = "ml_experiments"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="SET NULL"), nullable=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(200), nullable=False)
    task_type = Column(String(50), nullable=False)  # classification, regression, clustering
    target_column = Column(String(255), nullable=True)
    feature_columns = Column(JSON, nullable=False)
    status = Column(String(50), default="pending")  # pending, running, completed, failed
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    owner = relationship("User", back_populates="experiments")
    project = relationship("Project", back_populates="experiments")
    dataset = relationship("Dataset", back_populates="experiments")
    trained_models = relationship("TrainedModel", back_populates="experiment", cascade="all, delete-orphan")


class TrainedModel(Base):
    __tablename__ = "trained_models"

    id = Column(Integer, primary_key=True, index=True)
    experiment_id = Column(Integer, ForeignKey("ml_experiments.id", ondelete="CASCADE"), nullable=False)
    model_name = Column(String(200), nullable=False)
    algorithm = Column(String(100), nullable=False)
    hyperparameters = Column(JSON, nullable=True)
    model_path = Column(String(500), nullable=False)
    is_best = Column(Boolean, default=False)
    training_duration_seconds = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    experiment = relationship("MLExperiment", back_populates="trained_models")
    metrics = relationship("ModelMetric", back_populates="model", cascade="all, delete-orphan")
    predictions = relationship("Prediction", back_populates="model", cascade="all, delete-orphan")
    xai_explanations = relationship("XAIExplanation", back_populates="model", cascade="all, delete-orphan")
    recommendations = relationship("Recommendation", back_populates="model", cascade="all, delete-orphan")


class ModelMetric(Base):
    __tablename__ = "model_metrics"

    id = Column(Integer, primary_key=True, index=True)
    model_id = Column(Integer, ForeignKey("trained_models.id", ondelete="CASCADE"), nullable=False)
    metric_name = Column(String(100), nullable=False)
    metric_value = Column(Float, nullable=False)
    dataset_split = Column(String(50), default="test")
    additional_info = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    model = relationship("TrainedModel", back_populates="metrics")


class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, index=True)
    model_id = Column(Integer, ForeignKey("trained_models.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    input_data = Column(JSON, nullable=False)
    prediction_result = Column(JSON, nullable=False)
    confidence_score = Column(Float, nullable=True)
    explanation_summary = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    model = relationship("TrainedModel", back_populates="predictions")
    user = relationship("User", back_populates="predictions")
    xai_explanations = relationship("XAIExplanation", back_populates="prediction", cascade="all, delete-orphan")
    recommendations = relationship("Recommendation", back_populates="prediction", cascade="all, delete-orphan")


class XAIExplanation(Base):
    __tablename__ = "xai_explanations"

    id = Column(Integer, primary_key=True, index=True)
    model_id = Column(Integer, ForeignKey("trained_models.id", ondelete="CASCADE"), nullable=False)
    prediction_id = Column(Integer, ForeignKey("predictions.id", ondelete="CASCADE"), nullable=True)
    explanation_type = Column(String(50), nullable=False)  # shap_global, shap_local, lime_local
    explanation_data = Column(JSON, nullable=False)
    natural_language_explanation = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    model = relationship("TrainedModel", back_populates="xai_explanations")
    prediction = relationship("Prediction", back_populates="xai_explanations")


class Recommendation(Base):
    __tablename__ = "recommendations"

    id = Column(Integer, primary_key=True, index=True)
    model_id = Column(Integer, ForeignKey("trained_models.id", ondelete="CASCADE"), nullable=False)
    prediction_id = Column(Integer, ForeignKey("predictions.id", ondelete="CASCADE"), nullable=True)
    title = Column(String(255), nullable=False)
    category = Column(String(100), default="business")
    priority_level = Column(String(20), default="MEDIUM")  # HIGH, MEDIUM, LOW
    risk_level = Column(String(50), default="MODERATE")
    influencing_factors = Column(JSON, nullable=True)
    suggested_actions = Column(JSON, nullable=True)
    decision_summary = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    model = relationship("TrainedModel", back_populates="recommendations")
    prediction = relationship("Prediction", back_populates="recommendations")


class GeneratedReport(Base):
    __tablename__ = "generated_reports"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="SET NULL"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    report_type = Column(String(20), nullable=False)  # pdf, excel, json
    title = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_size = Column(Integer, default=0)
    status = Column(String(50), default="completed")
    created_at = Column(DateTime(timezone=True), default=utc_now)

    project = relationship("Project", back_populates="reports")
    user = relationship("User", back_populates="reports")


class PowerBIFeatureImportance(Base):
    __tablename__ = "powerbi_shap_feature_importance"

    id = Column(Integer, primary_key=True, index=True)
    model_id = Column(Integer, ForeignKey("trained_models.id", ondelete="CASCADE"), nullable=False)
    model_name = Column(String(200), nullable=False)
    algorithm = Column(String(100), nullable=False)
    feature_name = Column(String(255), nullable=False)
    importance_score = Column(Float, nullable=False, default=0.0)
    mean_abs_shap = Column(Float, nullable=False, default=0.0)
    impact_direction = Column(String(50), default="positive")
    feature_rank = Column(Integer, default=1)
    created_at = Column(DateTime(timezone=True), default=utc_now)

