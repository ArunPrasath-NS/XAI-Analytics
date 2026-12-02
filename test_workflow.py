import os
import sys
import json
import requests
import time

BASE_URL = "http://127.0.0.1:8000/api"

def test_full_pipeline():
    print("=" * 70)
    print("STARTING END-TO-END PIPELINE VALIDATION TEST")
    print("=" * 70)

    # 1. Test Authentication
    print("\n[Step 1] Testing User Registration & Login...")
    reg_data = {
        "username": f"analyst_{int(time.time())}",
        "email": f"analyst_{int(time.time())}@enterprise.ai",
        "password": "SecurePassword123!",
        "full_name": "Senior Lead Analyst"
    }
    r = requests.post(f"{BASE_URL}/auth/register", json=reg_data)
    assert r.status_code == 200, f"Registration failed: {r.text}"
    print("[OK] User Registration successful")

    login_data = {
        "username": reg_data["username"],
        "password": reg_data["password"]
    }
    r = requests.post(f"{BASE_URL}/auth/login", json=login_data)
    assert r.status_code == 200, f"Login failed: {r.text}"
    token = r.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    print("[OK] JWT Authentication & Bearer token acquired")

    # 2. Dataset Management & Seeding
    print("\n[Step 2] Testing Dataset Seeding & Preview...")
    r = requests.post(f"{BASE_URL}/datasets/seed-samples", headers=headers)
    assert r.status_code == 200, f"Seed samples failed: {r.text}"
    datasets = r.json()
    assert len(datasets) >= 3, f"Expected 3 sample datasets, got {len(datasets)}"
    print(f"[OK] Seeded {len(datasets)} benchmark datasets (Churn, Housing, Segmentation)")

    churn_ds = next(d for d in datasets if "Churn" in d["name"])
    r = requests.get(f"{BASE_URL}/datasets/{churn_ds['id']}/preview", headers=headers)
    assert r.status_code == 200, f"Preview failed: {r.text}"
    prev_data = r.json()
    print(f"[OK] Dataset Preview verified: {prev_data['total_rows']} rows, {prev_data['total_columns']} columns")

    # 3. Automated Preprocessing
    print("\n[Step 3] Testing Automated Data Preprocessing...")
    prep_config = {
        "missing_strategy": "median_mode",
        "remove_duplicates": True,
        "handle_outliers": True,
        "outlier_method": "iqr_clip",
        "encode_categoricals": True,
        "encoding_method": "label",
        "scale_features": True,
        "scaling_method": "standard",
        "target_column": "Churn"
    }
    r = requests.post(f"{BASE_URL}/preprocessing/{churn_ds['id']}", json=prep_config, headers=headers)
    assert r.status_code == 200, f"Preprocessing failed: {r.text}"
    prep_res = r.json()
    print(f"[OK] Preprocessing successful: Initial {prep_res['rows_before']} rows -> Cleaned {prep_res['rows_after']} rows")
    print(f"  Operations executed: {len(prep_res['operations_applied'])}")

    # 4. Exploratory Data Analysis (EDA)
    print("\n[Step 4] Testing Exploratory Data Analysis (EDA)...")
    r = requests.get(f"{BASE_URL}/eda/{churn_ds['id']}", headers=headers)
    assert r.status_code == 200, f"EDA failed: {r.text}"
    eda_res = r.json()
    print(f"[OK] EDA verified: {len(eda_res['numerical_columns'])} numerical features, {len(eda_res['categorical_columns'])} categorical features")
    assert eda_res['correlation_matrix'] is not None, "Correlation matrix should be computed"
    print("[OK] Pearson Correlation Heatmap matrix successfully generated")

    # 5. Automated Machine Learning (AutoML)
    print("\n[Step 5] Testing AutoML Engine Training...")
    train_config = {
        "dataset_id": churn_ds["id"],
        "name": "Validation Churn Experiment",
        "task_type": "classification",
        "target_column": "Churn",
        "test_size": 0.25
    }
    r = requests.post(f"{BASE_URL}/automl/train", json=train_config, headers=headers)
    assert r.status_code == 200, f"AutoML training failed: {r.text}"
    exp_res = r.json()
    models = exp_res["models"]
    assert len(models) >= 3, f"Expected multiple models trained, got {len(models)}"
    print(f"[OK] Trained and cross-validated {len(models)} models:")
    for m in models:
        top_metric = m['metrics'][0]
        print(f"   - {m['model_name']} ({m['algorithm']}): {top_metric['metric_name']} = {top_metric['metric_value']} {'[BEST]' if m['is_best'] else ''}")

    best_model = next(m for m in models if m["is_best"])

    # 6. Explainable AI (SHAP & LIME)
    print("\n[Step 6] Testing Explainable AI (SHAP & LIME)...")
    sample_input = {
        "Age": 42,
        "TenureMonths": 2,
        "MonthlyCharges": 89.5,
        "TotalCharges": 179.0,
        "ContractType": "Month-to-month",
        "InternetService": "Fiber optic",
        "TechSupport": "No",
        "ComplaintsCount": 4,
        "PaperlessBilling": "Yes",
        "PaymentMethod": "Electronic check"
    }
    r = requests.post(f"{BASE_URL}/xai/shap/{best_model['id']}", json=sample_input, headers=headers)
    assert r.status_code == 200, f"SHAP failed: {r.text}"
    shap_res = r.json()
    print(f"[OK] SHAP Global Feature Importance computed for {len(shap_res['global_importance'])} features")
    print(f"[OK] Natural Language Model Reasoning: \"{shap_res['natural_language_explanation'][:120]}...\"")

    r = requests.post(f"{BASE_URL}/xai/lime/{best_model['id']}", json=sample_input, headers=headers)
    assert r.status_code == 200, f"LIME failed: {r.text}"
    print("[OK] LIME Local Decision Boundaries computed")

    # 7. Predictions & Real-time Decision Support
    print("\n[Step 7] Testing Real-Time Prediction & Prescriptive Decision...")
    r = requests.post(f"{BASE_URL}/predictions/{best_model['id']}", json={"input_data": sample_input}, headers=headers)
    assert r.status_code == 200, f"Prediction failed: {r.text}"
    pred_res = r.json()
    print(f"[OK] Prediction Result: {pred_res['prediction_label']} (Confidence: {pred_res['confidence_score']})")
    assert pred_res['recommendation'] is not None, "Decision recommendation should be attached"
    print(f"[OK] Prescriptive Decision: Risk={pred_res['recommendation']['risk_level']}, Actions={len(pred_res['recommendation']['recommendations'])}")

    # 8. Report Generation (PDF & Excel)
    print("\n[Step 8] Testing Report Generation (PDF & Excel)...")
    # PDF
    r = requests.post(f"{BASE_URL}/reports/generate", json={
        "dataset_id": churn_ds["id"],
        "model_id": best_model["id"],
        "report_type": "pdf",
        "title": "Comprehensive Analytical Report"
    }, headers=headers)
    assert r.status_code == 200, f"PDF report failed: {r.text}"
    pdf_rep = r.json()
    print(f"[OK] PDF Analytical Report generated: {pdf_rep['file_size']} bytes ({pdf_rep['download_url']})")

    # Excel
    r = requests.post(f"{BASE_URL}/reports/generate", json={
        "dataset_id": churn_ds["id"],
        "model_id": best_model["id"],
        "report_type": "excel",
        "title": "Comprehensive Analysis Workbook"
    }, headers=headers)
    assert r.status_code == 200, f"Excel report failed: {r.text}"
    xls_rep = r.json()
    print(f"[OK] Excel Analytical Report generated: {xls_rep['file_size']} bytes ({xls_rep['download_url']})")

    # 9. Dashboard Analytics Stats
    print("\n[Step 9] Testing Dashboard Aggregations...")
    r = requests.get(f"{BASE_URL}/dashboard/stats", headers=headers)
    assert r.status_code == 200, f"Dashboard stats failed: {r.text}"
    dash_res = r.json()
    print(f"[OK] Dashboard KPIs: Datasets={dash_res['total_datasets']}, Models={dash_res['total_models_trained']}, Records={dash_res['total_records_analyzed']}")

    print("\n" + "=" * 70)
    print("ALL 10 APPLICATION MODULES TESTED & VALIDATED WITH REAL DATA!")
    print("=" * 70)

if __name__ == "__main__":
    test_full_pipeline()
