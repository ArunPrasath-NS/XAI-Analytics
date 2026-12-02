import React, { useEffect, useState } from 'react';
import { 
  FileSpreadsheet, FileText, Download, Sparkles, Plus, 
  Calendar, CheckCircle2, Clock 
} from 'lucide-react';
import { reportAPI, datasetAPI, automlAPI } from '../services/api';
import { useApp } from '../context/AppContext';

export default function ReportsPage() {
  const [reports, setReports] = useState([]);
  const [datasets, setDatasets] = useState([]);
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  
  // Generation Form
  const [title, setTitle] = useState('');
  const [reportType, setReportType] = useState('pdf');
  const [selectedDatasetId, setSelectedDsId] = useState('');
  const [selectedModelId, setSelectedMId] = useState('');
  
  const { notify } = useApp();

  const fetchData = async () => {
    try {
      setLoading(true);
      const [repsRes, dsRes, modRes] = await Promise.all([
        reportAPI.list(),
        datasetAPI.list(),
        automlAPI.compare()
      ]);
      setReports(repsRes.data);
      setDatasets(dsRes.data);
      setModels(modRes.data.models || []);

      if (dsRes.data.length > 0) setSelectedDsId(dsRes.data[0].id);
      if (modRes.data.models?.length > 0) setSelectedMId(modRes.data.models[0].model_id);
    } catch (err) {
      console.error(err);
      notify('Failed to load reports', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleGenerate = async (e) => {
    e.preventDefault();
    try {
      setGenerating(true);
      const payload = {
        title: title || `Enterprise Intelligence Report (${reportType.toUpperCase()})`,
        report_type: reportType,
        dataset_id: selectedDatasetId ? parseInt(selectedDatasetId) : null,
        model_id: selectedModelId ? parseInt(selectedModelId) : null
      };
      const res = await reportAPI.generate(payload);
      notify(`Generated ${res.data.title} successfully!`, 'success');
      setTitle('');
      // Refresh report list
      const repsRes = await reportAPI.list();
      setReports(repsRes.data);
    } catch (err) {
      console.error(err);
      notify('Error generating report document', 'error');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Executive Reports & Analytical Exports
        </h2>
        <p className="text-xs text-slate-500">
          Generate formal PDF documents (ReportLab) and multi-tabbed Excel workbooks containing models, metrics, SHAP feature rankings, and prescriptive recommendations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Generator Form */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Sparkles className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Generate Analytical Report</h3>
          </div>

          <form onSubmit={handleGenerate} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Report Title
              </label>
              <input
                type="text"
                placeholder="e.g., Q4 Customer Churn & Decision Report"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Format Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setReportType('pdf')}
                  className={`p-3 rounded-lg border text-left flex items-center gap-2 transition ${
                    reportType === 'pdf'
                      ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <FileText className="w-4 h-4 text-rose-500" /> PDF Document
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('excel')}
                  className={`p-3 rounded-lg border text-left flex items-center gap-2 transition ${
                    reportType === 'excel'
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-500" /> Excel (.xlsx)
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Include Dataset Profile
              </label>
              <select
                value={selectedDatasetId}
                onChange={(e) => setSelectedDsId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">None</option>
                {datasets.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Include Model & XAI Explanation
              </label>
              <select
                value={selectedModelId}
                onChange={(e) => setSelectedMId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">None</option>
                {models.map(m => (
                  <option key={m.model_id} value={m.model_id}>
                    {m.model_name} ({m.algorithm}) {m.is_best ? '★ Best' : ''}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={generating}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs shadow-md flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {generating ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Compiling Report Assets...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" /> Generate Report File
                </>
              )}
            </button>
          </form>
        </div>

        {/* Generated Reports List */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Generated Analytical Reports ({reports.length})
            </h3>
            <span className="text-xs text-slate-400">Available for instant local download</span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Loading reports...</div>
          ) : reports.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">
              No reports generated yet. Configure and generate your first executive report above.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {reports.map((rep) => (
                <div key={rep.id} className="py-4 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {rep.report_type === 'pdf' ? (
                        <FileText className="w-5 h-5 text-rose-500" />
                      ) : (
                        <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">{rep.title}</h4>
                      <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5">
                        <span className="uppercase font-mono font-semibold">{rep.report_type}</span>
                        <span>&bull;</span>
                        <span>{(rep.file_size / 1024).toFixed(1)} KB</span>
                        <span>&bull;</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {new Date(rep.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <a
                    href={reportAPI.downloadUrl(rep.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
