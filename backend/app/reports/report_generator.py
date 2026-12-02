import os
import time
import pandas as pd
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from fastapi import HTTPException

# ReportLab for PDF
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from backend.app.models.models import (
    GeneratedReport, Dataset, TrainedModel, MLExperiment, ModelMetric, Recommendation
)
from backend.app.core.config import settings

def generate_pdf_report(
    report_title: str,
    dataset: Optional[Dataset],
    model: Optional[TrainedModel],
    metrics: List[Dict[str, Any]],
    top_features: List[Dict[str, Any]],
    recommendations: List[Dict[str, Any]],
    output_path: str
) -> str:
    doc = SimpleDocTemplate(
        output_path,
        pagesize=letter,
        rightMargin=40,
        leftMargin=40,
        topMargin=40,
        bottomMargin=40
    )
    styles = getSampleStyleSheet()

    # Custom styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontSize=20,
        leading=24,
        textColor=colors.HexColor('#1E293B'),
        spaceAfter=10
    )
    h2_style = ParagraphStyle(
        'SectionHeading',
        parent=styles['Heading2'],
        fontSize=13,
        leading=16,
        textColor=colors.HexColor('#0F172A'),
        spaceBefore=14,
        spaceAfter=6
    )
    body_style = ParagraphStyle(
        'Body',
        parent=styles['Normal'],
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor('#334155')
    )

    story = []

    # Title & Metadata
    story.append(Paragraph(f"<b>{report_title}</b>", title_style))
    story.append(Paragraph(f"<i>Generated on {time.strftime('%Y-%m-%d %H:%M:%S')} UTC | Explainable AI Analytics Framework</i>", body_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#3B82F6'), spaceBefore=8, spaceAfter=14))

    # Section 1: Executive Summary
    story.append(Paragraph("<b>1. Executive Summary</b>", h2_style))
    summary_text = (
        "This analytical report presents comprehensive findings from automated machine learning model evaluation, "
        "Explainable AI (SHAP / LIME) attribution analysis, and intelligent decision support recommendations. "
        "All metrics and feature attributions are derived from real dataset evaluations."
    )
    story.append(Paragraph(summary_text, body_style))
    story.append(Spacer(1, 10))

    # Section 2: Dataset Profile
    if dataset:
        story.append(Paragraph("<b>2. Dataset Profiling Summary</b>", h2_style))
        ds_data = [
            ["Metric", "Value"],
            ["Dataset Name", dataset.name],
            ["Total Records", str(dataset.row_count)],
            ["Total Columns", str(dataset.column_count)],
            ["Preprocessed", "Yes" if dataset.is_preprocessed else "No"],
            ["File Format", dataset.file_format.upper()]
        ]
        t_ds = Table(ds_data, colWidths=[200, 300])
        t_ds.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#F1F5F9')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor('#0F172A')),
            ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold' if True else 'Helvetica'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
            ('PADDING', (0, 0), (-1, -1), 5),
        ]))
        story.append(t_ds)
        story.append(Spacer(1, 12))

    # Section 3: Model Performance
    if model:
        story.append(Paragraph("<b>3. Model Performance & Evaluation</b>", h2_style))
        story.append(Paragraph(f"Trained Model: <b>{model.model_name}</b> (Algorithm: <i>{model.algorithm}</i>)", body_style))
        story.append(Spacer(1, 6))

        if metrics:
            m_rows = [["Evaluation Metric", "Score", "Dataset Split"]]
            for m in metrics:
                m_rows.append([str(m.get("metric_name", "")), str(m.get("metric_value", "")), str(m.get("dataset_split", "test"))])
            
            t_m = Table(m_rows, colWidths=[200, 150, 150])
            t_m.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#3B82F6')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
                ('PADDING', (0, 0), (-1, -1), 5),
                ('FONTSIZE', (0, 0), (-1, -1), 9),
            ]))
            story.append(t_m)
            story.append(Spacer(1, 12))

    # Section 4: Explainable AI
    if top_features:
        story.append(Paragraph("<b>4. Explainable AI: Feature Attribution (SHAP)</b>", h2_style))
        story.append(Paragraph("Mean absolute SHAP value quantifying global predictive power per feature:", body_style))
        story.append(Spacer(1, 6))

        x_rows = [["Feature Name", "Mean |SHAP| Importance", "Attribution Direction"]]
        for f in top_features[:6]:
            x_rows.append([
                str(f.get("feature", "")), 
                str(f.get("importance", f.get("mean_abs_shap", "N/A"))), 
                str(f.get("impact_direction", "positive"))
            ])
        
        t_x = Table(x_rows, colWidths=[200, 150, 150])
        t_x.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#0F172A')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
            ('PADDING', (0, 0), (-1, -1), 5),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
        ]))
        story.append(t_x)
        story.append(Spacer(1, 12))

    # Section 5: Decision Support Recommendations
    if recommendations:
        story.append(Paragraph("<b>5. Intelligent Decision Support Recommendations</b>", h2_style))
        for idx, rec in enumerate(recommendations[:3], 1):
            prio = rec.get("priority_level", "MEDIUM")
            prio_color = "#DC2626" if prio == "HIGH" else "#D97706" if prio == "MEDIUM" else "#16A34A"
            story.append(Paragraph(
                f"<b>{idx}. {rec.get('title', 'Recommendation')}</b> [<font color='{prio_color}'>Priority: {prio}</font>]",
                ParagraphStyle('RecTitle', parent=body_style, fontSize=10, leading=14)
            ))
            story.append(Paragraph(f"<i>Summary:</i> {rec.get('decision_summary', '')}", body_style))
            actions = rec.get("suggested_actions", [])
            if actions:
                for act in actions:
                    story.append(Paragraph(f"&bull; {act}", ParagraphStyle('Bullet', parent=body_style, leftIndent=12)))
            story.append(Spacer(1, 8))

    doc.build(story)
    return output_path

def generate_excel_report(
    dataset: Optional[Dataset],
    model: Optional[TrainedModel],
    metrics: List[Dict[str, Any]],
    top_features: List[Dict[str, Any]],
    recommendations: List[Dict[str, Any]],
    output_path: str
) -> str:
    with pd.ExcelWriter(output_path, engine="openpyxl") as writer:
        # Sheet 1: Overview
        ov_data = {
            "Parameter": ["Report Title", "Generated Date", "Dataset Name", "Records", "Model Name", "Algorithm"],
            "Value": [
                "Explainable AI Framework Analytics Report",
                time.strftime('%Y-%m-%d %H:%M:%S'),
                dataset.name if dataset else "N/A",
                dataset.row_count if dataset else 0,
                model.model_name if model else "N/A",
                model.algorithm if model else "N/A"
            ]
        }
        pd.DataFrame(ov_data).to_excel(writer, sheet_name="Overview", index=False)

        # Sheet 2: Model Metrics
        if metrics:
            pd.DataFrame(metrics).to_excel(writer, sheet_name="Model Metrics", index=False)

        # Sheet 3: Feature Importance
        if top_features:
            pd.DataFrame(top_features).to_excel(writer, sheet_name="XAI Feature Importance", index=False)

        # Sheet 4: Recommendations
        if recommendations:
            clean_recs = []
            for r in recommendations:
                clean_recs.append({
                    "Title": r.get("title"),
                    "Category": r.get("category"),
                    "Priority": r.get("priority_level"),
                    "Risk": r.get("risk_level"),
                    "Decision Summary": r.get("decision_summary"),
                    "Suggested Actions": " | ".join(r.get("suggested_actions", [])) if isinstance(r.get("suggested_actions"), list) else str(r.get("suggested_actions"))
                })
            pd.DataFrame(clean_recs).to_excel(writer, sheet_name="Recommendations", index=False)

    return output_path
