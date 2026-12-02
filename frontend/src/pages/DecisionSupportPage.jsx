import React, { useEffect, useState } from 'react';
import { 
  Compass, AlertTriangle, ShieldCheck, CheckCircle2, 
  ArrowRight, Sparkles, AlertCircle, FileText, Check 
} from 'lucide-react';
import { automlAPI, decisionSupportAPI } from '../services/api';
import { useApp } from '../context/AppContext';

export default function DecisionSupportPage() {
  const [models, setModels] = useState([]);
  const [selectedMId, setSelectedMId] = useState(null);
  const [dsData, setDsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [computing, setComputing] = useState(false);
  const { selectedModelId, setSelectedModelId, notify } = useApp();

  const fetchModels = async () => {
    try {
      setLoading(true);
      const res = await automlAPI.compare();
      const mList = res.data.models || [];
      setModels(mList);
      if (mList.length > 0) {
        const activeId = selectedModelId || mList.find(m => m.is_best)?.model_id || mList[0].model_id;
        setSelectedMId(activeId);
        setSelectedModelId(activeId);
        loadDecisionSupport(activeId);
      }
    } catch (err) {
      console.error(err);
      notify('Failed to load models', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadDecisionSupport = async (modelId) => {
    try {
      setComputing(true);
      const res = await decisionSupportAPI.getRecommendations(modelId);
      setDsData(res.data);
    } catch (err) {
      console.error(err);
      notify('Error generating decision recommendations', 'error');
    } finally {
      setComputing(false);
    }
  };

  useEffect(() => {
    fetchModels();
  }, []);

  const handleSelectModel = (id) => {
    const numId = parseInt(id);
    setSelectedMId(numId);
    setSelectedModelId(numId);
    loadDecisionSupport(numId);
  };

  const getPriorityBadge = (prio) => {
    switch (prio) {
      case 'HIGH':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300';
      case 'MEDIUM':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300';
      default:
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300';
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Intelligent Decision Support Engine
          </h2>
          <p className="text-xs text-slate-500">
            Automated prescription engine bridging machine learning predictions, XAI feature impacts, and operational business rules.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-500">Active Model:</label>
          <select
            value={selectedMId || ''}
            onChange={(e) => handleSelectModel(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {models.map(m => (
              <option key={m.model_id} value={m.model_id}>
                {m.model_name} ({m.algorithm})
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading || computing ? (
        <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-500 font-medium">Synthesizing prescriptive decision recommendations...</p>
        </div>
      ) : !dsData ? (
        <div className="py-12 text-center text-xs text-slate-400">
          No decision support data available. Train a model in AutoML to generate recommendations.
        </div>
      ) : (
        <div className="space-y-8">
          {/* Executive Risk Assessment Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                  <Compass className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Executive Risk Profile</h3>
                  <p className="text-xs text-slate-500">{dsData.risk_assessment}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-medium">Evaluated Risk:</span>
                <span className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase border ${getPriorityBadge(dsData.risk_level)}`}>
                  {dsData.risk_level} Risk
                </span>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              <p className="font-semibold text-slate-900 dark:text-white mb-1">Decision Summary:</p>
              {dsData.overall_decision_summary}
            </div>
          </div>

          {/* Key Drivers from XAI */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Primary Influencing Factors (Ground Truth Attribution)
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {dsData.key_drivers.map((kd, idx) => (
                <div key={idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">{kd.factor}</span>
                    <span className="font-mono text-blue-600 dark:text-blue-400 font-bold">{kd.impact}</span>
                  </div>
                  <p className="text-xs text-slate-500">Benchmark Val: <span className="font-mono text-slate-800 dark:text-slate-200">{String(kd.value)}</span></p>
                  <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {kd.direction} Factor
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Actionable Recommendations List */}
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Prescriptive Decision Action Plan
            </h3>

            <div className="grid grid-cols-1 gap-4">
              {dsData.recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4 hover:border-blue-500/50 transition"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">
                        {idx + 1}
                      </span>
                      <h4 className="text-base font-bold text-slate-900 dark:text-white">{rec.title}</h4>
                      <span className="text-xs text-slate-400 font-mono">({rec.category})</span>
                    </div>

                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getPriorityBadge(rec.priority_level)}`}>
                      {rec.priority_level} Priority
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                    {rec.decision_summary}
                  </p>

                  {/* Action items */}
                  {rec.suggested_actions?.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Recommended Steps:</span>
                      <div className="space-y-1.5">
                        {rec.suggested_actions.map((act, aIdx) => (
                          <div key={aIdx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 p-2 rounded bg-slate-50 dark:bg-slate-800/60">
                            <Check className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                            <span>{act}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Statistical Insights vs Business Rules Distinction */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> Empirical Statistical Insights
              </h4>
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {dsData.statistical_insights.map((si, i) => (
                  <p key={i} className="p-2 rounded bg-blue-50/50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40">
                    &bull; {si}
                  </p>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Operational Business Rules Applied
              </h4>
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {dsData.business_rules_applied.map((br, i) => (
                  <p key={i} className="p-2 rounded bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40">
                    &bull; {br}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
