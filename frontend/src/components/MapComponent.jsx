import React, { useState, useEffect } from 'react';
import { Shield, MapPin, User, Navigation, Eye, AlertTriangle } from 'lucide-react';

export default function MapComponent({ incidents = [], responders = [], userLocation, activeSOS, onSelectIncident }) {
  const [radarAngle, setRadarAngle] = useState(0);

  // Animate the radar sweep line
  useEffect(() => {
    const interval = setInterval(() => {
      setRadarAngle((prev) => (prev + 2) % 360);
    }, 30);
    return () => clearInterval(interval);
  }, []);

  // Map user location to SVG grid (width: 500, height: 400)
  // Base point represents user location at center (250, 200)
  const getUserCoordinates = () => {
    return { x: 250, y: 200 };
  };

  // Convert GPS coordinates differential to grid pixels (1 unit lat/lng diff ~ 1000 pixels scale)
  const getGridPosition = (lat, lng) => {
    if (!userLocation) return { x: 250, y: 200 };
    const dx = (lng - userLocation.lng) * 4000;
    const dy = (userLocation.lat - lat) * 4000; // y-axis inverted in SVG
    return {
      x: Math.max(20, Math.min(480, 250 + dx)),
      y: Math.max(20, Math.min(380, 200 + dy))
    };
  };

  return (
    <div className="relative w-full h-[320px] md:h-[400px] bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-inner font-mono text-xs text-slate-400">
      {/* Background Grid Lines */}
      <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(51, 65, 85, 0.3)" strokeWidth="1" />
          </pattern>
          <radialGradient id="radar-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(239, 68, 68, 0.15)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
          </radialGradient>
        </defs>
        
        {/* Grid Pattern */}
        <rect width="100%" height="100%" fill="url(#grid)" />
        
        {/* Concentric Radar Circles */}
        <circle cx="250" cy="200" r="60" fill="none" stroke="rgba(148, 163, 184, 0.15)" strokeWidth="1" strokeDasharray="4 4" />
        <circle cx="250" cy="200" r="120" fill="none" stroke="rgba(148, 163, 184, 0.12)" strokeWidth="1" />
        <circle cx="250" cy="200" r="180" fill="none" stroke="rgba(148, 163, 184, 0.08)" strokeWidth="1" strokeDasharray="6 4" />
        
        {/* Radar Sweep Line */}
        <line 
          x1="250" y1="200" 
          x2={250 + 220 * Math.cos((radarAngle * Math.PI) / 180)} 
          y2={200 + 220 * Math.sin((radarAngle * Math.PI) / 180)} 
          stroke="rgba(239, 68, 68, 0.25)" 
          strokeWidth="2" 
        />
        
        {/* Active SOS Danger Glow */}
        {activeSOS && (
          <circle cx="250" cy="200" r="100" fill="url(#radar-glow)" className="animate-pulse" />
        )}
      </svg>

      {/* Interface HUD Overlay */}
      <div className="absolute top-3 left-3 bg-slate-950/80 px-2 py-1 rounded text-[10px] text-emerald-400 border border-emerald-500/20 backdrop-blur">
        GPS SYS: ACTIVE (37.7749, -122.4194)
      </div>

      <div className="absolute top-3 right-3 bg-slate-950/80 px-2 py-1 rounded text-[10px] text-sky-400 border border-sky-500/20 backdrop-blur">
        RADIUS: 5.0 KM
      </div>

      {/* Render Citizens / User Pin */}
      <div 
        className="absolute w-6 h-6 -ml-3 -mt-3 flex items-center justify-center transition-all duration-300"
        style={{ left: '250px', top: '200px' }}
      >
        <span className="absolute w-8 h-8 rounded-full bg-blue-500/30 animate-ping" />
        <div className="w-4 h-4 rounded-full bg-blue-500 border-2 border-white dark:border-slate-950 flex items-center justify-center text-white shadow shadow-blue-500">
          <User size={10} />
        </div>
        <div className="absolute top-5 bg-slate-950/90 text-white font-semibold rounded px-1 text-[8px] whitespace-nowrap">
          Me (User)
        </div>
      </div>

      {/* Render Active SOS Pin (Self) */}
      {activeSOS && (
        <div 
          className="absolute w-8 h-8 -ml-4 -mt-4 flex items-center justify-center cursor-pointer"
          style={{ left: '250px', top: '200px' }}
        >
          <span className="absolute w-12 h-12 rounded-full bg-red-600/40 animate-ping" />
          <div className="w-6 h-6 rounded-full bg-red-600 border border-white flex items-center justify-center text-white shadow-lg animate-bounce">
            <AlertTriangle size={12} className="animate-pulse" />
          </div>
        </div>
      )}

      {/* Render Other Incidents */}
      {incidents.filter(inc => inc._id !== activeSOS?._id).map((inc) => {
        const pos = getGridPosition(inc.location.lat, inc.location.lng);
        const isPending = inc.status === 'Pending';
        const isVerifying = inc.status === 'Verifying';
        const isResolved = inc.status === 'Resolved';
        const isDispatching = inc.status === 'Dispatching';
        
        let colorClass = 'bg-orange-500 shadow-orange-500';
        let pingColor = 'bg-orange-500/20';
        if (isResolved) {
          colorClass = 'bg-emerald-500 shadow-emerald-500';
          pingColor = 'bg-emerald-500/10';
        } else if (isPending) {
          colorClass = 'bg-red-500 shadow-red-500 animate-pulse';
          pingColor = 'bg-red-500/30';
        } else if (isDispatching) {
          colorClass = 'bg-sky-500 shadow-sky-500';
          pingColor = 'bg-sky-500/20';
        }

        return (
          <div 
            key={inc._id}
            className="absolute w-6 h-6 -ml-3 -mt-3 flex items-center justify-center cursor-pointer group hover:scale-125 transition-transform"
            style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
            onClick={() => onSelectIncident && onSelectIncident(inc)}
          >
            {!isResolved && <span className={`absolute w-8 h-8 rounded-full ${pingColor} animate-ping`} />}
            <div className={`w-4 h-4 rounded-full ${colorClass} border-2 border-white dark:border-slate-950 flex items-center justify-center text-white`}>
              <Shield size={9} />
            </div>
            <div className="absolute top-5 bg-slate-950/90 text-white rounded px-1 py-0.5 text-[8px] whitespace-nowrap opacity-60 group-hover:opacity-100 transition-opacity">
              {inc.type} ({inc.status})
            </div>
          </div>
        );
      })}

      {/* Render Responders */}
      {responders.map((resp) => {
        const pos = getGridPosition(resp.liveLocation.lat, resp.liveLocation.lng);
        return (
          <div 
            key={resp._id}
            className="absolute w-6 h-6 -ml-3 -mt-3 flex items-center justify-center"
            style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
          >
            <div className="w-4 h-4 rounded bg-emerald-600 border border-white dark:border-slate-950 flex items-center justify-center text-white shadow shadow-emerald-500">
              <Navigation size={10} className="rotate-45" />
            </div>
            <div className="absolute -top-5 bg-slate-950/90 text-emerald-300 rounded px-1 text-[8px] whitespace-nowrap">
              {resp.profession} ({resp.distance ? `${resp.distance}m` : 'Active'})
            </div>
          </div>
        );
      })}

      {/* Map Legend */}
      <div className="absolute bottom-3 right-3 bg-slate-950/80 p-2 rounded border border-slate-800 text-[9px] grid grid-cols-2 gap-x-3 gap-y-1 backdrop-blur select-none">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded bg-blue-500" />
          <span>User Location</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded bg-red-500" />
          <span>SOS / Alert</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded bg-emerald-600" />
          <span>Responder</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded bg-sky-500" />
          <span>Dispatch Active</span>
        </div>
      </div>
    </div>
  );
}
