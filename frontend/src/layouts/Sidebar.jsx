import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, FolderKanban, UploadCloud, Cpu, 
  BarChart3, Sparkles, GitCompare, Eye, 
  Compass, Calculator, FileSpreadsheet, Settings,
  Database, ShieldCheck, BarChart2, Bot
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const navItems = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'My Projects', path: '/projects', icon: FolderKanban },
  { name: 'Dataset Upload', path: '/datasets', icon: UploadCloud },
  { name: 'Data Preprocessing', path: '/preprocessing', icon: Cpu },
  { name: 'Exploratory Analysis', path: '/eda', icon: BarChart3 },
  { name: 'AutoML Engine', path: '/automl', icon: Sparkles },
  { name: 'Model Comparison', path: '/compare', icon: GitCompare },
  { name: 'Explainable AI', path: '/xai', icon: Eye },
  { name: 'Decision Support', path: '/decision-support', icon: Compass },
  { name: 'Predictions', path: '/predictions', icon: Calculator },
  { name: 'Reports', path: '/reports', icon: FileSpreadsheet },
  { name: 'Power BI Studio', path: '/powerbi', icon: BarChart2 },
  { name: 'AI Copilot Chat', path: '/copilot', icon: Bot },
  { name: 'Settings', path: '/settings', icon: Settings },
];

export default function Sidebar() {
  const { selectedDatasetId, selectedModelId } = useApp();

  return (
    <aside 
      className="w-64 flex-shrink-0 flex flex-col h-screen sticky top-0 transition-colors duration-200 border-r"
      style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-subtle)' }}
    >
      {/* Brand Header */}
      <div 
        className="h-16 flex items-center px-6 border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-bold text-base text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5">
              XAI Analytics
            </h1>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wider">
              AutoML & Decision Engine
            </p>
          </div>
        </div>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        <div className="px-3 pb-2 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
          Framework Modules
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `
                flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150
                ${isActive 
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-600/20 dark:text-blue-400 font-semibold shadow-sm border border-blue-200 dark:border-blue-500/30' 
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-slate-200'}
              `}
            >
              <Icon className="h-4 w-4 flex-shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </div>

      {/* Active Pipeline Status Pill */}
      <div 
        className="p-4 border-t text-xs"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase mb-2">
          Active Workspace
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-blue-500" /> Dataset
            </span>
            <span className="font-mono bg-blue-50 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-800/50 px-1.5 py-0.5 rounded text-[11px] text-blue-700 dark:text-blue-300">
              {selectedDatasetId ? `#${selectedDatasetId}` : 'None'}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-indigo-500" /> Active Model
            </span>
            <span className="font-mono bg-indigo-50 dark:bg-indigo-950/80 border border-indigo-200 dark:border-indigo-800/50 px-1.5 py-0.5 rounded text-[11px] text-indigo-700 dark:text-indigo-300">
              {selectedModelId ? `#${selectedModelId}` : 'None'}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
