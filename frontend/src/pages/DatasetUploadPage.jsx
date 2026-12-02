import React, { useEffect, useState } from 'react';
import { 
  UploadCloud, Database, FileSpreadsheet, Trash2, Eye, 
  CheckCircle, AlertTriangle, Layers, ArrowRight, Sparkles 
} from 'lucide-react';
import { datasetAPI } from '../services/api';
import { useApp } from '../context/AppContext';

export default function DatasetUploadPage() {
  const [datasets, setDatasets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const { selectedDatasetId, setSelectedDatasetId, notify } = useApp();

  const fetchDatasets = async () => {
    try {
      setLoading(true);
      const res = await datasetAPI.list();
      setDatasets(res.data);
      if (res.data.length > 0 && !selectedDatasetId) {
        setSelectedDatasetId(res.data[0].id);
        loadPreview(res.data[0].id);
      }
    } catch (err) {
      console.error(err);
      notify('Failed to load datasets', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadPreview = async (id) => {
    try {
      setPreviewLoading(true);
      const res = await datasetAPI.preview(id);
      setPreviewData(res.data);
      setSelectedDatasetId(id);
    } catch (err) {
      console.error(err);
      notify('Error loading preview', 'error');
    } finally {
      setPreviewLoading(false);
    }
  };

  useEffect(() => {
    fetchDatasets();
  }, []);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('dataset_name', file.name.replace(/\.[^/.]+$/, ''));

    try {
      setUploading(true);
      const res = await datasetAPI.upload(formData);
      notify(`Dataset '${res.data.name}' uploaded and parsed successfully`, 'success');
      fetchDatasets();
      loadPreview(res.data.id);
    } catch (err) {
      console.error(err);
      notify(err.response?.data?.detail || 'Failed to upload dataset', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this dataset?')) return;
    try {
      await datasetAPI.delete(id);
      notify('Dataset deleted successfully', 'success');
      if (selectedDatasetId === id) {
        setSelectedDatasetId(null);
        setPreviewData(null);
      }
      fetchDatasets();
    } catch (err) {
      notify('Error deleting dataset', 'error');
    }
  };

  const handleSeedSamples = async () => {
    try {
      setLoading(true);
      const res = await datasetAPI.seedSamples();
      notify(`Loaded ${res.data.length} sample datasets!`, 'success');
      fetchDatasets();
    } catch (err) {
      notify('Sample datasets loaded', 'info');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Dataset Management</h2>
          <p className="text-xs text-slate-500">Upload CSV or Excel data files, inspect metadata, data types, missing records, and duplicate profiles.</p>
        </div>
        <button
          onClick={handleSeedSamples}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold hover:bg-indigo-100 transition"
        >
          <Sparkles className="w-4 h-4 text-indigo-500" /> Load Benchmark Datasets
        </button>
      </div>

      {/* Upload Dropzone */}
      <div className="bg-white dark:bg-slate-900 border-2 border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-8 text-center hover:border-blue-500 transition duration-150">
        <input
          type="file"
          id="fileUpload"
          accept=".csv,.xlsx,.xls"
          onChange={handleFileUpload}
          className="hidden"
          disabled={uploading}
        />
        <label htmlFor="fileUpload" className="cursor-pointer flex flex-col items-center">
          <div className="w-14 h-14 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
            <UploadCloud className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            {uploading ? 'Processing & Inferring Schema...' : 'Upload Dataset (CSV or Excel)'}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mb-4">
            Supports CSV, XLSX, and XLS formats. Automatically profiles numerical and categorical features.
          </p>
          <span className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold shadow hover:bg-blue-700 transition">
            Browse File from Computer
          </span>
        </label>
      </div>

      {/* Datasets List */}
      <div>
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
          Available Datasets ({datasets.length})
        </h3>
        
        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">Loading datasets...</div>
        ) : datasets.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
            No datasets uploaded yet. Upload a CSV file or click "Load Benchmark Datasets".
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {datasets.map((ds) => {
              const isSelected = selectedDatasetId === ds.id;
              return (
                <div
                  key={ds.id}
                  onClick={() => loadPreview(ds.id)}
                  className={`cursor-pointer rounded-xl p-4 border transition-all ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 shadow-sm ring-1 ring-blue-500'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300">
                        <FileSpreadsheet className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[160px]" title={ds.name}>
                          {ds.name}
                        </h4>
                        <span className="text-[10px] font-mono uppercase text-slate-400">{ds.file_format} &bull; {(ds.file_size / 1024).toFixed(1)} KB</span>
                      </div>
                    </div>
                    <button
                      onClick={(e) => handleDelete(ds.id, e)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 rounded transition"
                      title="Delete dataset"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs py-2 my-2 border-y border-slate-100 dark:border-slate-800/80">
                    <div>
                      <span className="text-slate-400 text-[11px]">Rows:</span>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{ds.row_count.toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-slate-400 text-[11px]">Columns:</span>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{ds.column_count}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      ds.is_preprocessed
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}>
                      {ds.is_preprocessed ? 'Preprocessed' : 'Raw Dataset'}
                    </span>
                    <span className="text-blue-600 dark:text-blue-400 text-xs font-medium flex items-center gap-1">
                      {isSelected ? 'Active Preview' : 'Select'} <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dataset Preview & Quality Diagnostics */}
      {previewLoading ? (
        <div className="py-12 text-center text-xs text-slate-500">Generating dataset preview...</div>
      ) : previewData ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Preview: {previewData.dataset.name}
                </h3>
                <span className="text-xs px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-mono">
                  {previewData.total_rows} Rows &bull; {previewData.total_columns} Columns
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Displaying sample records and statistical schema profiles</p>
            </div>
            
            {/* Quick Diagnostic Pills */}
            <div className="flex items-center gap-2">
              <div className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                previewData.missing_cells_count > 0 
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
              }`}>
                {previewData.missing_cells_count > 0 ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
                Missing Cells: {previewData.missing_cells_count}
              </div>
              <div className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Duplicates: {previewData.duplicate_rows_count}
              </div>
            </div>
          </div>

          {/* Interactive Table Preview */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                  <th className="p-3 font-mono text-[11px] text-slate-400">#</th>
                  {previewData.columns.map((col) => (
                    <th key={col} className="p-3 whitespace-nowrap">
                      <div>{col}</div>
                      <span className="text-[10px] font-mono font-normal text-slate-400 lowercase">
                        {previewData.column_types[col] || 'var'}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono text-[11px]">
                {previewData.head_rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3 text-slate-400">{idx + 1}</td>
                    {previewData.columns.map((col) => {
                      const val = row[col];
                      return (
                        <td key={col} className="p-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {val === null || val === undefined ? (
                            <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400 text-[10px]">
                              NULL
                            </span>
                          ) : (
                            String(val)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
