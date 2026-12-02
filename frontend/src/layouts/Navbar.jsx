import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Palette, Sparkles, Check, ChevronDown, User, 
  LogOut, LogIn, UserPlus, Settings, ShieldCheck 
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { datasetAPI } from '../services/api';

export default function Navbar() {
  const { colorTheme, setColorTheme, customBgColor, setCustomColor, THEME_OPTIONS, activeTheme, user, logout, notify, setSelectedDatasetId } = useApp();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  
  const paletteRef = useRef(null);
  const userMenuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function handleClickOutside(event) {
      if (paletteRef.current && !paletteRef.current.contains(event.target)) {
        setPaletteOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSeedSamples = async () => {
    try {
      const res = await datasetAPI.seedSamples();
      notify(`Loaded ${res.data.length} real sample datasets into workspace!`, 'success');
      if (res.data.length > 0) {
        setSelectedDatasetId(res.data[0].id);
      }
    } catch (err) {
      notify('Sample datasets loaded or already present', 'info');
    }
  };

  const handleLogout = () => {
    logout();
    setUserMenuOpen(false);
    navigate('/login');
  };

  return (
    <header 
      className="h-16 px-6 flex items-center justify-between sticky top-0 z-30 transition-colors duration-200 border-b backdrop-blur-md"
      style={{ backgroundColor: 'var(--bg-header)', borderColor: 'var(--border-subtle)' }}
    >
      {/* Left indicator */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          Backend & Engine Online
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-3">
        {/* Quick sample dataset loader */}
        <button
          onClick={handleSeedSamples}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900 transition"
          title="Click to load built-in Telecom Churn, Housing Valuation, and Customer Segmentation datasets"
        >
          <Sparkles className="w-3.5 h-3.5 text-blue-500" />
          Load Demo Datasets
        </button>

        {/* Theme Palette Switcher */}
        <div className="relative" ref={paletteRef}>
          <button
            onClick={() => setPaletteOpen(!paletteOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition hover:opacity-90 shadow-sm"
            style={{ 
              backgroundColor: 'var(--bg-card)', 
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-main)'
            }}
            title="Change UI Background Colour"
          >
            <span 
              className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-white/20 shadow-inner flex-shrink-0" 
              style={{ backgroundColor: activeTheme.bg }}
            />
            <span className="hidden sm:inline font-medium">{activeTheme.name}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>

          {paletteOpen && (
            <div 
              className="absolute right-0 mt-2 w-72 rounded-xl border shadow-2xl p-2.5 z-50 animate-fadeIn"
              style={{ 
                backgroundColor: 'var(--bg-card)', 
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)'
              }}
            >
              <div className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/10 mb-1 flex items-center justify-between">
                <span>UI Background Colour</span>
                <Palette className="w-3.5 h-3.5 text-blue-500" />
              </div>
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {THEME_OPTIONS.map((themeOption) => {
                  const isSelected = themeOption.id === colorTheme;
                  return (
                    <button
                      key={themeOption.id}
                      onClick={() => {
                        setColorTheme(themeOption.id);
                        setPaletteOpen(false);
                        notify(`Applied background: ${themeOption.name}`, 'info');
                      }}
                      className={`w-full flex items-center justify-between p-2 rounded-lg text-xs font-medium transition text-left ${
                        isSelected 
                          ? 'bg-blue-50 text-blue-600 dark:bg-blue-600/20 dark:text-blue-400 font-semibold border border-blue-200 dark:border-blue-500/30' 
                          : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span 
                          className="w-4 h-4 rounded-full border border-slate-300 dark:border-white/20 shadow-sm flex-shrink-0"
                          style={{ backgroundColor: themeOption.bg }}
                        />
                        <div>
                          <p className="leading-tight font-semibold">{themeOption.name}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">{themeOption.desc}</p>
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-blue-500 flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Custom Colour Picker Section */}
              <div className="pt-2.5 mt-1.5 border-t border-slate-200 dark:border-white/10 px-2 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Custom Colour</p>
                  <p className="text-[9px] text-slate-500 dark:text-slate-400">Pick any background color</p>
                </div>
                <div className="flex items-center gap-2">
                  <input 
                    type="color" 
                    value={customBgColor || '#ffffff'} 
                    onChange={(e) => setCustomColor(e.target.value)} 
                    className="w-7 h-7 rounded-md cursor-pointer border border-slate-300 dark:border-white/20 bg-transparent p-0"
                    title="Choose custom background hex color"
                  />
                  <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300 uppercase">{customBgColor}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* User profile dropdown */}
        <div className="relative" ref={userMenuRef}>
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2.5 pl-3 border-l text-left transition hover:opacity-85"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white text-xs font-bold shadow-sm">
              {user?.username ? user.username.substring(0, 2).toUpperCase() : 'AI'}
            </div>
            <div className="hidden md:block text-left text-xs">
              <p className="font-semibold leading-tight text-slate-800 dark:text-white flex items-center gap-1">
                {user?.full_name || user?.username || 'Analyst'}
                <ChevronDown className="w-3 h-3 opacity-60" />
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {user?.username ? `@${user.username}` : 'Demo Workspace'}
              </p>
            </div>
          </button>

          {/* User Menu Modal */}
          {userMenuOpen && (
            <div 
              className="absolute right-0 mt-2 w-64 rounded-xl border shadow-2xl p-2 z-50 animate-fadeIn"
              style={{ 
                backgroundColor: 'var(--bg-card)', 
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)'
              }}
            >
              {/* Profile Card */}
              <div className="p-3 border-b border-slate-200 dark:border-white/10 mb-1">
                <p className="font-bold text-xs text-slate-900 dark:text-white leading-tight">
                  {user?.full_name || user?.username || 'Lead Data Scientist'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user?.email || 'analyst@enterprise.ai'}
                </p>
                <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[10px] font-bold uppercase tracking-wider">
                  <ShieldCheck className="w-3 h-3 text-blue-500" />
                  Senior Data Scientist
                </div>
              </div>

              {/* Links */}
              <div className="space-y-0.5 text-xs">
                <Link
                  to="/settings"
                  onClick={() => setUserMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 transition text-slate-700 dark:text-slate-300 font-medium"
                >
                  <Settings className="w-4 h-4 text-slate-400" /> Account Settings
                </Link>
                <Link
                  to="/login"
                  onClick={() => setUserMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 transition text-slate-700 dark:text-slate-300 font-medium"
                >
                  <LogIn className="w-4 h-4 text-blue-500" /> Sign In / Switch Account
                </Link>
                <Link
                  to="/register"
                  onClick={() => setUserMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 transition text-slate-700 dark:text-slate-300 font-medium"
                >
                  <UserPlus className="w-4 h-4 text-indigo-500" /> Create New Account
                </Link>

                <div className="pt-1 mt-1 border-t border-slate-200 dark:border-white/10">
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-semibold transition text-left"
                  >
                    <LogOut className="w-4 h-4" /> Sign Out
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
