# XAI Analytics Platform

**Enterprise-ready explainable AI platform for automated data analysis, machine learning, prediction, and decision support**

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![SQLite](https://img.shields.io/badge/SQLite-Database-003B57?logo=sqlite&logoColor=white)](https://sqlite.org/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

XAI Analytics Platform is a full-stack data science application that takes a raw CSV or Excel dataset through profiling, preprocessing, exploratory analysis, automated machine learning, model explanation, prediction, reporting, and prescriptive decision support.

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="XAI Analytics Platform dashboard" width="100%">
</p>

## Highlights

- **Dataset management**: CSV/Excel upload, schema detection, previews, benchmark datasets, and isolated user workspaces.
- **Automated preprocessing**: Missing-value treatment, deduplication, outlier handling, encoding, and feature scaling.
- **Exploratory analysis**: Statistical summaries, correlation heatmaps, histograms, box plots, and categorical distributions.
- **AutoML**: Classification, regression, and clustering with cross-validation and model leaderboards.
- **Explainable AI**: SHAP global/local explanations and LIME local decision boundaries.
- **Decision support**: Risk classification, key-driver extraction, and prioritized recommendations.
- **Prediction Studio**: Dynamic inference forms, confidence scores, live explanations, and prediction history.
- **Reporting**: Downloadable PDF and Excel reports.
- **Power BI**: OData/REST feeds, generated `.pbids` files, and Power Query M scripts.
- **AI assistant**: Context-aware analytics chatbot for datasets, models, explanations, and recommendations.

## Screenshots

| Dashboard | AutoML |
|---|---|
| <img src="docs/screenshots/dashboard.png" alt="Dashboard" width="100%"> | <img src="docs/screenshots/automl.png" alt="AutoML" width="100%"> |

| Explainable AI | Prediction Studio |
|---|---|
| <img src="docs/screenshots/xai.png" alt="Explainable AI" width="100%"> | <img src="docs/screenshots/predictions.png" alt="Prediction Studio" width="100%"> |

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS, Recharts, React Router, Axios |
| Backend | Python, FastAPI, Uvicorn, Pydantic, SQLAlchemy |
| Database | SQLite with PostgreSQL-compatible schema support |
| Machine Learning | Scikit-learn, XGBoost, Pandas, NumPy, SciPy, Joblib |
| Explainability | SHAP, LIME |
| Reporting | ReportLab, OpenPyXL |
| Security | Bcrypt password hashing, JWT authentication |

## Architecture

```text
React/Vite Frontend
        |
        | REST API
        v
FastAPI Backend
        |
        +-- Dataset & Preprocessing Services
        +-- EDA and Analytics Engine
        +-- AutoML Training Pipeline
        +-- SHAP / LIME XAI Engine
        +-- Prediction & Decision Engine
        +-- PDF / Excel Report Services
        |
        v
SQLite / PostgreSQL
```

## Key ML Capabilities

- Random Forest
- XGBoost
- Gradient Boosting
- Logistic Regression
- Linear Regression
- Decision Trees
- K-Means
- Agglomerative Clustering

Evaluation metrics include accuracy, precision, recall, F1, ROC-AUC, MAE, MSE, RMSE, R-squared, silhouette score, and Davies-Bouldin index.

## Quick Start

### Windows: one-click setup

1. Run `install.bat`.
2. Run `start.bat`.
3. Open `http://127.0.0.1:5173`.

### Manual setup

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt

python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Backend documentation is available at `http://127.0.0.1:8000/docs`.

## Demo Credentials

```text
Username: demo_analyst
Password: DemoPass123!
```

## Validation

Run the end-to-end workflow validation while the backend is running:

```powershell
python test_workflow.py
```

The test exercises authentication, dataset seeding, preprocessing, EDA, AutoML, SHAP, LIME, predictions, recommendation generation, reports, and dashboard analytics.

## Project Structure

```text
backend/
  app/
    analytics/       # EDA and decision support
    api/             # FastAPI routes
    core/            # Configuration and security
    ml/              # AutoML pipelines
    models/          # Database models
    reports/         # PDF and Excel generation
    schemas/         # Pydantic schemas
    services/        # Dataset and preprocessing logic
    xai/             # SHAP and LIME explanations
  main.py
frontend/
  src/
    pages/           # Application screens
    layouts/         # Navigation shell
    context/         # Authentication and state
    services/        # API client
docs/screenshots/
test_workflow.py
```

## Resume Summary

> Designed and developed a full-stack Explainable AI analytics platform using React, FastAPI, SQLAlchemy, Scikit-learn, XGBoost, SHAP, and LIME. Implemented dataset profiling and preprocessing, EDA, AutoML model comparison, model interpretation, real-time predictions, prescriptive recommendations, PDF/Excel reporting, JWT authentication, and Power BI integration.

## License

This project is available for educational and portfolio use.
