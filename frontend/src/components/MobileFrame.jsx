import React from 'react';
import { Wifi, Battery, Signal } from 'lucide-react';

export default function MobileFrame({ children }) {
  // Get current local time format (e.g. 12:41)
  const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="relative mx-auto w-[360px] h-[740px] rounded-[48px] border-[10px] border-slate-900 dark:border-slate-800 bg-slate-950 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col transition-all duration-300">
      
      {/* Top Camera Notch/Dynamic Island */}
      <div className="absolute top-0 inset-x-0 h-6 flex justify-center z-50 pointer-events-none">
        <div className="w-32 h-4.5 bg-slate-900 dark:bg-slate-800 rounded-b-xl flex items-center justify-between px-3 text-[9px] text-white">
          <div className="w-1.5 h-1.5 rounded-full bg-slate-800 dark:bg-slate-950" />
          <div className="w-8 h-1 bg-slate-750 rounded-full" />
          <div className="w-2.5 h-2.5 rounded-full bg-slate-950 border border-slate-800" />
        </div>
      </div>

      {/* OS Status Bar */}
      <div className="h-9 px-6 bg-slate-100 dark:bg-[#0B0F19] text-slate-800 dark:text-slate-200 text-[10px] flex items-center justify-between select-none z-45 border-b border-slate-200/50 dark:border-slate-800/30">
        <span className="font-semibold">{timeString}</span>
        <div className="flex items-center gap-1.5">
          <Signal size={10} className="stroke-[2.5]" />
          <span className="font-bold text-[8px] leading-none">5G</span>
          <Wifi size={10} className="stroke-[2.5]" />
          <Battery size={12} className="stroke-[2.5]" />
        </div>
      </div>

      {/* Screen Viewport */}
      <div className="flex-1 overflow-y-auto relative no-scrollbar flex flex-col bg-slate-50 dark:bg-[#0B0F19]">
        {children}
      </div>

      {/* Bottom Apple/Android Home Indicator Bar */}
      <div className="h-5 bg-slate-100 dark:bg-[#0B0F19] flex items-center justify-center select-none pb-1.5 border-t border-slate-200/50 dark:border-slate-800/30">
        <div className="w-28 h-1 bg-slate-400 dark:bg-slate-700 rounded-full" />
      </div>
    </div>
  );
}
