import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import ChatbotWidget from '../components/ChatbotWidget';
import { useApp } from '../context/AppContext';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function Layout() {
  const { notification, token } = useApp();
  const location = useLocation();

  if (!token && !['/login', '/register'].includes(location.pathname)) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return (
    <div 
      className="flex min-h-screen font-sans transition-colors duration-200"
      style={{ backgroundColor: 'var(--bg-main)', color: 'var(--text-main)' }}
    >
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar />
        
        {/* Global Notification Banner */}
        {notification && (
          <div className="px-8 pt-4">
            <div className={`p-3 rounded-lg flex items-center justify-between text-sm shadow-md transition-all ${
              notification.type === 'success' 
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30' 
                : notification.type === 'error'
                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                : 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/30'
            }`}>
              <div className="flex items-center gap-2">
                {notification.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                {notification.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-500" />}
                {notification.type === 'info' && <Info className="w-4 h-4 text-blue-500" />}
                <span className="font-medium">{notification.message}</span>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 p-8 overflow-y-auto max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Global AI Analytics Copilot Floating Assistant */}
      <ChatbotWidget />
    </div>
  );
}
