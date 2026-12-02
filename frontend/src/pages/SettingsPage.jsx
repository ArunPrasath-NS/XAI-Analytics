import React from 'react';
import { Link } from 'react-router-dom';
import { Settings, Server, Database, ShieldCheck, Palette, Check, LogIn, LogOut, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function SettingsPage() {
  const { colorTheme, setColorTheme, customBgColor, setCustomColor, THEME_OPTIONS, user, logout, notify } = useApp();

  return (
    <div className="space-y-8 animate-fadeIn max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          System & Engine Settings
        </h2>
        <p className="text-xs text-slate-500">
          Environment configuration, UI theme customizer, database state, and runtime telemetry.
        </p>
      </div>

      <div className="space-y-6">
        {/* Background & Theme Customizer */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Palette className="w-5 h-5 text-blue-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">UI Background & Color Theme</h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Choose your preferred background color scheme. Default is clean Pure White:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
            {THEME_OPTIONS.map((t) => {
              const active = t.id === colorTheme;
              return (
                <div
                  key={t.id}
                  onClick={() => {
                    setColorTheme(t.id);
                    notify(`Applied ${t.name} background`, 'success');
                  }}
                  className={`p-4 rounded-xl border cursor-pointer transition flex flex-col justify-between shadow-sm ${
                    active 
                      ? 'border-blue-500 ring-2 ring-blue-500/30' 
                      : 'border-slate-200 dark:border-slate-700/60 hover:border-slate-400'
                  }`}
                  style={{ backgroundColor: t.card }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span 
                      className="w-6 h-6 rounded-full border border-slate-300 dark:border-white/20 shadow-md" 
                      style={{ backgroundColor: t.bg }}
                    />
                    {active && (
                      <span className="flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/20 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-500/40">
                        <Check className="w-3 h-3" /> Active
                      </span>
                    )}
                  </div>
                  <div>
                    <h4 
                      className="font-bold text-sm mb-0.5"
                      style={{ color: t.isDark ? '#ffffff' : '#0f172a' }}
                    >
                      {t.name}
                    </h4>
                    <p 
                      className="text-[11px]"
                      style={{ color: t.isDark ? '#94a3b8' : '#64748b' }}
                    >
                      {t.desc}
                    </p>
                  </div>
                </div>
              );
            })}

            {/* Custom Color Card */}
            <div
              className={`p-4 rounded-xl border transition flex flex-col justify-between shadow-sm ${
                colorTheme === 'custom' 
                  ? 'border-blue-500 ring-2 ring-blue-500/30' 
                  : 'border-slate-200 dark:border-slate-700/60 hover:border-slate-400'
              }`}
              style={{ backgroundColor: 'var(--bg-card)' }}
            >
              <div className="flex items-center justify-between mb-3">
                <input 
                  type="color" 
                  value={customBgColor || '#ffffff'} 
                  onChange={(e) => setCustomColor(e.target.value)} 
                  className="w-7 h-7 rounded-md cursor-pointer border border-slate-300 dark:border-white/20 bg-transparent p-0"
                  title="Pick your custom hex background color"
                />
                {colorTheme === 'custom' && (
                  <span className="flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/20 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-500/40">
                    <Check className="w-3 h-3" /> Active
                  </span>
                )}
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-0.5">Custom Colour</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono uppercase">{customBgColor}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Backend & Runtime Status */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <Server className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Runtime Telemetry</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <span className="text-slate-400 block mb-1">Backend Server:</span>
              <p className="font-bold text-emerald-600 dark:text-emerald-400">FastAPI REST v1.0.0 (Port 8000)</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <span className="text-slate-400 block mb-1">Database Engine:</span>
              <p className="font-bold text-slate-800 dark:text-slate-200">PostgreSQL (SQLAlchemy ORM + Fallback)</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <span className="text-slate-400 block mb-1">XAI Engines:</span>
              <p className="font-bold text-slate-800 dark:text-slate-200">SHAP 0.54.1 &bull; LIME 0.2.0.1</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <span className="text-slate-400 block mb-1">AutoML Core:</span>
              <p className="font-bold text-slate-800 dark:text-slate-200">Scikit-Learn 1.9 &bull; XGBoost 3.4</p>
            </div>
          </div>
        </div>

        {/* User Profile */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">User Authentication Profile</h3>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-semibold text-[10px] flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Active Session
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Username:</span>
              <span className="font-semibold text-slate-900 dark:text-white">{user?.username || 'demo_analyst'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Email:</span>
              <span className="font-semibold text-slate-900 dark:text-white">{user?.email || 'analyst@enterprise.ai'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Access Level:</span>
              <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-bold uppercase text-[10px]">
                Senior Data Scientist
              </span>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap gap-2.5">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In / Switch Account
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition"
            >
              <UserPlus className="w-3.5 h-3.5 text-slate-500" />
              Register New Account
            </Link>
            <button
              onClick={() => {
                logout();
                notify('Signed out successfully. Switched to guest mode.', 'info');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
