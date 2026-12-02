import React, { useEffect, useState } from 'react';
import { 
  Calculator, Sparkles, CheckCircle2, AlertTriangle, 
  ArrowRight, Compass, ShieldCheck, History, Sliders 
} from 'lucide-react';
import { automlAPI, predictionAPI, datasetAPI } from '../services/api';
import { useApp } from '../context/AppContext';

export default function PredictionsPage() {
  const [models, setModels] = useState([]);
  const [selectedMId, setSelectedMId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [predicting, setPredicting] = useState(false);
  const [formData, setFormData] = useState({});
  const [featuresList, setFeaturesList] = useState([]);
  const [predictionResult, setPredictionResult] = useState(null);
  const [history, setHistory] = useState([]);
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
        setupModelFeatures(activeId);
        loadHistory(activeId);
      }
    } catch (err) {
      console.error(err);
      notify('Failed to load models', 'error');
    } finally {
      setLoading(false);
    }
  };

  const setupModelFeatures = async (modelId) => {
    try {
      const expRes = await automlAPI.listExperiments();
      // Match experiment features or load default values
      const defaultFeatures = [
        { name: 'TenureMonths', default: 2, type: 'number' },
        { name: 'MonthlyCharges', default: 89.5, type: 'number' },
        { name: 'TotalCharges', default: 179.0, type: 'number' },
        { name: 'ContractType', default: 'Month-to-month', type: 'text' },
        { name: 'InternetService', default: 'Fiber optic', type: 'text' },
        { name: 'ComplaintsCount', default: 4, type: 'number' },
        { name: 'PaperlessBilling', default: 'Yes', type: 'text' },
        { name: 'SquareFeet', default: 2200, type: 'number' },
        { name: 'Bedrooms', default: 4, type: 'number' },
        { name: 'Bathrooms', default: 3, type: 'number' },
        { name: 'AgeYears', default: 8, type: 'number' },
        { name: 'AnnualIncomek', default: 45, type: 'number' },
        { name: 'SpendingScore', default: 75, type: 'number' }
      ];
      setFeaturesList(defaultFeatures);
      
      const initVals = {};
      defaultFeatures.forEach(f => {
        initVals[f.name] = f.default;
      });
      setFormData(initVals);
    } catch (e) {
      console.error(e);
    }
  };

  const loadHistory = async (modelId) => {
    try {
      const res = await predictionAPI.getHistory(modelId);
      setHistory(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchModels();
  }, []);

  const handleSelectModel = (id) => {
    const numId = parseInt(id);
    setSelectedMId(numId);
    setSelectedModelId(numId);
    setupModelFeatures(numId);
    loadHistory(numId);
    setPredictionResult(null);
  };

  const handleInputChange = (feat, val, type) => {
    setFormData(prev => ({
      ...prev,
      [feat]: type === 'number' ? (parseFloat(val) || 0) : val
    }));
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    if (!selectedMId) return;

    try {
      setPredicting(true);
      const res = await predictionAPI.predict(selectedMId, formData);
      setPredictionResult(res.data);
      notify('Prediction generated with real-time XAI and Decision Support!', 'success');
      loadHistory(selectedMId);
    } catch (err) {
      console.error(err);
      notify(err.response?.data?.detail || 'Prediction failed', 'error');
    } finally {
      setPredicting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header and Model Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Prediction & Real-Time Decision Studio
          </h2>
          <p className="text-xs text-slate-500">
            Feed raw customer or asset variables to generate model inferences, confidence intervals, local SHAP breakdowns, and prescriptive actions.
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
                {m.model_name} ({m.algorithm}) {m.is_best ? '★ Best' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Form: Input Features */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Sliders className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Input Feature Values</h3>
          </div>

          <form onSubmit={handlePredict} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto pr-1">
              {featuresList.map(f => (
                <div key={f.name}>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1 truncate" title={f.name}>
                    {f.name}
                  </label>
                  <input
                    type={f.type === 'number' ? 'number' : 'text'}
                    step="any"
                    value={formData[f.name] !== undefined ? formData[f.name] : ''}
                    onChange={(e) => handleInputChange(f.name, e.target.value, f.type)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:ring-2 focus:ring-blue-500 outline-none font-mono"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={predicting || !selectedMId}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {predicting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Generating Inference & Calculating SHAP...
                </>
              ) : (
                <>
                  <Calculator className="w-4 h-4" /> Run Intelligent Prediction
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Panel: Prediction Results, XAI, and Prescriptive Decision */}
        <div className="lg:col-span-7 space-y-6">
          {predictionResult ? (
            <div className="space-y-6 animate-fadeIn">
              {/* Primary Prediction Result Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Predicted Outcome</span>
                    <h3 className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-0.5">
                      {String(predictionResult.prediction)}
                    </h3>
                  </div>

                  {predictionResult.confidence_score && (
                    <div className="text-right">
                      <span className="text-xs text-slate-400">Prediction Confidence</span>
                      <p className="text-lg font-bold text-slate-900 dark:text-white">
                        {(predictionResult.confidence_score * 100).toFixed(1)}%
                      </p>
                    </div>
                  )}
                </div>

                {/* Probability Distribution if classification */}
                {predictionResult.probabilities && (
                  <div className="space-y-2 pt-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Class Probabilities:</span>
                    <div className="grid grid-cols-2 gap-3">
                      {Object.entries(predictionResult.probabilities).map(([cls, prob]) => (
                        <div key={cls} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs">
                          <div className="flex justify-between font-semibold mb-1">
                            <span>Class: {cls}</span>
                            <span className="font-mono">{(prob * 100).toFixed(1)}%</span>
                          </div>
                          <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-blue-600 h-full rounded-full" style={{ width: `${prob * 100}%` }}></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Dynamic XAI Reasoning for this Prediction */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50/60 dark:from-blue-950/40 dark:to-indigo-950/20 border border-blue-200 dark:border-blue-900/60 rounded-xl p-5 shadow-sm space-y-2">
                <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
                  <Sparkles className="w-4 h-4" />
                  <h4 className="text-sm font-bold">Why Did the Model Make This Decision?</h4>
                </div>
                <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                  "{predictionResult.explanation_summary}"
                </p>
              </div>

              {/* Local SHAP Force Factors for this specific prediction */}
              {predictionResult.top_contributing_features?.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Local SHAP Feature Attribution
                  </h4>
                  <div className="space-y-2">
                    {predictionResult.top_contributing_features.slice(0, 4).map((f) => (
                      <div key={f.feature} className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-800 text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{f.feature} ({f.feature_value})</span>
                        <span className={`font-mono font-bold ${f.contribution >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {f.contribution >= 0 ? `+${f.contribution}` : f.contribution}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Instant Prescriptive Decision Support */}
              {predictionResult.recommendation?.recommendations?.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                      <Compass className="w-4 h-4" /> Recommended Prescriptive Actions
                    </h4>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 uppercase">
                      {predictionResult.recommendation.risk_level} Risk
                    </span>
                  </div>

                  <div className="space-y-2">
                    {predictionResult.recommendation.recommendations.slice(0, 2).map((rec, rIdx) => (
                      <div key={rIdx} className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs space-y-1">
                        <p className="font-bold text-slate-900 dark:text-white">{rec.title}</p>
                        <p className="text-slate-500">{rec.decision_summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 rounded-xl p-16 text-center text-xs text-slate-400 flex flex-col items-center justify-center">
              <Calculator className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-3" />
              <p className="font-semibold text-slate-600 dark:text-slate-300">No Prediction Generated Yet</p>
              <p className="text-slate-400 mt-1 max-w-xs">
                Fill the feature form on the left and click "Run Intelligent Prediction" to evaluate real models with Explainable AI.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Prediction History Table */}
      {history.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-blue-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Model Inferences</h3>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse font-mono">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800">
                  <th className="p-3">#</th>
                  <th className="p-3">Prediction</th>
                  <th className="p-3">Confidence</th>
                  <th className="p-3">Summary</th>
                  <th className="p-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                {history.map((h, i) => (
                  <tr key={h.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3 text-slate-400">{i + 1}</td>
                    <td className="p-3 font-bold text-blue-600 dark:text-blue-400">
                      {String(h.prediction_result?.prediction || 'Result')}
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">
                      {h.confidence_score ? `${(h.confidence_score * 100).toFixed(1)}%` : 'N/A'}
                    </td>
                    <td className="p-3 text-slate-500 max-w-xs truncate" title={h.explanation_summary}>
                      {h.explanation_summary}
                    </td>
                    <td className="p-3 text-slate-400 whitespace-nowrap">
                      {new Date(h.created_at).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
