import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext();

const API_BASE = 'http://localhost:5050/api';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);
  const [apiOnline, setApiOnline] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [activeSOS, setActiveSOS] = useState(null);
  const [currentCoordinates, setCurrentCoordinates] = useState({ lat: 37.7749, lng: -122.4194 }); // default SF

  // Mock list of responders if API is offline
  const [responders, setResponders] = useState([
    { _id: 'r1', userDetails: { username: 'Dr. Sarah Smith' }, profession: 'Doctor', distance: 240, status: 'Active', isAvailable: true, liveLocation: { lat: 37.7760, lng: -122.4180 } },
    { _id: 'r2', userDetails: { username: 'Officer Mike Jones' }, profession: 'Security Guard', distance: 480, status: 'Active', isAvailable: true, liveLocation: { lat: 37.7730, lng: -122.4220 } },
    { _id: 'r3', userDetails: { username: 'First Aid Volunteer Alex' }, profession: 'First Aid Volunteer', distance: 1100, status: 'Active', isAvailable: true, liveLocation: { lat: 37.7800, lng: -122.4150 } }
  ]);

  // Track browser Geolocation
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCurrentCoordinates({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          });
        },
        (err) => console.log('Geolocation retrieval declined, using default coords.')
      );
    }
  }, []);

  // Check backend server online status
  const checkHealth = async () => {
    try {
      const res = await fetch(`${API_BASE.replace('/api', '')}/health`);
      if (res.ok) {
        setApiOnline(true);
        return true;
      }
    } catch (e) {
      setApiOnline(false);
    }
    return false;
  };

  useEffect(() => {
    const initAuth = async () => {
      const online = await checkHealth();
      if (online && token) {
        try {
          const res = await fetch(`${API_BASE}/auth/me`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            setUser(data.user);
          } else {
            // invalid token
            logout();
          }
        } catch (e) {
          console.error('Failed to load user profile from API.');
        }
      } else if (!online && token) {
        // Mock session recovery if api is offline
        const localUser = localStorage.getItem('user');
        if (localUser) {
          setUser(JSON.parse(localUser));
        }
      }
      setLoading(false);
    };

    initAuth();
  }, [token]);

  // Login handler
  const login = async (email, password) => {
    const online = await checkHealth();
    if (online) {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Login failed');
      
      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      addNotification('Welcome back', 'Logged in successfully.', 'success');
      return data.user;
    } else {
      // Simulate local login for demo
      let mockRole = 'citizen';
      let mockUsername = email.split('@')[0];
      if (email.includes('admin')) mockRole = 'admin';
      if (email.includes('responder')) mockRole = 'responder';

      const mockUser = {
        id: 'mock-user-123',
        username: mockUsername,
        email,
        role: mockRole,
        medicalInfo: { bloodType: 'O+', allergies: 'Penicillin', conditions: 'Asthma' },
        contacts: [{ name: 'Emergency Contact', phone: '+1234567890', relationship: 'Guardian' }],
        language: 'en',
        theme: 'dark'
      };

      setToken('mock-jwt-token');
      setUser(mockUser);
      localStorage.setItem('token', 'mock-jwt-token');
      localStorage.setItem('user', JSON.stringify(mockUser));
      addNotification('Welcome (Offline Mode)', 'Logged in with offline mock credentials.', 'success');
      return mockUser;
    }
  };

  // Sign Up handler
  const signup = async (username, email, password, role = 'citizen') => {
    const online = await checkHealth();
    if (online) {
      const res = await fetch(`${API_BASE}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password, role })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Sign Up failed');

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      addNotification('Account Created', 'Registration was successful.', 'success');
      return data.user;
    } else {
      const mockUser = {
        id: 'mock-user-123',
        username,
        email,
        role,
        medicalInfo: { bloodType: '', allergies: '', conditions: '' },
        contacts: [],
        language: 'en',
        theme: 'dark'
      };
      setToken('mock-jwt-token');
      setUser(mockUser);
      localStorage.setItem('token', 'mock-jwt-token');
      localStorage.setItem('user', JSON.stringify(mockUser));
      addNotification('Account Created (Offline Mode)', 'Registration successful under mock mode.', 'success');
      return mockUser;
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setActiveSOS(null);
    addNotification('Logged Out', 'You have been safely signed out.', 'info');
  };

  // Notification center triggers
  const addNotification = (title, message, type = 'info') => {
    const newNotif = {
      _id: Date.now().toString(),
      title,
      message,
      type,
      read: false,
      createdAt: new Date().toISOString()
    };
    setNotifications(prev => [newNotif, ...prev]);
  };

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  // Profile update
  const updateProfile = async (updates) => {
    const online = await checkHealth();
    if (online && token) {
      try {
        const res = await fetch(`${API_BASE}/auth/profile`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(updates)
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
          localStorage.setItem('user', JSON.stringify(data.user));
          addNotification('Profile Updated', 'Your changes have been saved.', 'success');
          return data.user;
        }
      } catch (e) {
        console.error('Failed to sync profile update to server.');
      }
    }

    // fallback sync locally
    const updatedUser = { ...user, ...updates };
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
    addNotification('Profile Updated Locally', 'Changes saved to this browser.', 'success');
    return updatedUser;
  };

  // SOS Emergency Trigger
  const triggerSOS = async (type = 'Panic SOS') => {
    const online = await checkHealth();
    const payload = {
      type,
      severity: 10,
      location: currentCoordinates,
      aiSummary: 'PANIC SOS triggered by user via rapid single-tap command.',
      priority: 'CRITICAL',
      evidenceType: 'none'
    };

    if (online && token) {
      try {
        const res = await fetch(`${API_BASE}/reports/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const report = await res.json();
          setActiveSOS(report);
          addNotification('SOS Active', 'Emergency dispatches sent to agency networks!', 'alert');
          return report;
        }
      } catch (e) {
        console.error(e);
      }
    }

    // offline mock
    const mockReport = {
      _id: 'mock-sos-' + Date.now(),
      type,
      severity: 10,
      location: currentCoordinates,
      status: 'Dispatching',
      aiSummary: payload.aiSummary,
      assignedAgency: 'City General Medical & Security Dispatch',
      priority: 'CRITICAL',
      createdAt: new Date().toISOString()
    };
    setActiveSOS(mockReport);
    addNotification('SOS Active (Offline Mode)', 'Local simulator SOS active. Alerts sent to dashboard.', 'alert');
    return mockReport;
  };

  const cancelSOS = () => {
    setActiveSOS(null);
    addNotification('SOS Cancelled', 'Alert was successfully stood down.', 'info');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        apiOnline,
        notifications,
        activeSOS,
        currentCoordinates,
        responders,
        setResponders,
        login,
        signup,
        logout,
        updateProfile,
        addNotification,
        markAllRead,
        triggerSOS,
        cancelSOS,
        checkHealth
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
export { API_BASE };
