import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import MobileFrame from './components/MobileFrame';
import MobileApp from './components/MobileApp';
import AdminDashboard from './components/AdminDashboard';
import { Shield, Eye, Sun, Moon, ToggleLeft, Laptop } from 'lucide-react';

function AppContent() {
  const { theme, toggleTheme } = useTheme();
  const { apiOnline } = useAuth();
  
  // View mode state: 'split' (both), 'mobile' (phone only), 'admin' (dashboard only)
  const [viewMode, setViewMode] = useState('split');

  return (
    <div className="min-h-screen flex flex-col transition-colors duration-300 dark:bg-[#080B11] bg-slate-100 text-slate-800 dark:text-slate-200">
      
      {/* Top Application Bar (Demo HUD) */}
      <header className="h-14 px-6 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B0F19] flex items-center justify-between select-none z-50 shadow-sm">
        
        {/* Title */}
        <div className="flex items-center gap-2">
          <Shield size={20} className="text-red-500 fill-red-500/10" />
          <span className="font-extrabold text-sm tracking-tight text-slate-800 dark:text-white">
            RAPIDRESCUE AI <span className="text-[10px] text-red-500 font-bold uppercase ml-1.5">Command Center</span>
          </span>
        </div>

        {/* View Switch Controller */}
        <div className="flex bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-0.5 rounded-lg text-xs font-semibold">
          <button 
            onClick={() => setViewMode('mobile')}
            className={`px-3 py-1 rounded transition-all flex items-center gap-1.5 ${viewMode === 'mobile' ? 'bg-red-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}
          >
            📲 Mobile App Only
          </button>
          <button 
            onClick={() => setViewMode('admin')}
            className={`px-3 py-1 rounded transition-all flex items-center gap-1.5 ${viewMode === 'admin' ? 'bg-red-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}
          >
            🛡️ Admin Dashboard
          </button>
          <button 
            onClick={() => setViewMode('split')}
            className={`px-3 py-1 rounded transition-all flex items-center gap-1.5 ${viewMode === 'split' ? 'bg-red-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}
          >
            🖥️ Side-by-Side Split View
          </button>
        </div>

        {/* HUD Info Status & Theme Toggle */}
        <div className="flex items-center gap-4">
          
          {/* API Online Status Indicator */}
          <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono font-bold">
            <span className={`w-2.5 h-2.5 rounded-full ${apiOnline ? 'bg-emerald-500 animate-pulse' : 'bg-orange-500 animate-pulse'}`} />
            <span className={apiOnline ? 'text-emerald-500' : 'text-orange-400'}>
              {apiOnline ? 'API FEED: ONLINE (5000)' : 'SANDBOX DEMO MODE'}
            </span>
          </div>

          {/* Theme Toggler */}
          <button 
            onClick={toggleTheme}
            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:scale-105 transition-transform"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
      </header>

      {/* Main Sandbox Viewport */}
      <main className="flex-1 overflow-hidden p-6 flex items-center justify-center">
        <div className="w-full h-full max-w-7xl mx-auto flex items-center justify-center">
          
          {/* Mobile view only */}
          {viewMode === 'mobile' && (
            <div className="py-4">
              <MobileFrame>
                <MobileApp onViewChange={setViewMode} />
              </MobileFrame>
            </div>
          )}

          {/* Admin view only */}
          {viewMode === 'admin' && (
            <div className="w-full h-full rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xl flex bg-[#0A0D14]">
              <AdminDashboard />
            </div>
          )}

          {/* Split view */}
          {viewMode === 'split' && (
            <div className="w-full h-full grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
              
              {/* Left Column: Simulated Mobile */}
              <div className="xl:col-span-4 flex items-center justify-center">
                <MobileFrame>
                  <MobileApp onViewChange={setViewMode} />
                </MobileFrame>
              </div>

              {/* Right Column: Desktop Command Center */}
              <div className="xl:col-span-8 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl flex bg-[#0A0D14] h-[740px]">
                <AdminDashboard />
              </div>

            </div>
          )}

        </div>
      </main>

    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}
