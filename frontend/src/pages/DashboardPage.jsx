import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Database, Cpu, Trophy, Sparkles, TrendingUp, AlertTriangle, 
  ArrowRight, ShieldCheck, FileText, CheckCircle2 
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, CartesianGrid, Legend 
} from 'recharts';
import { dashboardAPI, datasetAPI } from '../services/api';
import { useApp } from '../context/AppContext';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];
const RISK_COLORS = { HIGH: '#EF4444', MODERATE: '#F59E0B', LOW: '#10B981' };

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const { setSelectedDatasetId, notify } = useApp();

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await dashboardAPI.getStats();
      setStats(res.data);
    } catch (err) {
      console.error(err);
      notify('Failed to load dashboard statistics', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm text-slate-500 font-medium">Aggregating platform intelligence & metrics...</p>
      </div>
    );
  }

  const riskPieData = stats?.risk_distribution ? Object.entries(stats.risk_distribution).map(([name, value]) => ({
    name,
    value
  })) : [];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 p-8 text-white shadow-xl shadow-blue-500/10">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold mb-4 border border-white/10">
            <Sparkles className="w-3.5 h-3.5 text-blue-300" /> Enterprise Explainable AI Platform
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight mb-2">
            Intelligent Data Analytics & Decision Support
          </h2>
          <p className="text-blue-100 text-sm leading-relaxed mb-6">
            End-to-end framework featuring automated data cleaning, transparent machine learning comparisons, 
            mathematically grounded SHAP & LIME interpretability, and real-time decision recommendations.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/datasets"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-semibold text-xs shadow-md transition"
            >
              <Database className="w-4 h-4" /> Manage Datasets
            </Link>
            <Link
              to="/automl"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600/60 hover:bg-blue-600 text-white font-semibold text-xs border border-white/20 transition"
            >
              <Cpu className="w-4 h-4" /> Run AutoML Engine <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Datasets</span>
            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Database className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats?.total_datasets || 0}</p>
          <p className="text-xs text-slate-400 mt-1">Ready for analysis</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Records Analyzed</span>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats?.total_records_analyzed?.toLocaleString() || 0}</p>
          <p className="text-xs text-emerald-500 mt-1 font-medium">Empirical data verified</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Models Trained</span>
            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Cpu className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats?.total_models_trained || 0}</p>
          <p className="text-xs text-slate-400 mt-1">Cross-validated pipelines</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Top Model Score</span>
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Trophy className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">
            {stats?.best_model_score ? (stats.best_model_score > 1 ? stats.best_model_score.toFixed(2) : (stats.best_model_score * 100).toFixed(1) + '%') : 'N/A'}
          </p>
          <p className="text-xs text-slate-400 mt-1 truncate" title={stats?.best_model_name || 'No model yet'}>
            {stats?.best_model_name || 'Train via AutoML'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Inference Events</span>
            <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats?.total_predictions || 0}</p>
          <p className="text-xs text-purple-500 mt-1 font-medium">Explainable decisions</p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Model Performance Comparison Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">AutoML Leaderboard Performance</h3>
              <p className="text-xs text-slate-500">Real evaluation metric scores across trained candidate algorithms</p>
            </div>
            <Link to="/compare" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              Compare Details &rarr;
            </Link>
          </div>

          {stats?.model_performance_chart?.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.model_performance_chart} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="model_name" tick={{ fontSize: 11 }} angle={-15} textAnchor="end" />
                  <YAxis tick={{ fontSize: 11 }} domain={[0, 1]} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '12px' }} 
                  />
                  <Bar dataKey="score" fill="#3B82F6" radius={[4, 4, 0, 0]} name="Evaluation Score" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center border border-dashed border-slate-300 dark:border-slate-800 rounded-lg">
              <Cpu className="w-8 h-8 text-slate-400 mb-2" />
              <p className="text-xs text-slate-500">No trained models yet. Run AutoML on an uploaded dataset.</p>
              <Link to="/automl" className="mt-2 text-xs font-semibold text-blue-600 hover:underline">Launch AutoML &rarr;</Link>
            </div>
          )}
        </div>

        {/* Decision Risk Distribution */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">Decision Support Priority</h3>
            <p className="text-xs text-slate-500 mb-4">Risk level distribution for prescriptive recommendations</p>
            
            <div className="h-48 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={riskPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={4}
                  >
                    {riskPieData.map((entry) => (
                      <Cell key={entry.name} fill={RISK_COLORS[entry.name] || '#64748B'} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '12px' }} 
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="flex justify-around pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            {riskPieData.map((r) => (
              <div key={r.name} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: RISK_COLORS[r.name] || '#64748B' }}></span>
                <span className="font-medium text-slate-600 dark:text-slate-300">{r.name}:</span>
                <span className="font-bold text-slate-900 dark:text-white">{r.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Global XAI Key Drivers & Recent Experiments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Global Features (SHAP) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Dominant Global Drivers (SHAP)</h3>
              <p className="text-xs text-slate-500">Highest marginal feature attributions across analyzed cohorts</p>
            </div>
            <Link to="/xai" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              Full XAI View &rarr;
            </Link>
          </div>

          <div className="space-y-3">
            {stats?.top_global_features?.map((f, i) => (
              <div key={f.feature} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-800 dark:text-slate-200">{i + 1}. {f.feature}</span>
                  <span className="text-blue-600 dark:text-blue-400 font-mono">{(f.importance * 100).toFixed(0)}% Impact</span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-gradient-to-r from-blue-500 to-indigo-500 h-full rounded-full" 
                    style={{ width: `${Math.min(100, f.importance * 200)}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Experiments */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Recent Experiments</h3>
              <p className="text-xs text-slate-500">Automated training runs and task types</p>
            </div>
            <Link to="/automl" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              New Run &rarr;
            </Link>
          </div>

          {stats?.recent_experiments?.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.recent_experiments.map((exp) => (
                <div key={exp.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{exp.name}</p>
                    <p className="text-slate-400">Target: <span className="font-mono text-slate-600 dark:text-slate-300">{exp.target_column || 'Unsupervised'}</span> &bull; {exp.created_at}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 uppercase">
                      {exp.task_type}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      {exp.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-500">
              No recent ML experiments. Start by selecting an active dataset.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
