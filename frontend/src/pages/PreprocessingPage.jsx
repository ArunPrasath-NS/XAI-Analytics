import React, { useEffect, useState } from 'react';
import { 
  Cpu, CheckCircle2, Sliders, ArrowRight, RefreshCw, 
  AlertTriangle, Filter, Check, Layers 
} from 'lucide-react';
import { datasetAPI, preprocessingAPI } from '../services/api';
import { useApp } from '../context/AppContext';

export default function PreprocessingPage() {
  const [datasets, setDatasets] = useState([]);
  const [selectedDs, setSelectedDs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const { selectedDatasetId, setSelectedDatasetId, notify } = useApp();

  // Preprocessing Options state
  const [config, setConfig] = useState({
    missing_strategy: 'median_mode',
    remove_duplicates: true,
    handle_outliers: true,
    outlier_method: 'iqr_clip',
    encode_categoricals: true,
    encoding_method: 'label',
    scale_features: true,
    scaling_method: 'standard',
    target_column: ''
  });

  const fetchDatasets = async () => {
    try {
      setLoading(true);
      const res = await datasetAPI.list();
      setDatasets(res.data);
      if (res.data.length > 0) {
        const active = res.data.find(d => d.id === selectedDatasetId) || res.data[0];
        setSelectedDs(active);
        setSelectedDatasetId(active.id);
      }
    } catch (err) {
      console.error(err);
      notify('Failed to load datasets', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDatasets();
  }, []);

  const handleSelectDataset = (id) => {
    const ds = datasets.find(d => d.id === parseInt(id));
    setSelectedDs(ds);
    setSelectedDatasetId(ds.id);
    setResult(null);
  };

  const handleRunPreprocessing = async () => {
    if (!selectedDs) return;
    try {
      setProcessing(true);
      const res = await preprocessingAPI.trigger(selectedDs.id, config);
      setResult(res.data);
      notify('Preprocessing pipeline executed successfully!', 'success');
      // Update local dataset status
      fetchDatasets();
    } catch (err) {
      console.error(err);
      notify(err.response?.data?.detail || 'Preprocessing failed', 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Automated Data Preprocessing
        </h2>
        <p className="text-xs text-slate-500">
          Configure cleaning operations: missing value imputation, outlier clipping, categorical encoding, and feature scaling.
        </p>
      </div>

      {/* Dataset Selection Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
            Active Dataset:
          </label>
          <select
            value={selectedDs?.id || ''}
            onChange={(e) => handleSelectDataset(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {datasets.map(d => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.row_count} rows &bull; {d.column_count} cols) {d.is_preprocessed ? '✓ Preprocessed' : ''}
              </option>
            ))}
          </select>
        </div>

        {selectedDs && (
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-500">Status:</span>
            <span className={`px-2.5 py-0.5 rounded-full font-semibold ${
              selectedDs.is_preprocessed
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
            }`}>
              {selectedDs.is_preprocessed ? 'Preprocessed & Ready' : 'Raw / Needs Cleaning'}
            </span>
          </div>
        )}
      </div>

      {/* Preprocessing Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Pipeline configuration options */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Sliders className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Pipeline Transformations</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* 1. Missing Values */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="text-xs font-bold text-slate-900 dark:text-white block">
                1. Missing Value Imputation
              </label>
              <select
                value={config.missing_strategy}
                onChange={(e) => setConfig({ ...config, missing_strategy: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="median_mode">Median (Numeric) + Mode (Categorical)</option>
                <option value="mean">Mean (Numeric) + Mode (Categorical)</option>
                <option value="drop">Drop Rows with Missing Values</option>
              </select>
              <p className="text-[11px] text-slate-400">
                Preserves record counts and avoids data leakage across folds.
              </p>
            </div>

            {/* 2. Duplicates */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 flex flex-col justify-between">
              <div>
                <label className="text-xs font-bold text-slate-900 dark:text-white block">
                  2. Duplicate Record Removal
                </label>
                <p className="text-[11px] text-slate-400 mt-1">
                  Filters identical rows to eliminate bias and model overfitting.
                </p>
              </div>
              <label className="flex items-center gap-2 cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={config.remove_duplicates}
                  onChange={(e) => setConfig({ ...config, remove_duplicates: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded"
                />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Enable Deduplication
                </span>
              </label>
            </div>

            {/* 3. Outlier Handling */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-900 dark:text-white">
                  3. Outlier Detection & Capping
                </label>
                <input
                  type="checkbox"
                  checked={config.handle_outliers}
                  onChange={(e) => setConfig({ ...config, handle_outliers: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded"
                />
              </div>
              <select
                disabled={!config.handle_outliers}
                value={config.outlier_method}
                onChange={(e) => setConfig({ ...config, outlier_method: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-50"
              >
                <option value="iqr_clip">Interquartile Range (IQR 1.5x Clipping)</option>
                <option value="zscore_clip">Z-Score (3-Sigma Threshold)</option>
              </select>
              <p className="text-[11px] text-slate-400">
                Clips extreme outliers without discarding data volume.
              </p>
            </div>

            {/* 4. Categorical Encoding */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-900 dark:text-white">
                  4. Categorical Encoding
                </label>
                <input
                  type="checkbox"
                  checked={config.encode_categoricals}
                  onChange={(e) => setConfig({ ...config, encode_categoricals: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded"
                />
              </div>
              <select
                disabled={!config.encode_categoricals}
                value={config.encoding_method}
                onChange={(e) => setConfig({ ...config, encoding_method: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-50"
              >
                <option value="label">Label Encoding (Standard)</option>
                <option value="onehot">One-Hot Encoding (for Low Cardinality)</option>
              </select>
              <p className="text-[11px] text-slate-400">
                Transforms non-numeric features into machine-readable matrices.
              </p>
            </div>

            {/* 5. Feature Scaling */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 sm:col-span-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-900 dark:text-white">
                  5. Feature Normalization & Scaling
                </label>
                <input
                  type="checkbox"
                  checked={config.scale_features}
                  onChange={(e) => setConfig({ ...config, scale_features: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded"
                />
              </div>
              <select
                disabled={!config.scale_features}
                value={config.scaling_method}
                onChange={(e) => setConfig({ ...config, scaling_method: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-50"
              >
                <option value="standard">StandardScaler (Zero mean, unit variance)</option>
                <option value="minmax">MinMaxScaler (Normalized between 0 and 1)</option>
                <option value="robust">RobustScaler (Median & Quantile scaling)</option>
              </select>
              <p className="text-[11px] text-slate-400">
                Ensures scale-sensitive models (Logistic, Ridge, SVM, Neural Nets) converge smoothly.
              </p>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={handleRunPreprocessing}
              disabled={processing || !selectedDs}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {processing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Executing Pipeline & Updating Metadata...
                </>
              ) : (
                <>
                  <Cpu className="w-4 h-4" /> Execute Automated Preprocessing
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Col: Summary & Audit Log */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">Preprocessing Audit</h3>
            
            {result ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <span className="text-slate-400">Initial Shape:</span>
                    <p className="font-bold text-slate-900 dark:text-white">({result.rows_before}, {result.columns_before})</p>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800">
                    <span className="text-emerald-700 dark:text-emerald-300">Cleaned Shape:</span>
                    <p className="font-bold text-emerald-700 dark:text-emerald-300">({result.rows_after}, {result.columns_after})</p>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Missing Imputed:</span>
                    <span className="font-semibold">{result.missing_values_treated}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Duplicates Removed:</span>
                    <span className="font-semibold">{result.duplicates_removed}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Outliers Clipped:</span>
                    <span className="font-semibold">{result.outliers_treated}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Operations Executed:</span>
                  <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                    {result.operations_applied.map((op, i) => (
                      <div key={i} className="text-[11px] p-2 rounded bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0 mt-0.5" />
                        <span>{op}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                Configure your transformation pipeline and click "Execute Automated Preprocessing" to inspect before-and-after audit logs.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Preprocessed Preview Table */}
      {result?.transformed_preview && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Cleaned Dataset Sample (First 10 Rows)</h3>
              <p className="text-xs text-slate-500">Imputed, scaled, and encoded values ready for machine learning</p>
            </div>
            <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-semibold">
              Ready for AutoML Training
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800 font-mono text-[11px]">
                  <th className="p-3 text-slate-400">#</th>
                  {Object.keys(result.transformed_preview[0] || {}).map((col) => (
                    <th key={col} className="p-3 whitespace-nowrap">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                {result.transformed_preview.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3 text-slate-400">{idx + 1}</td>
                    {Object.keys(row).map((col) => (
                      <td key={col} className="p-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {String(row[col])}
                      </td>
                    ))}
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
