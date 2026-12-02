import React, { useEffect, useState } from 'react';
import { 
  Eye, Sparkles, TrendingUp, HelpCircle, BarChart3, 
  CheckCircle2, ArrowRight, Sliders, ShieldCheck 
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  CartesianGrid, Cell 
} from 'recharts';
import { automlAPI, xaiAPI, datasetAPI } from '../services/api';
import { useApp } from '../context/AppContext';

export default function XAIPage() {
  const [models, setModels] = useState([]);
  const [selectedMId, setSelectedMId] = useState(null);
  const [xaiData, setXaiData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [computing, setComputing] = useState(false);
  const { selectedModelId, setSelectedModelId, notify } = useApp();

  // Local instance explanation state
  const [inputSample, setInputSample] = useState({});
  const [sampleLoaded, setSampleLoaded] = useState(false);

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
        loadXAI(activeId);
      }
    } catch (err) {
      console.error(err);
      notify('Failed to load models for XAI', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadXAI = async (modelId, sample = null) => {
    try {
      setComputing(true);
      const res = await xaiAPI.getShap(modelId, sample);
      setXaiData(res.data);
    } catch (err) {
      console.error(err);
      notify('Error calculating SHAP / LIME explanations', 'error');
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
    loadXAI(numId, sampleLoaded ? inputSample : null);
  };

  const handleLoadSampleRecord = async () => {
    // Provide a sample customer or asset profile for local XAI
    const sample = {
      TenureMonths: 2,
      MonthlyCharges: 89.5,
      TotalCharges: 179.0,
      ContractType: "Month-to-month",
      InternetService: "Fiber optic",
      ComplaintsCount: 4,
      SquareFeet: 2200,
      Bedrooms: 4,
      Bathrooms: 3,
      AgeYears: 8
    };
    setInputSample(sample);
    setSampleLoaded(true);
    loadXAI(selectedMId, sample);
    notify('Loaded benchmark sample record for local SHAP/LIME explanation', 'info');
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header and Model Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Explainable AI (XAI) Suite
          </h2>
          <p className="text-xs text-slate-500">
            Interpretability powered by SHAP (Shapley Additive Explanations) and LIME (Local Interpretable Model-agnostic Explanations).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-500">Trained Model:</label>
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

      {loading || computing ? (
        <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-500 font-medium">Computing Shapley values and LIME local approximations...</p>
        </div>
      ) : !xaiData ? (
        <div className="py-12 text-center text-xs text-slate-400">
          No explanation data available. Select or train an AutoML model.
        </div>
      ) : (
        <div className="space-y-8">
          {/* Natural Language Explanation Card */}
          <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-gradient-to-r from-blue-50 to-indigo-50/50 dark:from-blue-950/40 dark:to-indigo-950/20 p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-2 text-blue-700 dark:text-blue-300">
              <Sparkles className="w-5 h-5" />
              <h3 className="text-base font-bold">Natural Language Model Reasoning</h3>
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
              "{xaiData.natural_language_explanation}"
            </p>
            <div className="flex items-center gap-2 mt-3 text-[11px] text-blue-600 dark:text-blue-400 font-mono">
              <CheckCircle2 className="w-3.5 h-3.5" /> Derived directly from real marginal SHAP contributions (Base Value: {xaiData.base_value})
            </div>
          </div>

          {/* Global Feature Importance Chart (SHAP) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Global Feature Importance (SHAP)</h3>
                <p className="text-xs text-slate-500">Mean absolute SHAP value: average magnitude of impact across all training samples</p>
              </div>
              <button
                onClick={handleLoadSampleRecord}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 shadow transition flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" /> Explain Sample Record (Local)
              </button>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart 
                  layout="vertical" 
                  data={xaiData.global_importance.slice(0, 8)} 
                  margin={{ top: 10, right: 30, left: 60, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="feature" type="category" tick={{ fontSize: 11 }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '12px' }} 
                  />
                  <Bar dataKey="importance" fill="#3B82F6" radius={[0, 4, 4, 0]} name="Mean |SHAP|" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Local Feature Breakdown (Waterfall & Directional Impact) */}
          {xaiData.local_contributions && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Directional Waterfall Impact */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Local Prediction Force (SHAP Waterfall)
                </h3>
                <p className="text-xs text-slate-500">
                  Green indicates factors increasing probability; Red indicates mitigating factors
                </p>

                <div className="space-y-2">
                  {xaiData.local_contributions.slice(0, 6).map((item) => (
                    <div key={item.feature} className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 text-xs">
                      <div className="flex justify-between font-mono mb-1">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {item.feature} = {String(item.feature_value)}
                        </span>
                        <span className={`font-bold ${item.contribution >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {item.contribution >= 0 ? `+${item.contribution}` : item.contribution}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{item.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* LIME Local Decision Boundaries */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  LIME Decision Boundaries
                </h3>
                <p className="text-xs text-slate-500">
                  Local linear surrogate boundary rules explaining why the model made this specific prediction
                </p>

                {xaiData.lime_explanation?.features ? (
                  <div className="space-y-2">
                    {xaiData.lime_explanation.features.map((rule, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs font-mono">
                        <span className="text-slate-800 dark:text-slate-200">{rule.rule}</span>
                        <span className={`font-bold ${rule.weight >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {rule.weight >= 0 ? `+${rule.weight}` : rule.weight}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-12 text-center text-xs text-slate-400">
                    LIME explanation ready. Load a sample record or make a prediction to view surrogate rules.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
