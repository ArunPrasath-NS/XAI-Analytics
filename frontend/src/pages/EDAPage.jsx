import React, { useEffect, useState } from 'react';
import { 
  BarChart3, TrendingUp, Grid, Layers, PieChart as PieIcon, 
  HelpCircle, AlertCircle 
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  CartesianGrid 
} from 'recharts';
import { datasetAPI, edaAPI } from '../services/api';
import { useApp } from '../context/AppContext';

export default function EDAPage() {
  const [datasets, setDatasets] = useState([]);
  const [selectedDsId, setSelectedDsId] = useState(null);
  const [eda, setEda] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeNumCol, setActiveNumCol] = useState(null);
  const { selectedDatasetId, setSelectedDatasetId, notify } = useApp();

  const fetchDatasets = async () => {
    try {
      setLoading(true);
      const res = await datasetAPI.list();
      setDatasets(res.data);
      if (res.data.length > 0) {
        const activeId = selectedDatasetId || res.data[0].id;
        setSelectedDsId(activeId);
        loadEDA(activeId);
      }
    } catch (err) {
      console.error(err);
      notify('Failed to load datasets', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadEDA = async (id) => {
    try {
      setLoading(true);
      const res = await edaAPI.getEDA(id);
      setEda(res.data);
      if (res.data.numerical_columns?.length > 0) {
        setActiveNumCol(res.data.numerical_columns[0]);
      }
    } catch (err) {
      console.error(err);
      notify('Failed to generate EDA report', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDatasets();
  }, []);

  const handleSelectDs = (id) => {
    const numId = parseInt(id);
    setSelectedDsId(numId);
    setSelectedDatasetId(numId);
    loadEDA(numId);
  };

  const activeDist = activeNumCol && eda?.distributions ? eda.distributions[activeNumCol] : null;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header and Dataset selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Exploratory Data Analysis (EDA)
          </h2>
          <p className="text-xs text-slate-500">
            Automated statistical profiling, correlation matrices, frequency distributions, and outlier metrics.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-500">Dataset:</label>
          <select
            value={selectedDsId || ''}
            onChange={(e) => handleSelectDs(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {datasets.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-500">Computing mathematical distributions & correlations...</p>
        </div>
      ) : !eda ? (
        <div className="py-12 text-center text-xs text-slate-400">Select an uploaded dataset to view exploratory analysis.</div>
      ) : (
        <div className="space-y-8">
          {/* Top Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-xl">
              <span className="text-slate-400 text-[11px] font-semibold uppercase">Total Rows</span>
              <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">{eda.total_rows.toLocaleString()}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-xl">
              <span className="text-slate-400 text-[11px] font-semibold uppercase">Total Columns</span>
              <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">{eda.total_columns}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-xl">
              <span className="text-slate-400 text-[11px] font-semibold uppercase">Numerical Feats</span>
              <p className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-1">{eda.numerical_columns.length}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-xl">
              <span className="text-slate-400 text-[11px] font-semibold uppercase">Categorical Feats</span>
              <p className="text-xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">{eda.categorical_columns.length}</p>
            </div>
          </div>

          {/* Descriptive Statistics Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Numerical Descriptive Statistics
            </h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs border-collapse font-mono">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800">
                    <th className="p-3">Feature</th>
                    <th className="p-3">Count</th>
                    <th className="p-3">Mean</th>
                    <th className="p-3">Std Dev</th>
                    <th className="p-3">Min</th>
                    <th className="p-3">25% (Q1)</th>
                    <th className="p-3">Median</th>
                    <th className="p-3">75% (Q3)</th>
                    <th className="p-3">Max</th>
                    <th className="p-3">Skewness</th>
                    <th className="p-3">Outliers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                  {Object.entries(eda.descriptive_statistics).map(([col, s]) => (
                    <tr key={col} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="p-3 font-semibold text-blue-600 dark:text-blue-400">{col}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{s.count}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{s.mean}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{s.std}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{s.min}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{s.q25}</td>
                      <td className="p-3 text-slate-900 dark:text-white font-bold">{s.median}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{s.q75}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{s.max}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{s.skewness}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          s.outliers_count > 0 ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' : 'bg-slate-100 text-slate-500'
                        }`}>
                          {s.outliers_count}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive Distribution Histogram & Boxplot */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Feature Histogram Distribution</h3>
                  <p className="text-xs text-slate-500">10-bin frequency representation for continuous variables</p>
                </div>
                <select
                  value={activeNumCol || ''}
                  onChange={(e) => setActiveNumCol(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  {eda.numerical_columns.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              {activeDist?.histogram ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activeDist.histogram} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis dataKey="range" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '12px' }} 
                      />
                      <Bar dataKey="count" fill="#3B82F6" radius={[4, 4, 0, 0]} name="Frequency" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">No histogram data available.</div>
              )}
            </div>

            {/* Box Plot Quantiles Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Box Plot Quantiles</h3>
              <p className="text-xs text-slate-500">Five-number summary for <b>{activeNumCol}</b></p>

              {activeDist?.box_plot ? (
                <div className="space-y-3 font-mono text-xs pt-2">
                  <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <span className="text-slate-400">Maximum:</span>
                    <span className="font-bold">{activeDist.box_plot.max}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <span className="text-slate-400">Third Quartile (Q3):</span>
                    <span className="font-bold">{activeDist.box_plot.q3}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold border border-blue-200 dark:border-blue-900">
                    <span>Median (Q2):</span>
                    <span>{activeDist.box_plot.median}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <span className="text-slate-400">First Quartile (Q1):</span>
                    <span className="font-bold">{activeDist.box_plot.q1}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <span className="text-slate-400">Minimum:</span>
                    <span className="font-bold">{activeDist.box_plot.min}</span>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-slate-400">Select a column to view quartiles.</div>
              )}
            </div>
          </div>

          {/* Correlation Heatmap */}
          {eda.correlation_matrix && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Pearson Correlation Heatmap</h3>
                <p className="text-xs text-slate-500">Pairwise correlation coefficients (-1.0 to +1.0) indicating linear relationship strength</p>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-center text-xs border-collapse font-mono">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800">
                      <th className="p-3 text-left">Feature</th>
                      {Object.keys(eda.correlation_matrix).map((col) => (
                        <th key={col} className="p-3 whitespace-nowrap">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
                    {Object.entries(eda.correlation_matrix).map(([rCol, rowVals]) => (
                      <tr key={rCol}>
                        <td className="p-3 font-semibold text-left text-slate-900 dark:text-white bg-slate-50/50 dark:bg-slate-800/30 whitespace-nowrap">
                          {rCol}
                        </td>
                        {Object.keys(eda.correlation_matrix).map((cCol) => {
                          const val = rowVals[cCol] !== undefined ? rowVals[cCol] : 0;
                          const isHighPos = val > 0.5;
                          const isHighNeg = val < -0.5;
                          return (
                            <td 
                              key={cCol} 
                              className={`p-3 whitespace-nowrap font-bold ${
                                rCol === cCol
                                  ? 'bg-blue-600 text-white'
                                  : isHighPos
                                  ? 'bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200'
                                  : isHighNeg
                                  ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {val.toFixed(2)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
