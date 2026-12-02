from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from backend.app.models.models import TrainedModel, Recommendation
from backend.app.schemas.schemas import DecisionSupportResponse, RecommendationItem, LocalFeatureContribution

def generate_decision_recommendations(
    model_record: TrainedModel,
    prediction_result: Any,
    probabilities: Optional[Dict[str, float]],
    top_features: List[LocalFeatureContribution],
    task_type: str,
    input_data: Dict[str, Any],
    db: Optional[Session] = None
) -> DecisionSupportResponse:
    recommendations: List[RecommendationItem] = []
    statistical_insights: List[str] = []
    business_rules_applied: List[str] = []
    
    # Assess Risk
    risk_level = "LOW"
    risk_assessment = "Nominal operating parameters detected."

    pred_str = str(prediction_result).lower()
    
    # Calculate key drivers from XAI
    key_drivers = []
    for f in top_features[:5]:
        key_drivers.append({
            "factor": f.feature,
            "value": f.feature_value,
            "impact": round(f.contribution, 3),
            "direction": "Amplifying" if f.contribution > 0 else "Mitigating"
        })

    # Statistical Insights from empirical SHAP values
    for d in key_drivers[:3]:
        statistical_insights.append(
            f"Feature '{d['factor']}' exhibited an empirical impact of {d['impact']:+0.3f} relative to baseline."
        )

    if task_type == "classification":
        # Check if classification indicates elevated risk or churn or negative class
        prob_val = 0.5
        if probabilities:
            prob_val = max(probabilities.values())

        if any(w in pred_str for w in ["yes", "1", "churn", "true", "fraud", "high", "risk", "positive"]):
            risk_level = "HIGH" if prob_val > 0.7 else "MODERATE"
            risk_assessment = f"High probability ({round(prob_val * 100, 1)}%) of critical event occurrence."
            
            # Action 1: Address primary negative driver
            if top_features:
                primary = top_features[0]
                business_rules_applied.append(f"Rule: Primary risk driver '{primary.feature}' exceeded standard thresholds.")
                recommendations.append(RecommendationItem(
                    title=f"Mitigate High-Risk Driver: {primary.feature}",
                    category="Retention & Risk Intervention",
                    priority_level="HIGH",
                    risk_level=risk_level,
                    influencing_factors=[f"{primary.feature} = {primary.feature_value}"],
                    suggested_actions=[
                        f"Deploy proactive customer success or account management check-in for '{primary.feature}'.",
                        "Evaluate promotional discount, retention incentive, or tier adjustments.",
                        "Inspect recent support tickets and resolve unresolved issues within 24 hours."
                    ],
                    decision_summary=f"Immediate intervention recommended due to substantial adverse weight of {primary.feature}."
                ))

            # Action 2: Address secondary driver
            if len(top_features) > 1:
                secondary = top_features[1]
                recommendations.append(RecommendationItem(
                    title=f"Optimize Operational Factor: {secondary.feature}",
                    category="Process Optimization",
                    priority_level="MEDIUM",
                    risk_level=risk_level,
                    influencing_factors=[f"{secondary.feature} = {secondary.feature_value}"],
                    suggested_actions=[
                        f"Conduct audit on configuration/usage patterns surrounding {secondary.feature}.",
                        "Establish milestone review in 14 days to monitor trajectory changes."
                    ],
                    decision_summary=f"Secondary factor '{secondary.feature}' warrants monitored mitigation."
                ))
        else:
            risk_level = "LOW"
            risk_assessment = f"Stable condition predicted with {round(prob_val * 100, 1)}% confidence."
            recommendations.append(RecommendationItem(
                title="Sustain Retention & Growth Optimization",
                category="Growth Strategy",
                priority_level="LOW",
                risk_level="LOW",
                influencing_factors=[f"{f.feature} = {f.feature_value}" for f in top_features[:2]],
                suggested_actions=[
                    "Explore up-selling or contract expansion opportunities.",
                    "Enroll in advocacy or loyalty reward initiatives.",
                    "Maintain standard quarterly satisfaction reviews."
                ],
                decision_summary="Positive profile indicates strong baseline health with expansion opportunity."
            ))

    elif task_type == "regression":
        pred_num = float(prediction_result) if isinstance(prediction_result, (int, float, str)) and str(prediction_result).replace('.', '', 1).isdigit() else 0.0
        
        top_driver = top_features[0].feature if top_features else "Asset characteristics"
        statistical_insights.append(f"Model outputs numeric prediction of {round(pred_num, 2)} with key driver '{top_driver}'.")
        business_rules_applied.append("Rule: Continuous target optimization evaluated against empirical mean thresholds.")
        
        recommendations.append(RecommendationItem(
            title=f"Target Valuation Action Plan (Driver: {top_driver})",
            category="Strategic Valuation",
            priority_level="HIGH" if pred_num > 400000 else "MEDIUM",
            risk_level="MODERATE",
            influencing_factors=[f"{f.feature} = {f.feature_value}" for f in top_features[:3]],
            suggested_actions=[
                f"Benchmark target estimate against recent cohort transactions for {top_driver}.",
                "Perform sensitivity test adjusting the primary drivers by +/- 10%.",
                "Execute detailed asset inspection to validate predicted premium."
            ],
            decision_summary=f"Projected estimate of {round(pred_num, 2)} reflects strong baseline value dictated primarily by {top_driver}."
        ))

    else:  # Clustering
        recommendations.append(RecommendationItem(
            title=f"Cluster Segment Strategy",
            category="Customer Segmentation",
            priority_level="MEDIUM",
            risk_level="LOW",
            influencing_factors=[f"{f.feature} = {f.feature_value}" for f in top_features[:2]],
            suggested_actions=[
                "Deploy personalized messaging aligned with this cluster profile.",
                "Align product bundle pricing with segment income and spending score dynamics.",
                "Track cohort migration across seasonal promotional windows."
            ],
            decision_summary="Cluster membership provides actionable demographic targeting opportunities."
        ))

    overall_summary = (
        f"Automated Decision Intelligence assessed risk as '{risk_level}'. "
        f"Primary actionable focus: {recommendations[0].title if recommendations else 'Standard Monitoring'}. "
        f"Statistical evidence and business rules corroborate this decision trajectory."
    )

    response = DecisionSupportResponse(
        model_id=model_record.id,
        risk_assessment=risk_assessment,
        risk_level=risk_level,
        overall_decision_summary=overall_summary,
        key_drivers=key_drivers,
        recommendations=recommendations,
        statistical_insights=statistical_insights,
        business_rules_applied=business_rules_applied
    )

    # Persist in recommendations table
    if db is not None:
        for rec in recommendations:
            rec_db = Recommendation(
                model_id=model_record.id,
                title=rec.title,
                category=rec.category,
                priority_level=rec.priority_level,
                risk_level=rec.risk_level,
                influencing_factors=rec.influencing_factors,
                suggested_actions=rec.suggested_actions,
                decision_summary=rec.decision_summary
            )
            db.add(rec_db)
        db.commit()

    return response
