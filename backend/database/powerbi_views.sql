-- ==============================================================================
-- EXPLAINABLE AI ANALYTICS PLATFORM - POWER BI SQL VIEWS & ANALYTICS PIPELINE
-- Compatible with PostgreSQL, SQLite, and Power BI Direct Query / Import Modes
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. MODEL LEADERBOARD VIEW
-- Power BI Visual Recommendation: Clustered Column Chart
-- X-Axis: model_name, Y-Axis: f1_score / accuracy, Tooltip: algorithm, training_duration_seconds
-- ------------------------------------------------------------------------------
CREATE VIEW IF NOT EXISTS vw_powerbi_model_leaderboard AS
SELECT 
    m.id AS model_id,
    e.id AS experiment_id,
    e.name AS experiment_name,
    e.task_type,
    d.name AS dataset_name,
    m.model_name,
    m.algorithm,
    m.is_best,
    ROUND(m.training_duration_seconds, 3) AS training_duration_seconds,
    ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%accuracy%' THEN met.metric_value END), 4) AS accuracy,
    ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%precision%' THEN met.metric_value END), 4) AS precision_score,
    ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%recall%' THEN met.metric_value END), 4) AS recall_score,
    ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%f1%' THEN met.metric_value END), 4) AS f1_score,
    ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%roc%' THEN met.metric_value END), 4) AS roc_auc,
    ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%mae%' THEN met.metric_value END), 4) AS mae,
    ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%rmse%' THEN met.metric_value END), 4) AS rmse,
    ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%r2%' THEN met.metric_value END), 4) AS r2_score,
    ROUND(MAX(CASE WHEN LOWER(met.metric_name) LIKE '%silhouette%' THEN met.metric_value END), 4) AS silhouette_score,
    m.created_at
FROM trained_models m
JOIN ml_experiments e ON m.experiment_id = e.id
LEFT JOIN datasets d ON e.dataset_id = d.id
LEFT JOIN model_metrics met ON m.id = met.model_id
GROUP BY m.id, e.id, e.name, e.task_type, d.name, m.model_name, m.algorithm, m.is_best, m.training_duration_seconds, m.created_at;

-- ------------------------------------------------------------------------------
-- 2. PREDICTIONS MONITORING & RISK AUDIT VIEW
-- Power BI Visual Recommendation: Donut Chart (risk_tier) & Line/Area Timeline
-- ------------------------------------------------------------------------------
CREATE VIEW IF NOT EXISTS vw_powerbi_predictions_monitoring AS
SELECT 
    p.id AS prediction_id,
    p.model_id,
    m.model_name,
    m.algorithm,
    e.task_type,
    p.user_id,
    ROUND(p.confidence_score, 4) AS confidence_score,
    CASE 
        WHEN p.confidence_score >= 0.70 THEN 'HIGH_CONFIDENCE'
        WHEN p.confidence_score >= 0.40 THEN 'MODERATE_CONFIDENCE'
        ELSE 'LOW_CONFIDENCE'
    END AS confidence_tier,
    CASE 
        WHEN p.confidence_score >= 0.65 THEN 'HIGH_RISK'
        WHEN p.confidence_score >= 0.35 THEN 'MODERATE_RISK'
        ELSE 'LOW_RISK'
    END AS risk_tier,
    p.created_at
FROM predictions p
JOIN trained_models m ON p.model_id = m.id
JOIN ml_experiments e ON m.experiment_id = e.id;

-- ------------------------------------------------------------------------------
-- 3. PRESCRIPTIVE DECISION SUPPORT & GOVERNANCE VIEW
-- Power BI Visual Recommendation: Matrix or Table Visual
-- Rows: priority_level, Columns: category, Values: Count of decisions
-- ------------------------------------------------------------------------------
CREATE VIEW IF NOT EXISTS vw_powerbi_prescriptive_decisions AS
SELECT 
    r.id AS recommendation_id,
    r.model_id,
    m.model_name,
    r.prediction_id,
    r.title,
    r.category,
    r.priority_level,
    r.risk_level,
    r.decision_summary,
    r.created_at
FROM recommendations r
JOIN trained_models m ON r.model_id = m.id;

-- ------------------------------------------------------------------------------
-- 4. DATASET INVENTORY & PROFILING VIEW
-- Power BI Visual Recommendation: Summary KPI Card & Multi-Row Card
-- ------------------------------------------------------------------------------
CREATE VIEW IF NOT EXISTS vw_powerbi_dataset_inventory AS
SELECT 
    d.id AS dataset_id,
    d.user_id,
    d.name AS dataset_name,
    d.row_count,
    d.column_count,
    d.file_format,
    d.is_preprocessed,
    COUNT(c.id) AS registered_columns,
    d.created_at
FROM datasets d
LEFT JOIN dataset_columns c ON d.id = c.dataset_id
GROUP BY d.id, d.user_id, d.name, d.row_count, d.column_count, d.file_format, d.is_preprocessed, d.created_at;
