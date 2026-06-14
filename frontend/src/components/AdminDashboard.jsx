import React, { useState, useEffect } from 'react';
import { 
  Shield, AlertTriangle, Play, RefreshCw, BarChart2, ShieldAlert, 
  MapPin, CheckCircle, XCircle, ArrowRight, Truck, UserCheck, AlertOctagon, Info
} from 'lucide-react';
import { useAuth, API_BASE } from '../context/AuthContext';
import MapComponent from './MapComponent';

export default function AdminDashboard() {
  const { user, notifications, activeSOS, responders, addNotification } = useAuth();
  
  // Admin Page state
  const [activeTab, setActiveTab] = useState('monitoring');

  // Database states
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIncident, setSelectedIncident] = useState(null);
  
  // Analytics State
  const [analyticsData, setAnalyticsData] = useState({
    metrics: { totalIncidents: 0, pendingIncidents: 0, activeDispatches: 0, resolvedIncidents: 0, falseAlarmRate: 12, averageResponseTime: '4m 12s' },
    categoryDistribution: [],
    timeline: []
  });

  // Verification Form Inputs
  const [verificationRemarks, setVerificationRemarks] = useState('');
  
  // dispatch agency input
  const [dispatchAgency, setDispatchAgency] = useState('');

  // Fetch reports on load
  const fetchReports = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/reports/all`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setIncidents(data);
      }
    } catch (e) {
      // Offline mock data
      setIncidents([
        { _id: 'i1', type: 'Fire Emergency', severity: 9, status: 'Pending', location: { lat: 37.7760, lng: -122.4170 }, aiSummary: 'Flames rising from trash bin spreading to structural wall.', priority: 'HIGH', createdAt: new Date(Date.now() - 100000).toISOString() },
        { _id: 'i2', type: 'Road Accident', severity: 7, status: 'Verifying', location: { lat: 37.7730, lng: -122.4200 }, aiSummary: 'Double sedan rear impact fender bender. Glass on road.', priority: 'MEDIUM', createdAt: new Date(Date.now() - 200000).toISOString() },
        { _id: 'i3', type: 'Crime Incident', severity: 10, status: 'Dispatching', location: { lat: 37.7800, lng: -122.4150 }, aiSummary: 'Assault with physical weapons reported in public parking lot.', priority: 'CRITICAL', createdAt: new Date(Date.now() - 300000).toISOString() }
      ]);
    }
    setLoading(false);
  };

  const fetchAnalytics = async () => {
    try {
      const res = await fetch(`${API_BASE}/analytics/summary`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAnalyticsData(data);
      }
    } catch (e) {
      setAnalyticsData({
        metrics: { totalIncidents: 12, pendingIncidents: 3, activeDispatches: 4, resolvedIncidents: 5, falseAlarmRate: 15, averageResponseTime: '4m 32s' },
        categoryDistribution: [
          { name: 'Fire Emergency', value: 3 },
          { name: 'Road Accident', value: 4 },
          { name: 'Medical Emergency', value: 2 },
          { name: 'Crime Incident', value: 3 }
        ],
        timeline: [
          { name: '08:00', alerts: 2 },
          { name: '10:00', alerts: 5 },
          { name: '12:00', alerts: 8 },
          { name: '14:00', alerts: 4 },
          { name: '16:00', alerts: 7 },
          { name: '18:00', alerts: 10 }
        ]
      });
    }
  };

  useEffect(() => {
    fetchReports();
    fetchAnalytics();
  }, []);

  // Listen to local SOS trigger from citizen side
  useEffect(() => {
    if (activeSOS) {
      // Add SOS to top of lists
      setIncidents(prev => {
        const match = prev.find(i => i._id === activeSOS._id);
        if (match) return prev;
        return [activeSOS, ...prev];
      });
    }
  }, [activeSOS]);

  // Handle Verification Action
  const verifyIncident = async (id, isFalse) => {
    try {
      const res = await fetch(`${API_BASE}/reports/${id}/verify`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          status: isFalse ? 'Resolved' : 'Verifying',
          isFalseAlarm: isFalse,
          remarks: verificationRemarks
        })
      });
      if (res.ok) {
        const updated = await res.json();
        setIncidents(prev => prev.map(item => item._id === id ? updated : item));
        setSelectedIncident(updated);
        setVerificationRemarks('');
        addNotification('Incident Reviewed', `Incident classification confirmed. Status: ${updated.status}`, 'success');
        fetchAnalytics();
      }
    } catch (err) {
      // Mock fallback update
      setIncidents(prev => prev.map(item => {
        if (item._id === id) {
          return {
            ...item,
            status: isFalse ? 'Resolved' : 'Verifying',
            aiSummary: isFalse ? `Dismissed as FALSE ALARM: ${verificationRemarks}` : item.aiSummary
          };
        }
        return item;
      }));
      setVerificationRemarks('');
      addNotification('Offline Update', 'Mock state updated locally.', 'info');
    }
  };

  // Handle Dispatch Agency Assignment
  const assignAgency = async (id) => {
    if (!dispatchAgency) return;
    try {
      const res = await fetch(`${API_BASE}/reports/${id}/assign`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          agency: dispatchAgency,
          responderIds: responders.slice(0, 2).map(r => r.user) // assign first two mock responders
        })
      });
      if (res.ok) {
        const updated = await res.json();
        setIncidents(prev => prev.map(item => item._id === id ? updated : item));
        setSelectedIncident(updated);
        setDispatchAgency('');
        addNotification('Agency Dispatched', `Assigned agency: ${dispatchAgency}`, 'success');
      }
    } catch (err) {
      setIncidents(prev => prev.map(item => {
        if (item._id === id) {
          return {
            ...item,
            status: 'Dispatching',
            assignedAgency: dispatchAgency
          };
        }
        return item;
      }));
      setDispatchAgency('');
      addNotification('Offline Dispatch', 'Agency mock-assigned.', 'info');
    }
  };

  return (
    <div className="flex-1 flex bg-[#0A0D14] text-slate-100 min-h-screen">
      
      {/* Sidebar Navigation */}
      <div className="w-60 border-r border-slate-800 bg-[#0F1420] flex flex-col p-4 select-none">
        
        {/* Title logo */}
        <div className="flex items-center gap-2 mb-8 px-2">
          <Shield size={24} className="text-red-500 fill-red-500/20" />
          <div>
            <h2 className="font-extrabold text-sm tracking-tight text-white uppercase">RapidRescue</h2>
            <p className="text-[9px] text-red-500 font-bold uppercase tracking-widest leading-none">ADMIN HUB</p>
          </div>
        </div>

        {/* Tab Items */}
        <div className="flex-1 space-y-1.5">
          <button 
            onClick={() => setActiveTab('monitoring')}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition ${activeTab === 'monitoring' ? 'bg-red-500 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <ShieldAlert size={16} /> Incident Monitoring
          </button>
          <button 
            onClick={() => setActiveTab('vision')}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition ${activeTab === 'vision' ? 'bg-red-500 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <Play size={16} /> AI Detection Queue
          </button>
          <button 
            onClick={() => setActiveTab('map')}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition ${activeTab === 'map' ? 'bg-red-500 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <MapPin size={16} /> Command Map
          </button>
          <button 
            onClick={() => setActiveTab('analytics')}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition ${activeTab === 'analytics' ? 'bg-red-500 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <BarChart2 size={16} /> Response Analytics
          </button>
          <button 
            onClick={() => setActiveTab('responders')}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition ${activeTab === 'responders' ? 'bg-red-500 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <UserCheck size={16} /> Responder Roster
          </button>
        </div>

        {/* User login signoff */}
        <div className="border-t border-slate-800 pt-4 px-2 text-[10px] text-slate-500 font-mono">
          <div>ADMIN ROOT SESSION</div>
          <div className="text-[8px] text-emerald-500 mt-1">ONLINE FEED SYNCED</div>
        </div>
      </div>

      {/* Main Panel Content Area */}
      <div className="flex-1 flex flex-col overflow-y-auto p-6">
        
        {/* Header HUD */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-xl font-bold text-white capitalize">{activeTab.replace('-', ' ')} Control Deck</h1>
            <p className="text-xs text-slate-500">Live operational command feed</p>
          </div>
          <button 
            onClick={() => { fetchReports(); fetchAnalytics(); }}
            className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-xs px-3 py-1.5 rounded-lg border border-slate-700 font-semibold"
          >
            <RefreshCw size={12} /> Sync Feed
          </button>
        </div>

        {/* Tab Switch Layout */}

        {/* 1. INCIDENT MONITORING */}
        {activeTab === 'monitoring' && (
          <div className="grid grid-cols-3 gap-6">
            
            {/* List block */}
            <div className="col-span-2 space-y-4">
              <div className="bg-[#0F1420] border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
                <table className="w-full text-left text-xs font-mono select-none">
                  <thead>
                    <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 font-bold uppercase text-[9px] tracking-wider">
                      <th className="p-3">Ref ID</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Severity</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40">
                    {loading ? (
                      <tr><td colSpan="5" className="p-6 text-center text-slate-500">Loading dispatcher logs...</td></tr>
                    ) : incidents.length === 0 ? (
                      <tr><td colSpan="5" className="p-6 text-center text-slate-500">No active incidents reported.</td></tr>
                    ) : (
                      incidents.map((inc) => (
                        <tr 
                          key={inc._id}
                          onClick={() => setSelectedIncident(inc)}
                          className={`hover:bg-slate-800/30 cursor-pointer transition ${selectedIncident?._id === inc._id ? 'bg-red-500/5 border-l-2 border-l-red-500' : ''}`}
                        >
                          <td className="p-3 font-semibold text-slate-400">#{inc._id.substring(0, 8)}</td>
                          <td className="p-3 font-bold text-white">{inc.type}</td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${inc.severity >= 8 ? 'bg-red-950 text-red-400 border border-red-800/30' : 'bg-orange-950 text-orange-400'}`}>
                              {inc.severity}/10
                            </span>
                          </td>
                          <td className="p-3">
                            <span className="font-semibold text-emerald-400 text-[10px] uppercase">
                              {inc.status}
                            </span>
                          </td>
                          <td className="p-3 text-[10px] text-slate-500">{new Date(inc.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Inspect Detail Card */}
            <div className="col-span-1">
              {selectedIncident ? (
                <div className="bg-[#0F1420] border border-slate-800 p-5 rounded-2xl shadow-lg space-y-4">
                  <div className="border-b border-slate-800 pb-3 flex justify-between items-start">
                    <div>
                      <span className="text-[9px] font-bold text-red-500 uppercase tracking-widest block">INCIDENT REPORT</span>
                      <h3 className="font-black text-lg text-white mt-0.5">{selectedIncident.type}</h3>
                    </div>
                    <span className="bg-red-950 text-red-400 border border-red-800/30 px-2 py-0.5 rounded text-[9px] font-bold">
                      {selectedIncident.priority}
                    </span>
                  </div>

                  <div className="text-[10px] font-mono space-y-1 text-slate-400">
                    <div>GPS Coordinates: {selectedIncident.location.lat.toFixed(6)}, {selectedIncident.location.lng.toFixed(6)}</div>
                    <div>Timestamp: {new Date(selectedIncident.createdAt).toLocaleString()}</div>
                    {selectedIncident.assignedAgency && (
                      <div className="text-emerald-400 font-bold mt-2">Dispatched Agency: {selectedIncident.assignedAgency}</div>
                    )}
                  </div>

                  <div className="p-3 bg-slate-900/60 rounded border border-slate-800 text-[11px] leading-relaxed text-slate-300">
                    <strong>AI Summary:</strong> {selectedIncident.aiSummary}
                  </div>

                  {/* 2. Verification actions */}
                  {selectedIncident.status === 'Pending' && (
                    <div className="border-t border-slate-800 pt-4 space-y-3">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Verification Panel</span>
                      
                      <input 
                        type="text" 
                        value={verificationRemarks}
                        onChange={(e) => setVerificationRemarks(e.target.value)}
                        placeholder="Add remarks or false alarm reason..."
                        className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                      />

                      <div className="flex gap-2">
                        <button 
                          onClick={() => verifyIncident(selectedIncident._id, true)}
                          className="flex-1 bg-red-950/40 hover:bg-red-900/50 border border-red-900/40 text-red-400 py-2 rounded text-[10px] font-bold flex items-center justify-center gap-1 uppercase"
                        >
                          <XCircle size={12} /> False Alert
                        </button>
                        <button 
                          onClick={() => verifyIncident(selectedIncident._id, false)}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded text-[10px] font-bold flex items-center justify-center gap-1 uppercase shadow"
                        >
                          <CheckCircle size={12} /> Verify Case
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 3. Agency assignments */}
                  {selectedIncident.status === 'Verifying' && (
                    <div className="border-t border-slate-800 pt-4 space-y-3">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Dispatch Agency</span>
                      
                      <select 
                        value={dispatchAgency}
                        onChange={(e) => setDispatchAgency(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-850 p-2 text-xs rounded text-slate-200 outline-none"
                      >
                        <option value="">-- Choose Agency to Dispatch --</option>
                        <option value="Municipal Fire Department">Municipal Fire Department</option>
                        <option value="District Police Force">District Police Force</option>
                        <option value="City Ambulance Service">City Ambulance Service</option>
                        <option value="Disaster Relief Response Agency">Disaster Relief Response Agency</option>
                      </select>

                      <button 
                        onClick={() => assignAgency(selectedIncident._id)}
                        className="w-full bg-red-500 hover:bg-red-600 text-white py-2 rounded text-[10px] font-bold flex items-center justify-center gap-1 uppercase"
                      >
                        <Truck size={12} /> Dispatch Emergency Force
                      </button>
                    </div>
                  )}

                </div>
              ) : (
                <div className="bg-[#0F1420]/60 border border-slate-800 p-6 rounded-2xl text-center text-xs text-slate-500 flex flex-col items-center justify-center h-48 select-none">
                  <Info size={24} className="mb-2 text-slate-700" />
                  Select an incident from logs table to review AI summary and trigger responder dispatches.
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. AI DETECTION QUEUE */}
        {activeTab === 'vision' && (
          <div className="grid grid-cols-2 gap-6 select-none">
            
            {/* Left preview box */}
            <div className="bg-[#0F1420] border border-slate-800 p-5 rounded-2xl space-y-4">
              <h3 className="font-bold text-sm text-white">Live Computer Vision Sub-System</h3>
              <p className="text-[11px] text-slate-400">Evaluating frames from citizen scanner uploads.</p>
              
              <div className="relative aspect-video rounded-xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center">
                <div className="absolute top-3 left-3 bg-red-600 text-[9px] font-bold px-1.5 py-0.5 rounded animate-pulse uppercase">Live AI stream</div>
                
                {/* Simulated Bounding Box Grid */}
                <div className="absolute border-4 border-red-500 glow-red rounded flex flex-col justify-between p-1.5" style={{ top: '20%', left: '25%', width: '50%', height: '55%' }}>
                  <span className="bg-red-500 text-white font-mono text-[8px] font-bold px-1 rounded self-start">FIRE: 94%</span>
                  <span className="bg-red-700 text-white font-mono text-[8px] font-bold px-1 rounded self-end">SEVERITY: 9</span>
                </div>
                
                {/* Horizontal scanning light */}
                <div className="absolute inset-x-0 h-0.5 bg-red-500 animate-scan" />
              </div>

              <div className="p-3 bg-slate-900/60 rounded border border-slate-800 text-[10px] text-slate-400 leading-normal">
                <strong>Frame Diagnostic Logs:</strong> Heat signatures peaking past 340°C. Structural frames show rapid deformation. Crowd fleeing vector logs triggered.
              </div>
            </div>

            {/* Right details box */}
            <div className="bg-[#0F1420] border border-slate-800 p-5 rounded-2xl space-y-4">
              <h3 className="font-bold text-sm text-white">Spatial Analysis Parameters</h3>
              
              <div className="space-y-3 font-mono text-[10px] text-slate-400">
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span>Detection Model:</span>
                  <strong className="text-white">YOLOv8 Emergency Weights v2.4</strong>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span>Frame Rate:</span>
                  <strong className="text-white">30 fps (GPU Accelerated)</strong>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span>Thermal Peak:</span>
                  <strong className="text-red-500">Critical Alert Triggered</strong>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span>Crowd Evac Vector:</span>
                  <strong className="text-emerald-400">Active Escape Tracks</strong>
                </div>
              </div>

              <div className="p-3 bg-red-950/20 border border-red-900/30 text-[11px] text-red-400 rounded-xl leading-relaxed">
                🚨 <strong>Dispatch Warning:</strong> AI classifies this incident as **Fire Emergency**. Recommended response priority is **CRITICAL**. Dispatched forces must carry breathing apparatus.
              </div>
            </div>

          </div>
        )}

        {/* 3. COMMAND MAP */}
        {activeTab === 'map' && (
          <div className="space-y-4">
            <div className="bg-[#0F1420] border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
              <MapComponent 
                incidents={incidents}
                responders={responders}
                userLocation={{ lat: 37.7749, lng: -122.4194 }}
                onSelectIncident={(inc) => {
                  setSelectedIncident(inc);
                  setActiveTab('monitoring');
                }}
              />
            </div>
            <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl font-mono text-[10px] text-slate-400">
              Interactive operational grid map. Click on flashing nodes to view details and assign dispatch agencies.
            </div>
          </div>
        )}

        {/* 4. RESPONSE ANALYTICS */}
        {activeTab === 'analytics' && (
          <div className="grid grid-cols-3 gap-6 select-none font-mono">
            
            {/* Stats list */}
            <div className="col-span-1 space-y-4">
              <div className="bg-[#0F1420] border border-slate-800 p-4 rounded-2xl text-left">
                <span className="text-[9px] uppercase font-bold text-slate-500">Average Dispatch Speed</span>
                <h3 className="text-2xl font-black text-white mt-1">{analyticsData.metrics.averageResponseTime}</h3>
                <p className="text-[9px] text-slate-400 mt-2">Trigger-to-dispatch milestone timestamp</p>
              </div>
              <div className="bg-[#0F1420] border border-slate-800 p-4 rounded-2xl text-left">
                <span className="text-[9px] uppercase font-bold text-slate-500">False Alert Ratio</span>
                <h3 className="text-2xl font-black text-red-500 mt-1">{analyticsData.metrics.falseAlarmRate}%</h3>
                <p className="text-[9px] text-slate-400 mt-2">Dismissed / Total cases reported</p>
              </div>
            </div>

            {/* Custom SVG Charts */}
            <div className="col-span-2 bg-[#0F1420] border border-slate-800 p-5 rounded-2xl text-left flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-xs text-white uppercase tracking-wider mb-4 border-b border-slate-800 pb-2">ALERT METRICS TIMELINE</h3>
                
                {/* Simple Bar Chart */}
                <div className="h-32 flex items-end justify-between gap-3 px-4 pt-4 border-l border-b border-slate-800">
                  {analyticsData.timeline.map((item, idx) => {
                    const pct = (item.alerts / 12) * 100;
                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div 
                          className="bg-red-500 w-full rounded-t hover:bg-red-400 transition-all cursor-pointer"
                          style={{ height: `${pct}%` }}
                        />
                        <span className="text-[8px] text-slate-500 mt-1">{item.name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              
              <div className="text-[9px] text-slate-500 mt-4 leading-normal">
                Analysis compiles emergency logs from active users and certified dispatch agencies.
              </div>
            </div>

          </div>
        )}

        {/* 5. RESPONDER ROSTER */}
        {activeTab === 'responders' && (
          <div className="bg-[#0F1420] border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
            <table className="w-full text-left text-xs font-mono select-none">
              <thead>
                <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 font-bold uppercase text-[9px]">
                  <th className="p-3">Responder Name</th>
                  <th className="p-3">Specialty</th>
                  <th className="p-3">Coordinates</th>
                  <th className="p-3">Availability</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {responders.map((resp) => (
                  <tr key={resp._id} className="hover:bg-slate-850/30">
                    <td className="p-3 font-bold text-white">{resp.userDetails.username}</td>
                    <td className="p-3">
                      <span className="bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded text-[10px] border border-emerald-800/20 font-semibold uppercase">
                        {resp.profession}
                      </span>
                    </td>
                    <td className="p-3 text-slate-400">{resp.liveLocation.lat.toFixed(4)}, {resp.liveLocation.lng.toFixed(4)}</td>
                    <td className="p-3">
                      <span className="text-emerald-400 font-bold uppercase text-[10px]">
                        Available
                      </span>
                    </td>
                    <td className="p-3">
                      <button 
                        onClick={() => addNotification('Dispatch Notice', 'Notice dispatched to volunteer.', 'info')}
                        className="bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2 py-1 rounded text-[9px] font-bold text-slate-200"
                      >
                        Ping Location
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>
    </div>
  );
}
