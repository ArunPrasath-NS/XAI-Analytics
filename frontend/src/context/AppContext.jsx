import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api';

const AppContext = createContext();

export const THEME_OPTIONS = [
  { id: 'white', name: 'Pure White', desc: 'Clean Crisp White Background', bg: '#ffffff', card: '#ffffff', isDark: false },
  { id: 'midnight', name: 'Midnight Navy', desc: 'Deep Space Navy Slate', bg: '#0b0f19', card: '#111c30', isDark: true },
  { id: 'obsidian', name: 'Cyber Obsidian', desc: 'True Charcoal Black', bg: '#09090b', card: '#141418', isDark: true },
  { id: 'sapphire', name: 'Sapphire Ocean', desc: 'Royal Marine Blue', bg: '#061124', card: '#0c1d3b', isDark: true },
  { id: 'amethyst', name: 'Deep Amethyst', desc: 'Luxury Cyber Violet', bg: '#0f0a1c', card: '#1a132e', isDark: true },
  { id: 'emerald', name: 'Emerald Forest', desc: 'Cyber Matrix Green', bg: '#05140e', card: '#0a2418', isDark: true },
  { id: 'espresso', name: 'Warm Charcoal', desc: 'Deep Espresso Bronze', bg: '#140f0c', card: '#221915', isDark: true },
  { id: 'cool-slate', name: 'Titanium Mist', desc: 'Soft Cool Grey', bg: '#e8edf3', card: '#f4f7fb', isDark: false },
];

function hexToRgb(hex) {
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  const num = parseInt(c, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function adjustColor(hex, amount) {
  try {
    const [r, g, b] = hexToRgb(hex);
    const clamp = (val) => Math.min(255, Math.max(0, Math.round(val)));
    const nr = clamp(r + amount);
    const ng = clamp(g + amount);
    const nb = clamp(b + amount);
    return `#${((1 << 24) + (nr << 16) + (ng << 8) + nb).toString(16).slice(1)}`;
  } catch (e) {
    return hex;
  }
}

export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [colorTheme, setColorTheme] = useState('white');
  const [customBgColor, setCustomBgColor] = useState('#ffffff');
  
  // Active workflow selections
  const [selectedDatasetId, setSelectedDatasetId] = useState(null);
  const [selectedModelId, setSelectedModelId] = useState(null);
  const [selectedExperimentId, setSelectedExperimentId] = useState(null);
  
  // Global notification banner/toast
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    if (colorTheme === 'custom') {
      const bg = customBgColor;
      const [r, g, b] = hexToRgb(bg);
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const isDark = luminance < 0.6;
      const card = isDark ? adjustColor(bg, 16) : '#ffffff';
      const cardHover = isDark ? adjustColor(bg, 26) : adjustColor(bg, -10);
      const sidebar = isDark ? adjustColor(bg, 8) : '#ffffff';
      const border = isDark ? adjustColor(bg, 32) : '#e2e8f0';

      document.documentElement.className = isDark ? 'dark theme-custom' : 'light theme-custom';
      document.documentElement.style.setProperty('--bg-main', bg);
      document.documentElement.style.setProperty('--bg-card', card);
      document.documentElement.style.setProperty('--bg-card-hover', cardHover);
      document.documentElement.style.setProperty('--bg-sidebar', sidebar);
      document.documentElement.style.setProperty('--bg-header', isDark ? `rgba(${r}, ${g}, ${b}, 0.88)` : 'rgba(255, 255, 255, 0.95)');
      document.documentElement.style.setProperty('--border-subtle', border);
      document.documentElement.style.setProperty('--text-main', isDark ? '#f8fafc' : '#0f172a');
      document.documentElement.style.setProperty('--text-muted', isDark ? '#94a3b8' : '#64748b');
      document.body.style.backgroundColor = bg;
      
      localStorage.setItem('colorTheme', 'custom');
      localStorage.setItem('customBgColor', bg);
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
    } else {
      const active = THEME_OPTIONS.find(t => t.id === colorTheme) || THEME_OPTIONS[0];
      const isDark = active.isDark;
      
      // Clear custom style overrides so theme CSS class applies
      document.documentElement.style.removeProperty('--bg-main');
      document.documentElement.style.removeProperty('--bg-card');
      document.documentElement.style.removeProperty('--bg-card-hover');
      document.documentElement.style.removeProperty('--bg-sidebar');
      document.documentElement.style.removeProperty('--bg-header');
      document.documentElement.style.removeProperty('--border-subtle');
      document.documentElement.style.removeProperty('--text-main');
      document.documentElement.style.removeProperty('--text-muted');

      document.documentElement.className = (isDark ? 'dark ' : 'light ') + `theme-${active.id}`;
      document.body.style.backgroundColor = active.bg;
      localStorage.setItem('colorTheme', active.id);
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
    }
  }, [colorTheme, customBgColor]);

  useEffect(() => {
    // Validate or fetch initial user
    authAPI.me()
      .then(res => setUser(res.data))
      .catch(() => {
        // Fallback demo user
        setUser({ username: 'demo_analyst', full_name: 'Lead Data Scientist', email: 'analyst@enterprise.ai' });
      });
  }, [token]);

  const setCustomColor = (colorHex) => {
    setCustomBgColor(colorHex);
    setColorTheme('custom');
  };

  const toggleTheme = () => {
    setColorTheme(prev => prev === 'white' ? 'midnight' : 'white');
  };

  const notify = (message, type = 'info') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const login = (authToken, userData) => {
    localStorage.setItem('token', authToken);
    setToken(authToken);
    setUser(userData);
    notify('Successfully authenticated', 'success');
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken('');
    setUser(null);
    notify('Logged out', 'info');
  };

  const currentThemeObj = colorTheme === 'custom' 
    ? { id: 'custom', name: 'Custom Colour', bg: customBgColor, card: '#ffffff', isDark: false }
    : (THEME_OPTIONS.find(t => t.id === colorTheme) || THEME_OPTIONS[0]);

  return (
    <AppContext.Provider value={{
      user,
      token,
      login,
      logout,
      theme: currentThemeObj.isDark ? 'dark' : 'light',
      colorTheme,
      setColorTheme,
      customBgColor,
      setCustomColor,
      THEME_OPTIONS,
      activeTheme: currentThemeObj,
      toggleTheme,
      selectedDatasetId,
      setSelectedDatasetId,
      selectedModelId,
      setSelectedModelId,
      selectedExperimentId,
      setSelectedExperimentId,
      notification,
      notify
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
