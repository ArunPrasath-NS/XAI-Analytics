import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Sparkles, Trophy, Cpu, CheckCircle2, Sliders, ArrowRight, 
  HelpCircle, ShieldCheck, BarChart3, Eye 
} from 'lucide-react';
import { datasetAPI, automlAPI } from '../services/api';
import { useApp } from '../context/AppContext';

export default function AutoMLPage() {
  const navigate = useNavigate();
  const [datasets, setDatasets] = useState([]);
  const [selectedDs, setSelectedDs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [training, setTraining] = useState(false);
  const [experiment, setExperiment] = useState(null);
  const { selectedDatasetId, setSelectedDatasetId, setSelectedModelId, notify } = useApp();

  // Training form configuration
  const [taskType, setTaskType] = useState('classification');
  const [targetColumn, setTargetColumn] = useState('');
  const [featureColumns, setFeatureColumns] = useState([]);
  const [testSplit, setTestSplit] = useState(0.2);
  const [experimentName, setExperimentName] = useState('AutoML Benchmark');

  const fetchDatasets = async () => {
    try {
      setLoading(true);
      const res = await datasetAPI.list();
      setDatasets(res.data);
      if (res.data.length > 0) {
        const active = res.data.find(d => d.id === selectedDatasetId) || res.data[0];
        handleSelectDataset(active);
      }
    } catch (err) {
      console.error(err);
      notify('Failed to load datasets', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDataset = async (ds) => {
    setSelectedDs(ds);
    setSelectedDatasetId(ds.id);
    
    // Fetch preview to obtain column list
    try {
      const prev = await datasetAPI.preview(ds.id);
      const cols = prev.data.columns;
      // Heuristic target detection
      const guessTarget = cols.find(c => ['churn', 'price', 'target', 'label', 'class', 'status'].includes(c.toLowerCase())) || cols[cols.length - 1];
      setTargetColumn(guessTarget);
      setFeatureColumns(cols.filter(c => c !== guessTarget && !c.toLowerCase().endsWith('id')));
      
      // Auto set task type based on target
      if (guessTarget.toLowerCase().includes('price') || guessTarget.toLowerCase().includes('charge') || guessTarget.toLowerCase().includes('income')) {
        setTaskType('regression');
      } else {
        setTaskType('classification');
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchDatasets();
  }, []);

  const handleTrain = async () => {
    if (!selectedDs) return;
    if (taskType !== 'clustering' && !targetColumn) {
      notify('Please select a target column for supervised training', 'error');
      return;
    }

    try {
      setTraining(true);
      const payload = {
        dataset_id: selectedDs.id,
        name: experimentName || `Experiment - ${selectedDs.name}`,
        task_type: taskType,
        target_column: taskType === 'clustering' ? null : targetColumn,
        feature_columns: featureColumns,
        test_size: parseFloat(testSplit)
      };

      const res = await automlAPI.train(payload);
      setExperiment(res.data);
      notify('AutoML training and optimization completed!', 'success');
      
      // Select best model
      const best = res.data.models.find(m => m.is_best) || res.data.models[0];
      if (best) {
        setSelectedModelId(best.id);
      }
    } catch (err) {
      console.error(err);
      notify(err.response?.data?.detail || 'AutoML training failed', 'error');
    } finally {
      setTraining(false);
    }
  };

  const handleProceedXAI = (modelId) => {
    setSelectedModelId(modelId);
    navigate('/xai');
  };

  const handleProceedPredict = (modelId) => {
    setSelectedModelId(modelId);
    navigate('/predictions');
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Automated Machine Learning (AutoML)
        </h2>
        <p className="text-xs text-slate-500">
          Train, compare, and optimize algorithms (Random Forest, XGBoost, Decision Trees, Linear/Logistic models) with reproducible random seeds.
        </p>
      </div>

      {/* Dataset & Task Setup */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <Sliders className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Experiment Setup & Task Architecture</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Dataset Selection */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Active Dataset
            </label>
            <select
              value={selectedDs?.id || ''}
              onChange={(e) => {
                const ds = datasets.find(d => d.id === parseInt(e.target.value));
                if (ds) handleSelectDataset(ds);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
            >
              {datasets.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.row_count} rows &bull; {d.column_count} cols)
                </option>
              ))}
            </select>
          </div>

          {/* Task Type */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Machine Learning Task
            </label>
            <select
              value={taskType}
              onChange={(e) => setTaskType(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="classification">Classification (Predict discrete classes/labels)</option>
              <option value="regression">Regression (Predict continuous values)</option>
              <option value="clustering">Clustering (Unsupervised grouping)</option>
            </select>
          </div>

          {/* Target Column (if supervised) */}
          {taskType !== 'clustering' && (
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Target Column (y)
              </label>
              <select
                value={targetColumn}
                onChange={(e) => {
                  setTargetColumn(e.target.value);
                  setFeatureColumns(prev => prev.filter(c => c !== e.target.value));
                }}
                className="w-full px-3 py-2 rounded-lg border border-blue-500 dark:border-blue-500 bg-white dark:bg-slate-800 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              >
                {selectedDs && featureColumns.concat([targetColumn]).map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Feature selection checklist */}
        <div>
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-2">
            Features Included in Training ({featureColumns.length} Selected)
          </label>
          <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
            {featureColumns.map(f => (
              <span key={f} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-[11px] font-mono text-slate-700 dark:text-slate-200">
                <CheckCircle2 className="w-3 h-3 text-blue-500" />
                {f}
              </span>
            ))}
          </div>
        </div>

        {/* Launch button */}
        <div className="pt-2">
          <button
            onClick={handleTrain}
            disabled={training || !selectedDs}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:opacity-95 text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {training ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Training & Cross-Validating Models on Real Data...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" /> Train Multiple Models & Select Best
              </>
            )}
          </button>
        </div>
      </div>

      {/* Leaderboard Results */}
      {experiment && experiment.models?.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">AutoML Leaderboard Results</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Models ranked by primary metric ({taskType === 'classification' ? 'F1-Score' : taskType === 'regression' ? 'R² Score' : 'Silhouette Score'})
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {experiment.models.map((m, rank) => {
              const primaryMetric = m.metrics[0];
              return (
                <div key={m.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                      m.is_best 
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 ring-2 ring-amber-400' 
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}>
                      #{rank + 1}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">{m.model_name}</h4>
                        {m.is_best && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 flex items-center gap-1">
                            <Trophy className="w-3 h-3" /> Best Model
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 font-mono">
                        Algorithm: {m.algorithm} &bull; Trained in {m.training_duration_seconds}s
                      </p>

                      {/* Metrics Pill Row */}
                      <div className="flex flex-wrap gap-2 mt-2">
                        {m.metrics.map(met => (
                          <span key={met.metric_name} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-300">
                            <b>{met.metric_name}:</b> {met.metric_value}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleProceedXAI(m.id)}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <Eye className="w-3.5 h-3.5" /> Explain Model (XAI)
                    </button>
                    <button
                      onClick={() => handleProceedPredict(m.id)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow transition"
                    >
                      Predict Now <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
