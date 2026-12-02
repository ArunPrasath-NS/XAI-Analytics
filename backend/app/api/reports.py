import os
import time
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from typing import List

from backend.app.core.database import get_db
from backend.app.api.auth import get_current_user
from backend.app.models.models import (
    GeneratedReport, Dataset, TrainedModel, MLExperiment, User, ModelMetric, Recommendation
)
from backend.app.schemas.schemas import ReportGenerateRequest, ReportResponse
from backend.app.reports.report_generator import generate_pdf_report, generate_excel_report
from backend.app.core.config import settings
from backend.app.xai.xai_engine import compute_model_xai

router = APIRouter(prefix="/reports", tags=["Reports"])

@router.post("/generate", response_model=ReportResponse)
def create_report(
    req: ReportGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    dataset = None
    if req.dataset_id:
        dataset = db.query(Dataset).filter(Dataset.id == req.dataset_id, Dataset.user_id == current_user.id).first()
    
    model = None
    metrics_list = []
    top_features = []
    recs_list = []

    if req.model_id:
        model = db.query(TrainedModel).join(MLExperiment).filter(
            TrainedModel.id == req.model_id, MLExperiment.user_id == current_user.id
        ).first()
        if model:
            if not dataset and model.experiment and model.experiment.dataset:
                dataset = model.experiment.dataset
            
            # Fetch real metrics
            for m in model.metrics:
                metrics_list.append({
                    "metric_name": m.metric_name,
                    "metric_value": m.metric_value,
                    "dataset_split": m.dataset_split
                })
            
            # Compute real XAI features
            try:
                xai_res = compute_model_xai(model, dataset=dataset)
                top_features = [f.dict() for f in xai_res.global_importance[:8]]
            except Exception:
                pass

            # Fetch recommendations
            saved_recs = db.query(Recommendation).filter(Recommendation.model_id == model.id).all()
            for r in saved_recs:
                recs_list.append({
                    "title": r.title,
                    "category": r.category,
                    "priority_level": r.priority_level,
                    "risk_level": r.risk_level,
                    "decision_summary": r.decision_summary,
                    "suggested_actions": r.suggested_actions
                })

    report_title = req.title or f"Analytical Report - {dataset.name if dataset else 'Overview'}"
    timestamp = int(time.time())

    user_rep_dir = os.path.join(settings.REPORTS_DIR, f"user_{current_user.id}")
    os.makedirs(user_rep_dir, exist_ok=True)

    if req.report_type.lower() == "excel":
        file_name = f"report_{timestamp}.xlsx"
        file_path = os.path.join(user_rep_dir, file_name)
        generate_excel_report(dataset, model, metrics_list, top_features, recs_list, file_path)
    else:  # PDF default
        file_name = f"report_{timestamp}.pdf"
        file_path = os.path.join(user_rep_dir, file_name)
        generate_pdf_report(report_title, dataset, model, metrics_list, top_features, recs_list, file_path)

    file_size = os.path.getsize(file_path)

    report_rec = GeneratedReport(
        project_id=req.project_id,
        user_id=current_user.id,
        report_type=req.report_type.lower(),
        title=report_title,
        file_path=file_path,
        file_size=file_size,
        status="completed"
    )
    db.add(report_rec)
    db.commit()
    db.refresh(report_rec)

    return ReportResponse(
        id=report_rec.id,
        title=report_rec.title,
        report_type=report_rec.report_type,
        file_path=report_rec.file_path,
        file_size=report_rec.file_size,
        status=report_rec.status,
        download_url=f"/api/reports/download/{report_rec.id}",
        created_at=report_rec.created_at
    )

@router.get("", response_model=List[ReportResponse])
def list_reports(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    reports = db.query(GeneratedReport).filter(GeneratedReport.user_id == current_user.id).order_by(GeneratedReport.created_at.desc()).all()
    return [
        ReportResponse(
            id=r.id,
            title=r.title,
            report_type=r.report_type,
            file_path=r.file_path,
            file_size=r.file_size,
            status=r.status,
            download_url=f"/api/reports/download/{r.id}",
            created_at=r.created_at
        )
        for r in reports
    ]

@router.get("/download/{report_id}")
def download_report(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    rep = db.query(GeneratedReport).filter(GeneratedReport.id == report_id, GeneratedReport.user_id == current_user.id).first()
    from backend.app.core.database import resolve_backend_path
    resolved_report_path = resolve_backend_path(rep.file_path) if rep else None
    if not rep or not resolved_report_path or not os.path.exists(resolved_report_path):
        raise HTTPException(status_code=404, detail="Report file not found.")

    media_type = "application/pdf" if rep.report_type == "pdf" else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    filename = os.path.basename(resolved_report_path)
    return FileResponse(resolved_report_path, media_type=media_type, filename=filename)
