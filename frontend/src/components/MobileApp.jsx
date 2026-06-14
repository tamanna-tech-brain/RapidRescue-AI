import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Shield, AlertOctagon, Camera, Film, Mic, Map, Users, Bell, User, Settings, 
  ChevronRight, ArrowLeft, Send, Upload, Play, Phone, Lock, Plus, Trash2, 
  MapPin, CheckCircle, Volume2, Globe, Heart, AlertTriangle, RefreshCw, Eye
} from 'lucide-react';
import { useAuth, API_BASE } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import MapComponent from './MapComponent';

export default function MobileApp({ onViewChange }) {
  const { 
    user, login, signup, logout, notifications, activeSOS, currentCoordinates, 
    responders, triggerSOS, cancelSOS, addNotification, updateProfile 
  } = useAuth();
  
  const { theme, toggleTheme } = useTheme();

  // Screen routing state
  const [currentScreen, setCurrentScreen] = useState('splash');
  
  // Back navigation stack
  const [screenStack, setScreenStack] = useState([]);

  // Local helper to change screens with history
  const navigateTo = (screenName) => {
    setScreenStack(prev => [...prev, currentScreen]);
    setCurrentScreen(screenName);
  };

  const navigateBack = () => {
    if (screenStack.length > 0) {
      const prev = screenStack[screenStack.length - 1];
      setScreenStack(prev => prev.slice(0, -1));
      setCurrentScreen(prev);
    } else {
      setCurrentScreen('home');
    }
  };

  // State states for various screen actions
  const [activeReport, setActiveReport] = useState(null);
  
  // Onboarding Slides
  const [onboardSlide, setOnboardSlide] = useState(0);
  const [permissions, setPermissions] = useState({ gps: true, camera: false, mic: false });
  
  // Auth Form State
  const [authTab, setAuthTab] = useState('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authError, setAuthError] = useState('');
  
  // Forgot Password Modal
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  // Camera Scanner Viewfinder Simulation State
  const [scanning, setScanning] = useState(false);
  const [scannerResult, setScannerResult] = useState(null);
  const [camPermissionState, setCamPermissionState] = useState('prompt'); // prompt, active, denied
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Video Analysis State
  const [videoAnalysisState, setVideoAnalysisState] = useState('idle'); // idle, uploading, processing, done
  const [videoAnalysisResult, setVideoAnalysisResult] = useState(null);

  // Audio Recording State
  const [recordingState, setRecordingState] = useState('idle'); // idle, recording, done
  const [audioResult, setAudioResult] = useState(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const audioIntervalRef = useRef(null);

  // Responder Radius Filter State
  const [radiusFilter, setRadiusFilter] = useState(1000); // meters
  
  // Edit Profile States
  const [profileName, setProfileName] = useState(user?.username || '');
  const [bloodType, setBloodType] = useState(user?.medicalInfo?.bloodType || 'O+');
  const [allergies, setAllergies] = useState(user?.medicalInfo?.allergies || '');
  const [conditions, setConditions] = useState(user?.medicalInfo?.conditions || '');
  const [contacts, setContacts] = useState(user?.contacts || []);
  const [newContact, setNewContact] = useState({ name: '', phone: '', relationship: '' });

  // Sync profile details when user changes
  useEffect(() => {
    if (user) {
      setProfileName(user.username || '');
      setBloodType(user.medicalInfo?.bloodType || 'O+');
      setAllergies(user.medicalInfo?.allergies || '');
      setConditions(user.medicalInfo?.conditions || '');
      setContacts(user.contacts || []);
    }
  }, [user]);

  // Audio timer handler
  useEffect(() => {
    if (recordingState === 'recording') {
      audioIntervalRef.current = setInterval(() => {
        setRecordingTime(t => t + 1);
      }, 1000);
    } else {
      clearInterval(audioIntervalRef.current);
      if (recordingState === 'idle') setRecordingTime(0);
    }
    return () => clearInterval(audioIntervalRef.current);
  }, [recordingState]);

  // Direct Splash to Onboarding redirect
  useEffect(() => {
    if (currentScreen === 'splash') {
      const timer = setTimeout(() => {
        navigateTo('onboarding');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [currentScreen]);

  // Listen to accelerometer device motion for shaking detection
  useEffect(() => {
    let lastUpdate = 0;
    let last_x = 0, last_y = 0, last_z = 0;
    const SHAKE_THRESHOLD = 800; // sensitivity parameter

    const handleMotion = (event) => {
      const acceleration = event.accelerationIncludingGravity;
      if (!acceleration) return;

      const curTime = Date.now();
      if ((curTime - lastUpdate) > 100) {
        const diffTime = curTime - lastUpdate;
        lastUpdate = curTime;

        const x = acceleration.x;
        const y = acceleration.y;
        const z = acceleration.z;

        const speed = Math.abs(x + y + z - last_x - last_y - last_z) / diffTime * 10000;

        if (speed > SHAKE_THRESHOLD) {
          addNotification('Shake Gesture Triggered', 'Device shaking detected! Broadcasting SOS.', 'alert');
          triggerSOS('Device Shake SOS');
          navigateTo('panic');
        }

        last_x = x;
        last_y = y;
        last_z = z;
      }
    };

    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [currentCoordinates]);


  // Camera capture toggle handler
  const startCamera = async () => {
    try {
      setCamPermissionState('prompt');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCamPermissionState('active');
      setPermissions(p => ({ ...p, camera: true }));
    } catch (e) {
      setCamPermissionState('denied');
      setPermissions(p => ({ ...p, camera: false }));
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCamPermissionState('prompt');
  };

  // Run mock scanner trigger
  const runCameraDetection = async (sampleType) => {
    setScanning(true);
    setScannerResult(null);
    setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/ai/analyze-image`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({ sampleType })
        });
        const data = await res.json();
        setScannerResult(data);
      } catch (err) {
        // local mockup fallback
        setScannerResult({
          type: sampleType === 'fire' ? 'Fire Emergency' : sampleType === 'accident' ? 'Road Accident' : 'Crime Incident',
          severity: sampleType === 'fire' ? 9 : sampleType === 'accident' ? 8 : 7,
          detections: [{ label: sampleType.toUpperCase(), confidence: 0.93 }],
          aiSummary: `Local fallback scanner detected high probability ${sampleType} incident.`,
          priority: 'HIGH'
        });
      }
      setScanning(false);
    }, 2000);
  };

  // Submit AI Report
  const submitAIReport = async (reportData) => {
    if (!reportData) return;
    try {
      const res = await fetch(`${API_BASE}/reports/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          type: reportData.type,
          severity: reportData.severity,
          location: currentCoordinates,
          aiSummary: reportData.aiSummary,
          priority: reportData.priority || 'HIGH'
        })
      });
      if (res.ok) {
        const report = await res.json();
        setActiveReport(report);
        addNotification('Emergency Dispatched', `AI classified report submitted: ${reportData.type}`, 'alert');
        navigateTo('classification');
      }
    } catch (e) {
      // local mockup fallback
      const mockReport = {
        _id: 'mock-report-' + Date.now(),
        type: reportData.type,
        severity: reportData.severity,
        location: currentCoordinates,
        status: 'Pending',
        aiSummary: reportData.aiSummary,
        assignedAgency: 'Standard Responding Bureau',
        priority: reportData.priority || 'HIGH',
        createdAt: new Date().toISOString()
      };
      setActiveReport(mockReport);
      addNotification('Report Submitted (Offline)', `Mock report created: ${reportData.type}`, 'alert');
      navigateTo('classification');
    }
  };

  // Video Analysis trigger
  const runVideoAnalysis = (sampleType) => {
    setVideoAnalysisState('processing');
    setVideoAnalysisResult(null);
    setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/ai/analyze-video`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({ sampleType })
        });
        const data = await res.json();
        setVideoAnalysisResult(data);
        setVideoAnalysisState('done');
      } catch (err) {
        setVideoAnalysisResult({
          type: sampleType === 'fire' ? 'Fire Emergency' : 'Road Accident',
          severity: sampleType === 'fire' ? 8 : 9,
          detections: [{ label: sampleType.toUpperCase(), confidence: 0.89 }],
          timeline: [
            { timestamp: '00:03', event: 'Initial hazard signature identified' },
            { timestamp: '00:07', event: 'Active incident escalation caught on frame' }
          ],
          aiSummary: `Video analysis mock report completed for ${sampleType}.`,
          priority: 'HIGH'
        });
        setVideoAnalysisState('done');
      }
    }, 2500);
  };

  // Audio Analysis trigger
  const runAudioAnalysis = (sampleType) => {
    setRecordingState('recording');
    setTimeout(() => {
      setRecordingState('done');
      setTimeout(async () => {
        try {
          const res = await fetch(`${API_BASE}/ai/analyze-audio`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({ sampleType })
          });
          const data = await res.json();
          setAudioResult(data);
        } catch (err) {
          setAudioResult({
            type: sampleType === 'screams' ? 'Medical Emergency' : 'Crime Incident',
            severity: sampleType === 'screams' ? 7 : 10,
            detections: [
              { label: sampleType.toUpperCase(), confidence: 0.94 },
              { label: 'Screams', confidence: 0.85 }
            ],
            aiSummary: `Acoustic voice analysis detected high decibel emergency signatures: ${sampleType}.`,
            priority: 'HIGH'
          });
        }
      }, 1000);
    }, 3000);
  };

  // Contacts helper
  const handleAddContact = () => {
    if (newContact.name && newContact.phone && newContact.relationship) {
      const updated = [...contacts, newContact];
      setContacts(updated);
      setNewContact({ name: '', phone: '', relationship: '' });
      updateProfile({ contacts: updated });
    }
  };

  const handleRemoveContact = (index) => {
    const updated = contacts.filter((_, i) => i !== index);
    setContacts(updated);
    updateProfile({ contacts: updated });
  };

  // Submit Profile update
  const saveMedicalProfile = () => {
    updateProfile({
      medicalInfo: { bloodType, allergies, conditions }
    });
  };

  // Screen animation setup
  const slideVariants = {
    enter: { x: 300, opacity: 0 },
    center: { x: 0, opacity: 1 },
    exit: { x: -300, opacity: 0 }
  };

  return (
    <div className="flex-1 flex flex-col h-full text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-[#0B0F19] overflow-hidden">
      
      {/* Dynamic Screen Viewport Container */}
      <div className="flex-1 overflow-y-auto no-scrollbar relative flex flex-col">
        <AnimatePresence mode="wait">
          
          {/* 1. SPLASH SCREEN */}
          {currentScreen === 'splash' && (
            <motion.div 
              key="splash"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.4 }}
              className="flex-1 flex flex-col items-center justify-center p-6 bg-gradient-to-b from-[#0E1527] to-[#080B15] text-white text-center"
              onClick={() => navigateTo('onboarding')}
            >
              <motion.div 
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 8, ease: 'linear' }}
                className="mb-6 w-24 h-24 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/30"
              >
                <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center border border-red-500/50">
                  <Shield size={36} className="text-red-500 fill-red-500/30" />
                </div>
              </motion.div>
              <h1 className="font-extrabold text-3xl tracking-tight mb-2 bg-gradient-to-r from-red-500 via-orange-400 to-yellow-300 bg-clip-text text-transparent">
                RapidRescue AI
              </h1>
              <p className="text-slate-400 text-sm font-medium uppercase tracking-widest mt-1">
                Detect. Respond. Save Lives.
              </p>
              <div className="absolute bottom-10 text-[10px] text-slate-500">
                PROACTIVE EMERGENCY ASSISTANCE SYSTEM
              </div>
            </motion.div>
          )}

          {/* 2. ONBOARDING SCREEN */}
          {currentScreen === 'onboarding' && (
            <motion.div 
              key="onboarding"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col p-6 bg-slate-50 dark:bg-[#0B0F19]"
            >
              {/* Slides */}
              <div className="flex-1 flex flex-col justify-center text-center">
                {onboardSlide === 0 && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <div className="w-20 h-20 mx-auto rounded-2xl bg-orange-500/10 dark:bg-orange-500/20 flex items-center justify-center mb-6 text-orange-500">
                      <Camera size={40} />
                    </div>
                    <h2 className="text-xl font-bold mb-3">AI Incident Scanner</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Instantly detect Fire, Smoke, Vehicle Accidents, and Violence in real time using the device camera scanner.
                    </p>
                  </motion.div>
                )}
                {onboardSlide === 1 && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <div className="w-20 h-20 mx-auto rounded-2xl bg-red-500/10 dark:bg-red-500/20 flex items-center justify-center mb-6 text-red-500">
                      <AlertOctagon size={40} className="animate-bounce" />
                    </div>
                    <h2 className="text-xl font-bold mb-3">One-Tap Panic SOS</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Hold the Panic button to trigger a GPS SOS beacon, notifying nearby volunteers and municipal agency forces.
                    </p>
                  </motion.div>
                )}
                {onboardSlide === 2 && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <div className="w-20 h-20 mx-auto rounded-2xl bg-blue-500/10 dark:bg-blue-500/20 flex items-center justify-center mb-6 text-blue-500">
                      <Users size={40} />
                    </div>
                    <h2 className="text-xl font-bold mb-3">Citizen Responder Network</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Tap into certified local responders (doctors, guards, volunteers) located in your immediate radius.
                    </p>
                  </motion.div>
                )}
              </div>

              {/* Slide indicators */}
              <div className="flex justify-center gap-2 mb-6">
                {[0, 1, 2].map((idx) => (
                  <button 
                    key={idx} 
                    onClick={() => setOnboardSlide(idx)}
                    className={`w-2.5 h-2.5 rounded-full transition-all ${onboardSlide === idx ? 'bg-red-500 w-6' : 'bg-slate-300 dark:bg-slate-700'}`}
                  />
                ))}
              </div>

              {/* Safety Disclaimer Card */}
              <div className="p-3 bg-red-500/10 rounded-xl border border-red-500/20 text-[11px] text-red-600 dark:text-red-400 leading-relaxed mb-6 font-medium">
                ⚠️ <span className="font-semibold">Safety Disclaimer:</span> RapidRescue AI simulates alert classification. Always call local emergency numbers (911, 112) in case of actual hazard danger.
              </div>

              {/* Permissions & Next button */}
              <div className="flex flex-col gap-3">
                {onboardSlide < 2 ? (
                  <button 
                    onClick={() => setOnboardSlide(prev => prev + 1)}
                    className="w-full bg-slate-900 text-white dark:bg-white dark:text-slate-950 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 shadow"
                  >
                    Next <ChevronRight size={16} />
                  </button>
                ) : (
                  <button 
                    onClick={() => navigateTo('auth')}
                    className="w-full bg-red-500 text-white hover:bg-red-600 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 shadow shadow-red-500/30"
                  >
                    Get Started
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {/* 3. AUTHENTICATION SCREEN */}
          {currentScreen === 'auth' && (
            <motion.div 
              key="auth"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col p-6 justify-center bg-slate-50 dark:bg-[#0B0F19]"
            >
              <div className="text-center mb-6">
                <Shield size={32} className="text-red-500 mx-auto mb-2" />
                <h2 className="text-2xl font-black">Secure Login</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Access RapidRescue AI Dispatch Grid</p>
              </div>

              {/* Auth tabs */}
              <div className="flex bg-slate-200/60 dark:bg-slate-800/50 p-1 rounded-lg mb-4">
                <button 
                  onClick={() => setAuthTab('login')}
                  className={`flex-1 py-2 rounded-md text-xs font-semibold transition-all ${authTab === 'login' ? 'bg-white dark:bg-slate-900 text-red-500 shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
                >
                  Log In
                </button>
                <button 
                  onClick={() => setAuthTab('signup')}
                  className={`flex-1 py-2 rounded-md text-xs font-semibold transition-all ${authTab === 'signup' ? 'bg-white dark:bg-slate-900 text-red-500 shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
                >
                  Sign Up
                </button>
              </div>

              {authError && <div className="p-3 bg-red-500/10 text-red-500 border border-red-500/20 text-xs rounded-lg mb-3">{authError}</div>}

              {/* Inputs */}
              <div className="flex flex-col gap-3">
                {authTab === 'signup' && (
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Full Name</label>
                    <input 
                      type="text" 
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="John Doe"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-sm rounded-lg outline-none focus:border-red-500"
                    />
                  </div>
                )}
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Email Address</label>
                  <input 
                    type="email" 
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-sm rounded-lg outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Password</label>
                  <input 
                    type="password" 
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-sm rounded-lg outline-none focus:border-red-500"
                  />
                </div>

                {authTab === 'login' && (
                  <button 
                    onClick={() => setShowForgotModal(true)}
                    className="text-right text-xs text-red-500 font-semibold hover:underline"
                  >
                    Forgot Password?
                  </button>
                )}

                <button 
                  onClick={async () => {
                    setAuthError('');
                    try {
                      if (authTab === 'login') {
                        await login(authEmail, authPassword);
                      } else {
                        await signup(authName, authEmail, authPassword, 'citizen');
                      }
                      navigateTo('home');
                    } catch (e) {
                      setAuthError(e.message);
                    }
                  }}
                  className="w-full bg-red-500 text-white py-2.5 rounded-lg text-sm font-semibold mt-2 shadow shadow-red-500/20"
                >
                  {authTab === 'login' ? 'Secure Log In' : 'Create Account'}
                </button>

                <div className="relative my-4 flex items-center justify-center">
                  <div className="absolute w-full border-t border-slate-200 dark:border-slate-850" />
                  <span className="relative bg-slate-50 dark:bg-[#0B0F19] px-2 text-[10px] uppercase font-bold text-slate-400">or continue with</span>
                </div>

                <button 
                  onClick={async () => {
                    await login('john@gmail.com', 'admin123'); // seed mock login
                    navigateTo('home');
                  }}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 hover:bg-slate-100"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="#EA4335" d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.2-5.136 4.2A5.727 5.727 0 018.2 12.87a5.727 5.727 0 015.79-5.73c2.42 0 4.12 1.01 4.97 1.83l3.22-3.22C20.12 3.79 17.3 2.4 14 2.4 8.26 2.4 3.6 7.06 3.6 12.87S8.26 23.34 14 23.34c5.54 0 10.3-3.98 10.3-10.47 0-.7-.07-1.37-.2-1.99l-11.86.005z"/>
                  </svg>
                  Sign In with Google
                </button>
              </div>

              {/* Forgot Password Modal */}
              {showForgotModal && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-6">
                  <div className="bg-white dark:bg-slate-900 w-full rounded-2xl p-5 border border-slate-200 dark:border-slate-800 text-center">
                    <h3 className="font-bold text-lg mb-2">Reset Password</h3>
                    <p className="text-xs text-slate-500 mb-4">Enter your email and we will send you instructions to reset your password.</p>
                    <input 
                      type="email" 
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="name@domain.com"
                      className="w-full bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-sm rounded-lg mb-4 outline-none focus:border-red-500"
                    />
                    <div className="flex gap-2">
                      <button 
                        onClick={() => setShowForgotModal(false)}
                        className="flex-1 border border-slate-350 dark:border-slate-700 py-2 rounded-lg text-xs font-semibold"
                      >
                        Cancel
                      </button>
                      <button 
                        onClick={() => {
                          setShowForgotModal(false);
                          addNotification('Password Reset Sent', `Instruction email sent to ${forgotEmail}.`, 'success');
                          setForgotEmail('');
                        }}
                        className="flex-1 bg-red-500 text-white py-2 rounded-lg text-xs font-semibold"
                      >
                        Send Link
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* 4. HOME DASHBOARD */}
          {currentScreen === 'home' && (
            <motion.div 
              key="home"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col bg-slate-50 dark:bg-[#0B0F19]"
            >
              {/* Header */}
              <div className="p-4 bg-white dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800/50 flex items-center justify-between backdrop-blur">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center border border-red-500/20 text-red-500">
                    <Shield size={18} />
                  </div>
                  <div>
                    <h2 className="font-black text-sm tracking-tight">RapidRescue AI</h2>
                    <p className="text-[9px] text-emerald-500 font-semibold uppercase leading-none">GPS Beacon Online</p>
                  </div>
                </div>
                
                {/* Switch view for admins */}
                {user?.role === 'admin' && (
                  <button 
                    onClick={() => onViewChange && onViewChange('admin')}
                    className="text-[9px] bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded px-2 py-1 flex items-center gap-1 border border-slate-700"
                  >
                    <Eye size={10} /> Admin Center
                  </button>
                )}
              </div>

              {/* User Bar */}
              <div className="px-4 pt-4 pb-2 flex justify-between items-center select-none">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Welcome back,</p>
                  <h3 className="font-bold text-lg text-slate-800 dark:text-slate-200">
                    {user ? user.username : 'Emergency Caller'}
                  </h3>
                </div>
                {/* Shake simulation trigger */}
                <button 
                  onClick={() => {
                    addNotification('Shake Gesture Simulated', 'Phone shake event triggered! Activating SOS dispatch.', 'alert');
                    triggerSOS('Device Shake SOS');
                    navigateTo('panic');
                  }}
                  className="bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 text-[9px] px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 uppercase transition-all"
                >
                  👋 Shake Phone
                </button>
              </div>


              {/* Grid of Emergency Modules */}
              <div className="flex-1 px-4 grid grid-cols-2 gap-3 pb-24 content-start">
                
                {/* 1. Camera scanner */}
                <button 
                  onClick={() => navigateTo('camera')}
                  className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-start text-left shadow-sm group hover:scale-[1.02] transition-transform"
                >
                  <div className="p-2.5 rounded-xl bg-orange-500/10 text-orange-500 mb-3 group-hover:bg-orange-500 group-hover:text-white transition-all">
                    <Camera size={20} />
                  </div>
                  <h4 className="font-bold text-sm">Camera Scan</h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">AI computer vision hazard scanning</p>
                </button>

                {/* 2. Video Analysis */}
                <button 
                  onClick={() => navigateTo('video')}
                  className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-start text-left shadow-sm group hover:scale-[1.02] transition-transform"
                >
                  <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-500 mb-3 group-hover:bg-purple-500 group-hover:text-white transition-all">
                    <Film size={20} />
                  </div>
                  <h4 className="font-bold text-sm">Video Upload</h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">Extract chronological crash/fire timelines</p>
                </button>

                {/* 3. Audio Analysis */}
                <button 
                  onClick={() => navigateTo('audio')}
                  className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-start text-left shadow-sm group hover:scale-[1.02] transition-transform"
                >
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500 mb-3 group-hover:bg-emerald-500 group-hover:text-white transition-all">
                    <Mic size={20} />
                  </div>
                  <h4 className="font-bold text-sm">Acoustic Audio</h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">Record screams, explosions, gunshots</p>
                </button>

                {/* 4. Live Map */}
                <button 
                  onClick={() => navigateTo('map')}
                  className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-start text-left shadow-sm group hover:scale-[1.02] transition-transform"
                >
                  <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-500 mb-3 group-hover:bg-blue-500 group-hover:text-white transition-all">
                    <Map size={20} />
                  </div>
                  <h4 className="font-bold text-sm">Live Safety Map</h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">Locate active hazards & responders</p>
                </button>

                {/* 5. Citizen Responders */}
                <button 
                  onClick={() => navigateTo('network')}
                  className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-start text-left shadow-sm group hover:scale-[1.02] transition-transform"
                >
                  <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-500 mb-3 group-hover:bg-teal-500 group-hover:text-white transition-all">
                    <Users size={20} />
                  </div>
                  <h4 className="font-bold text-sm">Responders</h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">Contact nearby volunteer help</p>
                </button>

                {/* 6. User medical profile */}
                <button 
                  onClick={() => navigateTo('profile')}
                  className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-start text-left shadow-sm group hover:scale-[1.02] transition-transform"
                >
                  <div className="p-2.5 rounded-xl bg-pink-500/10 text-pink-500 mb-3 group-hover:bg-pink-500 group-hover:text-white transition-all">
                    <User size={20} />
                  </div>
                  <h4 className="font-bold text-sm">Medical ID</h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">Emergency info & contacts</p>
                </button>

              </div>

              {/* Floating Pulse Panic Button (Always visible on dashboard) */}
              <div className="absolute bottom-6 inset-x-0 flex justify-center pointer-events-none select-none z-40">
                <button 
                  onClick={() => navigateTo('panic')}
                  className="pointer-events-auto w-24 h-24 rounded-full bg-red-500 text-white font-black flex flex-col items-center justify-center border-[6px] border-white dark:border-[#0B0F19] shadow-[0_10px_25px_rgba(239,68,68,0.5)] animate-pulse-emergency hover:animate-shake tracking-widest text-[13px] hover:scale-105 transition-transform"
                >
                  <AlertOctagon size={24} className="mb-0.5 animate-bounce" />
                  SOS
                </button>
              </div>


              {/* Bottom Nav Bar Tab */}
              <div className="absolute bottom-0 inset-x-0 h-16 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-around z-30 shadow">
                <button onClick={() => setCurrentScreen('home')} className="flex flex-col items-center text-red-500">
                  <Shield size={18} />
                  <span className="text-[9px] font-bold mt-1">Home</span>
                </button>
                <button onClick={() => navigateTo('map')} className="flex flex-col items-center text-slate-400 hover:text-slate-600">
                  <Map size={18} />
                  <span className="text-[9px] font-bold mt-1">Map</span>
                </button>
                <button onClick={() => navigateTo('notifications')} className="flex flex-col items-center text-slate-400 hover:text-slate-600 relative">
                  <Bell size={18} />
                  {notifications.filter(n => !n.read).length > 0 && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border border-white" />
                  )}
                  <span className="text-[9px] font-bold mt-1">Alerts</span>
                </button>
                <button onClick={() => navigateTo('settings')} className="flex flex-col items-center text-slate-400 hover:text-slate-600">
                  <Settings size={18} />
                  <span className="text-[9px] font-bold mt-1">Settings</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* 5. PANIC MODE SCREEN */}
          {currentScreen === 'panic' && (
            <motion.div 
              key="panic"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col p-6 bg-gradient-to-b from-[#1C0D11] to-[#0B080A] text-white justify-between"
            >
              {/* Top HUD */}
              <div className="flex justify-between items-center text-xs">
                <div className="flex items-center gap-1.5 text-red-400 font-bold">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                  SOS DISPATCH GRID ACTIVE
                </div>
                <div className="text-slate-400">5G / GPS SIGNAL: HIGH</div>
              </div>

              {/* Core countdown or dispatch active */}
              <div className="text-center my-10 flex-1 flex flex-col justify-center items-center">
                {!activeSOS ? (
                  <CountdownContainer onFinished={() => triggerSOS('Panic SOS')} />
                ) : (
                  <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="flex flex-col items-center">
                    <div className="w-28 h-28 rounded-full bg-red-500/10 border-2 border-red-500/50 flex items-center justify-center text-red-500 mb-6 relative">
                      <span className="absolute inset-0 rounded-full border-4 border-red-600 animate-ping opacity-70" />
                      <Shield size={56} className="fill-red-500/20" />
                    </div>
                    <h2 className="text-2xl font-black text-red-500 animate-pulse">BROADCASTING ACTIVE</h2>
                    <p className="text-xs text-slate-400 mt-2 max-w-[240px] mx-auto">
                      Your live coordinates, local battery, and medical ID are shared with responder agency dispatch centers.
                    </p>
                    
                    {/* Location HUD */}
                    <div className="mt-6 bg-slate-900/60 p-3.5 rounded-xl border border-slate-800 text-[10px] text-slate-300 font-mono w-64 text-left">
                      <div>GPS COORDS: {currentCoordinates.lat.toFixed(6)}, {currentCoordinates.lng.toFixed(6)}</div>
                      <div className="mt-1">DISPATCHED: Municipal Medical Emergency Units</div>
                      <div className="mt-1">ETA RESPONSE: Under 4 Minutes</div>
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Cancel Button */}
              <div className="flex flex-col gap-3">
                <button 
                  onClick={() => {
                    cancelSOS();
                    navigateTo('home');
                  }}
                  className="w-full bg-white text-red-600 font-extrabold py-3.5 rounded-xl shadow-lg hover:bg-slate-100"
                >
                  Cancel SOS / Stand Down
                </button>
                <div className="text-center text-[10px] text-slate-500 font-medium">
                  Trusted emergency contacts list was automatically notified via SMS beacon.
                </div>
              </div>
            </motion.div>
          )}

          {/* 6. CAMERA EMERGENCY SCANNER */}
          {currentScreen === 'camera' && (
            <motion.div 
              key="camera"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col bg-black text-white h-full relative justify-between"
            >
              {/* Top Control Bar */}
              <div className="absolute top-0 inset-x-0 h-14 bg-gradient-to-b from-black/80 to-transparent p-4 flex items-center justify-between z-10">
                <button onClick={() => { stopCamera(); navigateBack(); }} className="p-1 rounded bg-black/40">
                  <ArrowLeft size={20} />
                </button>
                <span className="text-xs font-bold font-mono tracking-widest text-orange-400">AI YOLOv8 SCANNER</span>
                <div className="w-8 h-8" />
              </div>

              {/* Viewfinder simulation */}
              <div className="flex-1 relative flex items-center justify-center overflow-hidden bg-slate-950">
                {camPermissionState === 'active' ? (
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center">
                    <Camera size={48} className="text-slate-600 mb-4 animate-pulse" />
                    <p className="text-xs text-slate-400 max-w-[200px] mb-4">
                      Allow webcam access to run the active computer vision scanner.
                    </p>
                    <button 
                      onClick={startCamera}
                      className="bg-red-500 text-white font-semibold text-xs rounded-lg px-4 py-2"
                    >
                      Enable Camera View
                    </button>
                  </div>
                )}

                {/* Animated Scanner Radar Sweep Line */}
                <div className="absolute inset-x-0 h-0.5 bg-orange-500 animate-scan pointer-events-none" />

                {/* Mock Vision Bounding Box Overlay */}
                {scannerResult && (
                  <motion.div 
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }}
                    className="absolute border-4 border-orange-500 glow-red rounded-lg p-2 flex flex-col justify-between"
                    style={{ left: '20%', top: '25%', width: '60%', height: '45%' }}
                  >
                    <div className="bg-orange-500 text-white font-mono font-bold text-[10px] px-1.5 py-0.5 rounded self-start">
                      {scannerResult.detections[0].label}: {Math.round(scannerResult.detections[0].confidence * 100)}%
                    </div>
                    <div className="bg-red-600 text-white font-mono font-bold text-[9px] px-1.5 py-0.5 rounded self-end">
                      SEVERITY: {scannerResult.severity}/10
                    </div>
                  </motion.div>
                )}

                {/* Loader overlay */}
                {scanning && (
                  <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center">
                    <RefreshCw size={36} className="text-orange-500 animate-spin mb-3" />
                    <span className="font-mono text-xs text-orange-400">RUNNING AI VISION SCAN...</span>
                  </div>
                )}
              </div>

              {/* Bottom Capture / Switch Deck */}
              <div className="bg-slate-900 border-t border-slate-800 p-5 flex flex-col gap-4 z-10">
                
                {/* Select incident category */}
                <div className="flex justify-between items-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Hazard Template:</span>
                  <div className="flex gap-1.5">
                    {['fire', 'accident', 'violence', 'medical'].map((cat) => (
                      <button 
                        key={cat} 
                        onClick={() => runCameraDetection(cat)}
                        className="bg-slate-800 border border-slate-700 text-slate-200 hover:text-orange-400 px-2 py-1 rounded text-[10px] uppercase font-semibold transition"
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Submitting alert actions */}
                {scannerResult ? (
                  <div className="flex flex-col gap-2.5">
                    <div className="bg-slate-950 p-2.5 rounded border border-slate-800 text-[10px] font-mono leading-relaxed text-slate-300">
                      <strong>AI Suggestion:</strong> {scannerResult.aiSummary}
                    </div>
                    <button 
                      onClick={() => submitAIReport(scannerResult)}
                      className="w-full bg-orange-500 hover:bg-orange-600 text-white py-2.5 rounded-xl font-semibold flex items-center justify-center gap-1.5 text-xs shadow-md shadow-orange-500/20"
                    >
                      <Send size={14} /> Submit AI Classification Report
                    </button>
                  </div>
                ) : (
                  <div className="text-center text-[10px] text-slate-500 font-medium">
                    Point camera lens at emergency or select template to initiate scan.
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* 7. VIDEO ANALYSIS SCREEN */}
          {currentScreen === 'video' && (
            <motion.div 
              key="video"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col p-4 bg-slate-50 dark:bg-[#0B0F19] justify-between"
            >
              {/* Back navigation */}
              <div className="flex items-center gap-3">
                <button onClick={navigateBack} className="p-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  <ArrowLeft size={18} />
                </button>
                <h3 className="font-bold text-sm">AI Video Timeline Extractor</h3>
              </div>

              {/* Upload Drop Zone / Sample selector */}
              <div className="flex-1 flex flex-col justify-center gap-5 my-6">
                
                {videoAnalysisState === 'idle' && (
                  <div className="border-2 border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-6 text-center bg-white dark:bg-slate-900 shadow-sm flex flex-col items-center">
                    <Upload size={36} className="text-slate-400 mb-3" />
                    <h4 className="font-semibold text-xs mb-1">Drag Incident Video File</h4>
                    <p className="text-[10px] text-slate-500 mb-4">Accepts MP4, MOV files (Max 100MB)</p>
                    
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-2">- or select sample incident -</span>
                    
                    <div className="flex gap-2">
                      <button 
                        onClick={() => runVideoAnalysis('fire')}
                        className="bg-slate-100 hover:bg-red-500 dark:bg-slate-850 hover:text-white px-3 py-1.5 rounded-lg text-[10px] font-semibold transition"
                      >
                        🔥 Fire Outbreak Video
                      </button>
                      <button 
                        onClick={() => runVideoAnalysis('accident')}
                        className="bg-slate-100 hover:bg-blue-500 dark:bg-slate-850 hover:text-white px-3 py-1.5 rounded-lg text-[10px] font-semibold transition"
                      >
                        🚗 Highway Crash Video
                      </button>
                    </div>
                  </div>
                )}

                {videoAnalysisState === 'processing' && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl text-center shadow-sm flex flex-col items-center justify-center">
                    <RefreshCw size={32} className="text-red-500 animate-spin mb-4" />
                    <h4 className="font-bold text-xs mb-2">Analyzing Frames temporally...</h4>
                    <p className="text-[10px] text-slate-500 max-w-[200px]">
                      Extracting spatial details, vehicle velocity impacts, and fire plume expansions...
                    </p>
                  </div>
                )}

                {videoAnalysisState === 'done' && videoAnalysisResult && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm flex-1 flex flex-col justify-between overflow-y-auto">
                    
                    {/* Vision timeline results */}
                    <div>
                      <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-850 pb-2 mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-red-500">AI EXTRACTED LOGS</span>
                        <span className="bg-red-100 dark:bg-red-950 text-red-600 px-1.5 py-0.5 rounded text-[8px] font-bold">
                          SEVERITY: {videoAnalysisResult.severity}/10
                        </span>
                      </div>

                      {/* Timeline list */}
                      <div className="space-y-3 pl-3 border-l border-slate-200 dark:border-slate-800">
                        {videoAnalysisResult.timeline.map((item, idx) => (
                          <div key={idx} className="relative text-[10px]">
                            <span className="absolute -left-5 top-0.5 w-2.5 h-2.5 rounded-full bg-red-500 border border-white" />
                            <strong className="text-red-500 font-mono">{item.timestamp}</strong> - <span className="text-slate-600 dark:text-slate-300 font-medium">{item.event}</span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 bg-slate-50 dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-850 text-[10px] text-slate-500 leading-normal">
                        <strong>Auto-Generated AI Summary:</strong> {videoAnalysisResult.aiSummary}
                      </div>
                    </div>

                    <button 
                      onClick={() => submitAIReport(videoAnalysisResult)}
                      className="w-full bg-red-500 hover:bg-red-600 text-white text-xs font-semibold py-2.5 rounded-xl flex items-center justify-center gap-1.5 shadow shadow-red-500/20 mt-4"
                    >
                      <CheckCircle size={14} /> Accept & File Emergency Report
                    </button>
                  </div>
                )}
              </div>

              {videoAnalysisState === 'done' && (
                <button 
                  onClick={() => setVideoAnalysisState('idle')}
                  className="w-full border border-slate-350 dark:border-slate-800 text-slate-500 dark:text-slate-400 py-2.5 rounded-xl text-xs font-semibold"
                >
                  Analyze Another Video
                </button>
              )}
            </motion.div>
          )}

          {/* 8. AUDIO ANALYSIS SCREEN */}
          {currentScreen === 'audio' && (
            <motion.div 
              key="audio"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col p-4 bg-slate-50 dark:bg-[#0B0F19] justify-between"
            >
              {/* Back Navigation */}
              <div className="flex items-center gap-3">
                <button onClick={navigateBack} className="p-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  <ArrowLeft size={18} />
                </button>
                <h3 className="font-bold text-sm">Acoustic Audio Detector</h3>
              </div>

              {/* Waveform / Recorder Simulator */}
              <div className="flex-1 flex flex-col justify-center items-center my-6 gap-6">
                
                {/* Visualizer Wave */}
                <div className="w-full h-24 flex items-center justify-center gap-1">
                  {recordingState === 'recording' ? (
                    Array.from({ length: 14 }).map((_, i) => (
                      <motion.div 
                        key={i}
                        animate={{ height: [12, Math.random() * 70 + 20, 12] }}
                        transition={{ repeat: Infinity, duration: 0.6 + Math.random() * 0.4 }}
                        className="w-1.5 rounded-full bg-red-500"
                      />
                    ))
                  ) : (
                    Array.from({ length: 14 }).map((_, i) => (
                      <div key={i} className="w-1.5 h-3 rounded-full bg-slate-300 dark:bg-slate-800" />
                    ))
                  )}
                </div>

                {recordingState === 'idle' && (
                  <div className="text-center">
                    <p className="text-xs text-slate-500 max-w-[200px] mb-4">
                      Record audio from microphone to evaluate screech, scream, and gunshot acoustic footprints.
                    </p>
                    <div className="flex justify-center gap-2">
                      <button 
                        onClick={() => runAudioAnalysis('screams')}
                        className="bg-slate-250 dark:bg-slate-800 px-3 py-1.5 rounded-lg text-[10px] font-bold"
                      >
                        🎙️ Screams Sample
                      </button>
                      <button 
                        onClick={() => runAudioAnalysis('explosion')}
                        className="bg-slate-250 dark:bg-slate-800 px-3 py-1.5 rounded-lg text-[10px] font-bold"
                      >
                        💥 Explosion Sample
                      </button>
                    </div>
                  </div>
                )}

                {recordingState === 'recording' && (
                  <div className="text-center font-mono">
                    <span className="text-red-500 font-bold block mb-1">RECORDING SYS ACTIVE</span>
                    <span className="text-sm font-semibold">{recordingTime} seconds</span>
                  </div>
                )}

                {recordingState === 'done' && audioResult && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl w-full text-left">
                    <span className="text-[10px] uppercase font-black tracking-wider text-emerald-500 block mb-2">AI ACOUSTIC FREQUENCY MATCHES</span>
                    
                    {/* Detections Confidence Bars */}
                    <div className="space-y-2 mb-4">
                      {audioResult.detections.map((det, idx) => (
                        <div key={idx} className="text-[10px]">
                          <div className="flex justify-between font-semibold mb-1 text-slate-700 dark:text-slate-300">
                            <span>{det.label}</span>
                            <span>{Math.round(det.confidence * 100)}% Match</span>
                          </div>
                          <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-red-500 h-full" style={{ width: `${det.confidence * 100}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-950 p-2 border border-slate-200 dark:border-slate-850 rounded text-[9px] text-slate-500 mb-3">
                      <strong>AI Diagnostic:</strong> {audioResult.aiSummary}
                    </div>

                    <button 
                      onClick={() => submitAIReport(audioResult)}
                      className="w-full bg-red-500 text-white font-semibold py-2 rounded-xl text-xs flex items-center justify-center gap-1 shadow shadow-red-500/20"
                    >
                      <Send size={12} /> Dispatch Emergency Report
                    </button>
                  </div>
                )}
              </div>

              {recordingState === 'done' && (
                <button 
                  onClick={() => { setRecordingState('idle'); setAudioResult(null); }}
                  className="w-full border border-slate-300 dark:border-slate-800 text-slate-600 py-2.5 rounded-xl text-xs font-semibold"
                >
                  Record New Audio
                </button>
              )}
            </motion.div>
          )}

          {/* 9. EMERGENCY CLASSIFICATION SCREEN */}
          {currentScreen === 'classification' && (
            <motion.div 
              key="classification"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col p-4 bg-slate-50 dark:bg-[#0B0F19] justify-between"
            >
              <div className="flex items-center gap-3">
                <Shield size={18} className="text-red-500" />
                <h3 className="font-bold text-sm">AI Emergency Classification</h3>
              </div>

              <div className="flex-1 my-6 flex flex-col justify-center gap-4">
                {activeReport && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm text-left">
                    <span className="bg-red-100 dark:bg-red-950 text-red-600 px-2.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider">
                      Severity Score: {activeReport.severity}/10
                    </span>

                    <h4 className="font-black text-xl text-slate-800 dark:text-white mt-3 mb-1">
                      {activeReport.type}
                    </h4>

                    {/* AI Decision Tree Logs */}
                    <div className="mt-4 border-t border-slate-100 dark:border-slate-850 pt-3 text-[10px] text-slate-600 dark:text-slate-400 font-mono space-y-1.5">
                      <div className="flex gap-1.5"><span className="text-emerald-500">✔</span> GPS Radius lock verified.</div>
                      <div className="flex gap-1.5"><span className="text-emerald-500">✔</span> Acoustic and visual logs cross-referenced.</div>
                      <div className="flex gap-1.5"><span className="text-red-500">➔</span> Suggested Responding Agency:</div>
                      <div className="pl-4 text-slate-800 dark:text-white font-bold">{activeReport.assignedAgency}</div>
                      <div className="flex gap-1.5"><span className="text-red-500">➔</span> Priority Level assigned:</div>
                      <div className="pl-4 font-bold text-red-500">{activeReport.priority}</div>
                    </div>

                    <div className="mt-4 bg-slate-50 dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-850 text-[10px] text-slate-500 font-medium">
                      <strong>AI Summary:</strong> {activeReport.aiSummary}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <button 
                  onClick={() => navigateTo('report')}
                  className="w-full bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow"
                >
                  <Eye size={14} /> View Complete Incident Report
                </button>
                <button 
                  onClick={() => navigateTo('home')}
                  className="w-full border border-slate-350 dark:border-slate-800 text-slate-500 dark:text-slate-400 py-2.5 rounded-xl text-xs font-semibold"
                >
                  Back to Dashboard
                </button>
              </div>
            </motion.div>
          )}

          {/* 10. LIVE EMERGENCY MAP */}
          {currentScreen === 'map' && (
            <motion.div 
              key="map"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col bg-slate-50 dark:bg-[#0B0F19] h-full justify-between"
            >
              <div className="p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-850 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button onClick={navigateBack} className="p-1 rounded bg-slate-100 dark:bg-slate-800">
                    <ArrowLeft size={16} />
                  </button>
                  <h3 className="font-bold text-sm">Incident Radar Map</h3>
                </div>
                <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping" />
              </div>

              {/* Simulated Map Container */}
              <div className="flex-1 relative flex flex-col">
                <MapComponent 
                  userLocation={currentCoordinates}
                  responders={responders}
                  activeSOS={activeSOS}
                />
              </div>

              <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 font-mono text-[10px] space-y-1 text-slate-500">
                <div>SYS STATUS: ACTIVE TRACKING SYSTEM</div>
                <div>RESPONDERS SEARCHED: {responders.length} volunteers inside 5KM</div>
              </div>
            </motion.div>
          )}

          {/* 11. EMERGENCY REPORT PAGE */}
          {currentScreen === 'report' && (
            <motion.div 
              key="report"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col p-4 bg-slate-50 dark:bg-[#0B0F19] justify-between overflow-y-auto"
            >
              <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <button onClick={navigateBack} className="p-1 rounded bg-slate-100 dark:bg-slate-800">
                  <ArrowLeft size={16} />
                </button>
                <h3 className="font-bold text-sm">Generated Incident File</h3>
              </div>

              {activeReport ? (
                <div className="flex-1 my-4 p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-left text-xs leading-relaxed space-y-4 shadow-sm">
                  <div className="text-center font-mono font-bold text-slate-500 uppercase pb-2 border-b border-slate-100 dark:border-slate-850">
                    <div>RAPIDRESCUE AI DISPATCH SYSTEMS</div>
                    <div className="text-[9px] text-red-500 mt-0.5">CASE REF ID: {activeReport._id.substring(0, 18)}</div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 font-mono text-[10px]">
                    <div>
                      <span className="text-slate-400 block uppercase font-bold text-[8px]">INCIDENT CATEGORY</span>
                      <strong className="text-slate-800 dark:text-white text-xs">{activeReport.type}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block uppercase font-bold text-[8px]">PRIORITY DISPATCH</span>
                      <strong className="text-red-500 text-xs">{activeReport.priority}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block uppercase font-bold text-[8px]">LATITUDE COORDINATES</span>
                      <strong>{activeReport.location.lat.toFixed(6)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block uppercase font-bold text-[8px]">LONGITUDE COORDINATES</span>
                      <strong>{activeReport.location.lng.toFixed(6)}</strong>
                    </div>
                  </div>

                  <div>
                    <span className="text-slate-400 block uppercase font-bold text-[8px] font-mono">RESPONDING DISPATCH AGENCY</span>
                    <p className="font-bold text-slate-800 dark:text-white mt-0.5">{activeReport.assignedAgency}</p>
                  </div>

                  <div>
                    <span className="text-slate-400 block uppercase font-bold text-[8px] font-mono">INCIDENT TIMESTAMPS</span>
                    <p className="mt-0.5 font-semibold text-slate-600 dark:text-slate-350">{new Date(activeReport.createdAt).toLocaleString()}</p>
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-850 text-slate-500 text-[11px] leading-relaxed">
                    <strong>AI Narrative Summary:</strong> {activeReport.aiSummary}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-slate-400">
                  No active reports generated during this session. Use the scanners or Panic mode first.
                </div>
              )}

              <button 
                onClick={() => navigateTo('home')}
                className="w-full bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1 shadow"
              >
                Return to Command Center
              </button>
            </motion.div>
          )}

          {/* 12. CITIZEN RESPONDER NETWORK */}
          {currentScreen === 'network' && (
            <motion.div 
              key="network"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col p-4 bg-slate-50 dark:bg-[#0B0F19] justify-between"
            >
              <div className="flex items-center gap-3">
                <button onClick={navigateBack} className="p-1 rounded bg-slate-100 dark:bg-slate-800">
                  <ArrowLeft size={16} />
                </button>
                <h3 className="font-bold text-sm">Nearby Citizen Responders</h3>
              </div>

              {/* Radius Filter Buttons */}
              <div className="flex justify-between items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 p-2 rounded-xl mt-4">
                <span className="text-[10px] font-bold text-slate-400 px-1 uppercase">Search Radius:</span>
                <div className="flex gap-1">
                  {[100, 500, 1000, 5000].map((r) => (
                    <button 
                      key={r}
                      onClick={() => setRadiusFilter(r)}
                      className={`text-[9px] font-extrabold px-2 py-1 rounded transition ${radiusFilter === r ? 'bg-red-500 text-white shadow' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
                    >
                      {r >= 1000 ? `${r/1000}km` : `${r}m`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Responders List */}
              <div className="flex-1 overflow-y-auto no-scrollbar my-4 space-y-2.5">
                {responders
                  .filter(r => r.distance <= radiusFilter)
                  .map((resp) => (
                    <div 
                      key={resp._id}
                      className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between"
                    >
                      <div>
                        <span className="bg-emerald-100 dark:bg-emerald-950 text-emerald-600 px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase">
                          {resp.profession}
                        </span>
                        <h4 className="font-bold text-xs text-slate-800 dark:text-white mt-1.5">{resp.userDetails.username}</h4>
                        <p className="text-[9px] text-slate-500 mt-0.5 flex items-center gap-1 font-semibold">
                          <MapPin size={9} /> {resp.distance}m away
                        </p>
                      </div>
                      <a 
                        href={`tel:+1555000${resp._id}`} 
                        className="p-2.5 rounded-lg bg-emerald-500 text-white hover:scale-105 transition-transform"
                      >
                        <Phone size={14} />
                      </a>
                    </div>
                ))}
              </div>

              {/* Volunteer Registration card */}
              <div className="bg-gradient-to-r from-red-500/10 to-orange-500/10 p-3.5 border border-red-500/20 rounded-2xl text-left mb-2">
                <h4 className="font-bold text-xs flex items-center gap-1 text-slate-800 dark:text-slate-200">
                  <Shield size={12} className="text-red-500" /> Join Responder Network
                </h4>
                <p className="text-[10px] text-slate-500 mt-1">
                  Are you a doctor, nurse, firefighter, or volunteer responder? Join our community grid.
                </p>
                <button 
                  onClick={() => addNotification('Volunteer Application', 'Certification pending verification.', 'info')}
                  className="bg-red-500 text-white text-[9px] font-bold px-3 py-1.5 rounded-lg mt-3 shadow-sm hover:bg-red-600 transition"
                >
                  Register Profile & Credentials
                </button>
              </div>
            </motion.div>
          )}

          {/* 13. NOTIFICATION CENTER */}
          {currentScreen === 'notifications' && (
            <motion.div 
              key="notifications"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col p-4 bg-slate-50 dark:bg-[#0B0F19] justify-between h-full"
            >
              <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 justify-between">
                <div className="flex items-center gap-3">
                  <button onClick={navigateBack} className="p-1 rounded bg-slate-100 dark:bg-slate-800">
                    <ArrowLeft size={16} />
                  </button>
                  <h3 className="font-bold text-sm">Notification Grid</h3>
                </div>
                {notifications.length > 0 && (
                  <button onClick={logout} className="text-[9px] text-red-500 font-bold uppercase">Clear</button>
                )}
              </div>

              {/* Alerts List */}
              <div className="flex-1 overflow-y-auto no-scrollbar my-4 space-y-2.5">
                {notifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-slate-400 text-xs">
                    <Bell size={32} className="text-slate-600 mb-3 animate-bounce" />
                    <span>No notifications received yet.</span>
                  </div>
                ) : (
                  notifications.map((notif) => {
                    let typeClass = 'border-slate-200 bg-white dark:bg-slate-900';
                    if (notif.type === 'alert') typeClass = 'border-red-500/30 bg-red-500/5';
                    if (notif.type === 'success') typeClass = 'border-emerald-500/30 bg-emerald-500/5';
                    if (notif.type === 'dispatch') typeClass = 'border-sky-500/30 bg-sky-500/5';

                    return (
                      <div 
                        key={notif._id}
                        className={`p-3 rounded-xl border ${typeClass} shadow-sm text-left relative overflow-hidden`}
                      >
                        <h4 className="font-bold text-xs text-slate-800 dark:text-white flex items-center justify-between">
                          {notif.title}
                          <span className="text-[8px] text-slate-400 font-normal">{new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </h4>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{notif.message}</p>
                      </div>
                    );
                  })
                )}
              </div>

              <button 
                onClick={() => navigateTo('home')}
                className="w-full bg-slate-900 dark:bg-white dark:text-slate-950 text-white font-semibold py-2.5 rounded-xl text-xs"
              >
                Back to Dashboard
              </button>
            </motion.div>
          )}

          {/* 14. USER PROFILE (MEDICAL ID) */}
          {currentScreen === 'profile' && (
            <motion.div 
              key="profile"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col p-4 bg-slate-50 dark:bg-[#0B0F19] justify-between overflow-y-auto"
            >
              <div className="flex items-center gap-3">
                <button onClick={navigateBack} className="p-1 rounded bg-slate-100 dark:bg-slate-800">
                  <ArrowLeft size={16} />
                </button>
                <h3 className="font-bold text-sm">Emergency Medical ID</h3>
              </div>

              {/* Medical Card Info Form */}
              <div className="flex-1 my-4 space-y-4">
                <div className="bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-800 rounded-2xl text-left shadow-sm">
                  <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100 dark:border-slate-850">
                    <Heart size={16} className="text-red-500 animate-pulse" />
                    <span className="font-extrabold text-[10px] uppercase text-red-500 tracking-wider">Health Information Card</span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 mb-3">
                    <div className="col-span-1">
                      <label className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Blood Type</label>
                      <select 
                        value={bloodType}
                        onChange={(e) => setBloodType(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2 py-1 text-xs rounded outline-none"
                      >
                        {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(t => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Allergies</label>
                      <input 
                        type="text" 
                        value={allergies}
                        onChange={(e) => setAllergies(e.target.value)}
                        placeholder="Penicillin, Peanuts"
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-xs rounded outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Underlying Conditions</label>
                    <input 
                      type="text" 
                      value={conditions}
                      onChange={(e) => setConditions(e.target.value)}
                      placeholder="Asthma, Diabetes"
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-xs rounded outline-none"
                    />
                  </div>
                </div>

                {/* Contacts List */}
                <div className="bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-800 rounded-2xl text-left shadow-sm">
                  <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100 dark:border-slate-850">
                    <Phone size={14} className="text-red-500" />
                    <span className="font-extrabold text-[10px] uppercase text-red-500 tracking-wider">Trusted SOS Contacts</span>
                  </div>

                  <div className="space-y-2 mb-3">
                    {contacts.length === 0 ? (
                      <p className="text-[10px] text-slate-400 text-center py-2">No emergency contacts saved.</p>
                    ) : (
                      contacts.map((c, idx) => (
                        <div key={idx} className="flex justify-between items-center text-[10px] p-2 bg-slate-50 dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-850">
                          <div>
                            <strong>{c.name}</strong> ({c.relationship})
                            <div className="text-slate-400">{c.phone}</div>
                          </div>
                          <button onClick={() => handleRemoveContact(idx)} className="text-red-500 p-1">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add contact */}
                  <div className="grid grid-cols-2 gap-2 mt-4">
                    <input 
                      type="text" 
                      placeholder="Name" 
                      value={newContact.name}
                      onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                      className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-1.5 text-[10px] rounded"
                    />
                    <input 
                      type="text" 
                      placeholder="Phone" 
                      value={newContact.phone}
                      onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                      className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-1.5 text-[10px] rounded"
                    />
                    <div className="col-span-2 flex gap-2">
                      <input 
                        type="text" 
                        placeholder="Relationship (e.g. Spouse)" 
                        value={newContact.relationship}
                        onChange={(e) => setNewContact({ ...newContact, relationship: e.target.value })}
                        className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-1.5 text-[10px] rounded"
                      />
                      <button 
                        onClick={handleAddContact}
                        className="bg-slate-900 text-white dark:bg-white dark:text-slate-900 px-3 rounded text-[10px] font-bold"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => {
                  saveMedicalProfile();
                  navigateTo('home');
                }}
                className="w-full bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 rounded-xl text-xs"
              >
                Save & Return
              </button>
            </motion.div>
          )}

          {/* 15. SETTINGS SCREEN */}
          {currentScreen === 'settings' && (
            <motion.div 
              key="settings"
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex-1 flex flex-col p-4 bg-slate-50 dark:bg-[#0B0F19] justify-between"
            >
              <div className="flex items-center gap-3">
                <button onClick={navigateBack} className="p-1 rounded bg-slate-100 dark:bg-slate-800">
                  <ArrowLeft size={16} />
                </button>
                <h3 className="font-bold text-sm">App Preferences</h3>
              </div>

              <div className="flex-1 my-4 space-y-3">
                
                {/* 1. Theme selection */}
                <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-850 shadow-sm flex justify-between items-center text-xs">
                  <div>
                    <span className="font-semibold block">Visual Appearance</span>
                    <span className="text-[10px] text-slate-500">Toggle light / dark layouts</span>
                  </div>
                  <button 
                    onClick={toggleTheme}
                    className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1 rounded font-bold uppercase text-[9px]"
                  >
                    Theme: {theme}
                  </button>
                </div>

                {/* 2. Language */}
                <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-850 shadow-sm flex justify-between items-center text-xs">
                  <div>
                    <span className="font-semibold block">Language Preference</span>
                    <span className="text-[10px] text-slate-500 font-medium">Auto translation enabled</span>
                  </div>
                  <select className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1 text-[9px] rounded font-bold uppercase">
                    <option value="en">English (US)</option>
                    <option value="es">Español</option>
                    <option value="fr">Français</option>
                  </select>
                </div>

                {/* 3. System Permission checks */}
                <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-850 shadow-sm text-left">
                  <span className="font-bold text-xs block mb-3 border-b border-slate-100 dark:border-slate-850 pb-2">Hardware Permissions</span>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-xs">
                      <div>
                        <strong>GPS Geolocation</strong>
                        <div className="text-[9px] text-slate-400">Broadcasts active SOS nodes</div>
                      </div>
                      <input 
                        type="checkbox" 
                        checked={permissions.gps} 
                        onChange={(e) => setPermissions({ ...permissions, gps: e.target.checked })}
                      />
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <div>
                        <strong>Device Camera</strong>
                        <div className="text-[9px] text-slate-400">Enables real-time YOLO scanner</div>
                      </div>
                      <input 
                        type="checkbox" 
                        checked={permissions.camera} 
                        onChange={(e) => setPermissions({ ...permissions, camera: e.target.checked })}
                      />
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <div>
                        <strong>Microphone Acoustics</strong>
                        <div className="text-[9px] text-slate-400">Enables sound scream analyzer</div>
                      </div>
                      <input 
                        type="checkbox" 
                        checked={permissions.mic} 
                        onChange={(e) => setPermissions({ ...permissions, mic: e.target.checked })}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button 
                  onClick={logout}
                  className="w-full bg-red-500/10 border border-red-500/20 text-red-500 font-bold py-2.5 rounded-xl text-xs hover:bg-red-500 hover:text-white transition-all"
                >
                  Log Out Profile Session
                </button>
                <button 
                  onClick={() => navigateTo('home')}
                  className="w-full bg-slate-900 text-white py-2.5 rounded-xl text-xs"
                >
                  Return to Dashboard
                </button>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>

    </div>
  );
}

// 5-second countdown helper for SOS triggering
function CountdownContainer({ onFinished }) {
  const [seconds, setSeconds] = useState(5);
  
  useEffect(() => {
    if (seconds > 0) {
      const t = setTimeout(() => setSeconds(s => s - 1), 1000);
      return () => clearTimeout(t);
    } else {
      onFinished();
    }
  }, [seconds]);

  return (
    <div className="flex flex-col items-center">
      <div className="text-[10px] text-red-400 font-mono tracking-widest uppercase mb-6 bg-red-950/40 px-3 py-1 rounded-full border border-red-900/30">
        Broadcasting in:
      </div>
      <motion.div 
        key={seconds}
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-36 h-36 rounded-full bg-red-600/10 border-4 border-red-600 flex items-center justify-center text-red-500 font-bold mb-6 text-6xl shadow shadow-red-500/10"
      >
        {seconds}
      </motion.div>
      <p className="text-xs text-slate-400 max-w-[200px] leading-relaxed">
        Hold to override countdown or press Cancel below to abort.
      </p>
    </div>
  );
}
