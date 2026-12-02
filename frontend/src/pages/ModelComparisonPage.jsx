import React, { useEffect, useState } from 'react';
import { GitCompare, Trophy, BarChart3, Sliders, CheckCircle2 } from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  CartesianGrid, Legend 
} from 'recharts';
import { automlAPI } from '../services/api';
import { useApp } from '../context/AppContext';

export default function ModelComparisonPage() {
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const { notify } = useApp();

  const fetchComparison = async () => {
    try {
      setLoading(true);
      const res = await automlAPI.compare();
      setComparison(res.data);
    } catch (err) {
      console.error(err);
      notify('Failed to load model comparison', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComparison();
  }, []);

  if (loading) {
    return <div className="py-16 text-center text-xs text-slate-500">Loading model comparisons...</div>;
  }

  const models = comparison?.models || [];
  
  // Format chart data
  const chartData = models.map(m => {
    const d = { name: m.model_name };
    if (m.metrics && typeof m.metrics === 'object') {
      Object.entries(m.metrics).forEach(([k, v]) => {
        d[k] = v;
      });
    }
    return d;
  });

  const allMetricKeys = Array.from(
    new Set(models.flatMap(m => (m.metrics && typeof m.metrics === 'object' ? Object.keys(m.metrics) : [])))
  );

  return (
    <div className="space-y-8 animate-fadeIn">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Model Comparison & Benchmark Matrix
        </h2>
        <p className="text-xs text-slate-500">
          Compare predictive capability, cross-validation scores, execution runtimes, and hyperparameters across algorithms.
        </p>
      </div>

      {models.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 rounded-xl p-12 text-center text-xs text-slate-500">
          No trained models found. Train models in the AutoML Engine first.
        </div>
      ) : (
        <>
          {/* Comparison Bar Chart */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-blue-500" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Comparative Metric Evaluation</h3>
            </div>
            
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-10} textAnchor="end" />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '12px' }} 
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  {allMetricKeys.slice(0, 4).map((k, idx) => (
                    <Bar 
                      key={k} 
                      dataKey={k} 
                      fill={['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6'][idx % 4]} 
                      radius={[3, 3, 0, 0]} 
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Detailed Side-by-side Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Comparative Leaderboard Matrix</h3>
            
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs border-collapse font-mono">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800">
                    <th className="p-3">Model</th>
                    <th className="p-3">Algorithm</th>
                    <th className="p-3">Rank Status</th>
                    <th className="p-3">Duration</th>
                    {allMetricKeys.map(k => (
                      <th key={k} className="p-3 whitespace-nowrap">{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                  {models.map(m => (
                    <tr key={m.model_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="p-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {m.model_name}
                      </td>
                      <td className="p-3 text-slate-500 whitespace-nowrap">{m.algorithm}</td>
                      <td className="p-3 whitespace-nowrap">
                        {m.is_best ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 inline-flex items-center gap-1">
                            <Trophy className="w-3 h-3" /> BEST MODEL
                          </span>
                        ) : (
                          <span className="text-slate-400">Candidate</span>
                        )}
                      </td>
                      <td className="p-3 text-slate-500 whitespace-nowrap">{m.duration_seconds}s</td>
                      {allMetricKeys.map(k => (
                        <td key={k} className="p-3 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {m.metrics[k] !== undefined ? m.metrics[k] : 'N/A'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
