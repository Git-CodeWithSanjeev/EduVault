'use client';

import React, { useState, useEffect, useMemo } from 'react';
import '../styles/admin.css';
import '../styles/mobile.css';
import { Link } from '../utils/router';
import { BrandLogo } from '../components/BrandLogo';
import { AvatarImage } from '../components/AvatarImage';

/* ── SLEEK UI-MATCHING STROKE SVG ICONS ── */
const IconOverview = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

const IconUsers = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const IconAnalytics = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

const IconSecurity = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

const IconLock = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const IconDatabase = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="12" cy="5" rx="9" ry="3" />
    <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
  </svg>
);

const IconEmail = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
    <polyline points="22,6 12,13 2,6" />
  </svg>
);

const IconRedis = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </svg>
);

const IconApi = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
  </svg>
);

const IconAlertTriangle = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

const IconCheck = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const IconCopy = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const IconEye = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const IconEyeOff = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);

const IconFlask = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 2v7.31L4.69 19.34A2 2 0 0 0 6.42 22h11.16a2 2 0 0 0 1.73-2.66L14 9.31V2" />
    <line x1="8.5" y1="2" x2="15.5" y2="2" />
    <line x1="14" y1="9" x2="10" y2="9" />
  </svg>
);

const IconSend = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </svg>
);

const IconRefresh = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 4 23 10 17 10" />
    <polyline points="1 20 1 14 7 14" />
    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
  </svg>
);

const IconTrash = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

const IconSave = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17 21 17 13 7 13 7 21" />
    <polyline points="7 3 7 8 15 8" />
  </svg>
);

const IconServer = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
    <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
    <line x1="6" y1="6" x2="6.01" y2="6" />
    <line x1="6" y1="18" x2="6.01" y2="18" />
  </svg>
);

const IconYoutube = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
    <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
  </svg>
);

const IconFileText = ({ size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
    <polyline points="10 9 9 9 8 9" />
  </svg>
);

const IconKey = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
  </svg>
);

export function AdminPanel() {
  // Admin Authentication Gate (Safe for SSR & Client Hydration)
  const [isUnlocked, setIsUnlocked] = useState(false);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && sessionStorage.getItem('eduvault_admin_auth') === 'true') {
        setIsUnlocked(true);
      }
    } catch {
      // safe fallback if storage is disabled/inaccessible
    }
  }, []);

  const [adminUsernameInput, setAdminUsernameInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Active Tab
  const [activeTab, setActiveTab] = useState('overview');

  // Credentials State
  const [config, setConfig] = useState({
    ADMIN_USERNAME: '',
    ADMIN_PASSWORD: '',
    MONGODB_URI: '',
    MONGODB_USERNAME: '',
    MONGODB_PASSWORD: '',
    SMTP_HOST: 'smtp.gmail.com',
    SMTP_PORT: '465',
    SMTP_USER: '',
    SMTP_PASS: '',
    EMAIL_FROM: '',
    REDIS_URL: '',
    GOOGLE_CLIENT_ID: '',
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: '',
    GOOGLE_CLIENT_SECRET: '',
    VITE_YOUTUBE_API_KEY: '',
  });
  const [configured, setConfigured] = useState({});

  const [systemStats, setSystemStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');

  // Live Diagnostic States
  const [dbTestLoading, setDbTestLoading] = useState(false);
  const [dbTestResult, setDbTestResult] = useState(null);

  const [smtpTestLoading, setSmtpTestLoading] = useState(false);
  const [smtpTestEmail, setSmtpTestEmail] = useState('');
  const [smtpTestResult, setSmtpTestResult] = useState(null);

  const [redisTestLoading, setRedisTestLoading] = useState(false);
  const [redisTestResult, setRedisTestResult] = useState(null);

  // Real User Management State
  const [usersList, setUsersList] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userActionFeedback, setUserActionFeedback] = useState('');

  // User Password Reset State
  const [resetModalUser, setResetModalUser] = useState(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  // Real Analytics & Traffic State
  const [analyticsData, setAnalyticsData] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Copy indicator
  const [copiedKey, setCopiedKey] = useState('');

  // Inactivity Auto-Lock Timer (10 minutes = 600 seconds)
  const [inactivityTimer, setInactivityTimer] = useState(600);

  // Helper for authenticated Admin API requests
  const getAdminHeaders = () => {
    try {
      const token = typeof window !== 'undefined' ? (sessionStorage.getItem('eduvault_admin_token') || '') : '';
      return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
    } catch {
      return { 'Content-Type': 'application/json' };
    }
  };

  const handleLockConsole = (reason = '') => {
    try {
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('eduvault_admin_auth');
        sessionStorage.removeItem('eduvault_admin_token');
      }
    } catch {}
    setIsUnlocked(false);
    setAdminPasswordInput('');
    if (reason && typeof reason === 'string') {
      setLoginError(reason);
    }
  };

  // 10-minute Inactivity Auto-Lock
  useEffect(() => {
    if (!isUnlocked) return;

    const resetTimer = () => {
      setInactivityTimer(600);
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));

    const interval = setInterval(() => {
      setInactivityTimer((prev) => {
        if (prev <= 1) {
          handleLockConsole('Admin Console auto-locked due to 10 minutes of inactivity.');
          return 600;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(interval);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [isUnlocked]);

  // Fetch current credentials
  const fetchCredentials = async () => {
    setLoading(true);
    setSaveError('');
    try {
      const res = await fetch('/api/admin/credentials', { headers: getAdminHeaders() });
      if (res.status === 401) {
        handleLockConsole('Admin session has expired or is unauthorized. Please log in.');
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch configuration`);
      const data = await res.json();
      const statusMap = data.configured || {};
      setConfigured(statusMap);
      const publicConfig = data.config || {};
      const nextConfig = {
        ...config,
        ...publicConfig,
        ADMIN_USERNAME: statusMap.ADMIN_USERNAME ? 'Configured' : '',
        ADMIN_PASSWORD: statusMap.ADMIN_PASSWORD ? 'Configured' : '',
        MONGODB_URI: statusMap.MONGODB_URI ? 'Configured' : '',
        SMTP_USER: statusMap.SMTP_USER ? 'Configured' : 'Not configured',
        SMTP_PASS: statusMap.SMTP_PASS ? 'Configured' : '',
        REDIS_URL: statusMap.REDIS_URL ? 'Configured' : '',
        GOOGLE_CLIENT_SECRET: statusMap.GOOGLE_CLIENT_SECRET ? 'Configured' : '',
        MONGODB_USERNAME: '',
        MONGODB_PASSWORD: '',
        VITE_YOUTUBE_API_KEY: statusMap.YOUTUBE_API_KEY ? 'Configured' : '',
      };
      setConfig((prev) => ({ ...prev, ...nextConfig }));
      if (data.system) setSystemStats(data.system);
    } catch (err) {
      console.error(err);
      setSaveError(err.message || 'Could not load credentials.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch real users directly from MongoDB
  const fetchUsers = async () => {
    setUsersLoading(true);
    try {
      const collected = [];
      let page = 1;
      let totalPages = 1;
      do {
        const res = await fetch(`/api/admin/users?page=${page}&limit=100`, { headers: getAdminHeaders() });
        if (res.status === 401) {
          handleLockConsole('Admin session has expired or is unauthorized. Please log in.');
          return;
        }
        if (!res.ok) break;
        const data = await res.json();
        collected.push(...(data.users || []));
        totalPages = Number(data.totalPages) || 1;
        page += 1;
      } while (page <= totalPages);
      setUsersList(collected);
    } catch (err) {
      console.error('[Fetch Users Error]:', err);
    } finally {
      setUsersLoading(false);
    }
  };

  // Fetch real analytics aggregated from MongoDB
  const fetchAnalytics = async () => {
    setAnalyticsLoading(true);
    try {
      const res = await fetch('/api/admin/analytics', { headers: getAdminHeaders() });
      if (res.status === 401) {
        handleLockConsole('Admin session has expired or is unauthorized. Please log in.');
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setAnalyticsData(data);
      }
    } catch (err) {
      console.error('[Fetch Analytics Error]:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    if (isUnlocked) {
      fetchCredentials();
      fetchUsers();
      fetchAnalytics();
    }
  }, [isUnlocked]);

  // Handle Admin Login
  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: adminUsernameInput.trim(),
          password: adminPasswordInput.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Invalid Admin ID or Password');
      }

      try {
        if (typeof window !== 'undefined') {
          if (data.token) {
            sessionStorage.setItem('eduvault_admin_token', data.token);
          }
          sessionStorage.setItem('eduvault_admin_auth', 'true');
        }
      } catch {}
      setInactivityTimer(600);
      setIsUnlocked(true);
      fetchCredentials();
      fetchUsers();
      fetchAnalytics();
    } catch (err) {
      setLoginError(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleFieldChange = (key, value) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setSaveSuccess('');
    setSaveError('');
  };

  const copyToClipboard = (key, value) => {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  // Test MongoDB
  const handleTestDb = async () => {
    setDbTestLoading(true);
    setDbTestResult(null);
    try {
      const res = await fetch('/api/admin/test-db', {
        method: 'POST',
        headers: getAdminHeaders(),
        body: JSON.stringify({}),
      });
      const data = await res.json();
      setDbTestResult(data);
    } catch (err) {
      setDbTestResult({ success: false, error: err.message });
    } finally {
      setDbTestLoading(false);
    }
  };

  // Test SMTP
  const handleTestSmtp = async () => {
    setSmtpTestLoading(true);
    setSmtpTestResult(null);
    try {
      const res = await fetch('/api/admin/test-email', {
        method: 'POST',
        headers: getAdminHeaders(),
        body: JSON.stringify({ toEmail: smtpTestEmail.trim() }),
      });
      const data = await res.json();
      setSmtpTestResult(data);
    } catch (err) {
      setSmtpTestResult({ success: false, error: err.message });
    } finally {
      setSmtpTestLoading(false);
    }
  };

  // Test Redis
  const handleTestRedis = async () => {
    setRedisTestLoading(true);
    setRedisTestResult(null);
    try {
      const res = await fetch('/api/admin/test-redis', {
        method: 'POST',
        headers: getAdminHeaders(),
      });
      const data = await res.json();
      setRedisTestResult(data);
    } catch (err) {
      setRedisTestResult({ success: false, error: err.message });
    } finally {
      setRedisTestLoading(false);
    }
  };

  // User Actions: Update Role / Verification
  const handleUpdateUser = async (userId, updates) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: getAdminHeaders(),
        body: JSON.stringify(updates),
      });
      if (res.status === 401) {
        handleLockConsole('Admin session has expired or is unauthorized. Please log in.');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setUserActionFeedback(data.error || 'Could not update this user.');
        setTimeout(() => setUserActionFeedback(''), 4000);
        return;
      }
      setUserActionFeedback(data.message || 'User updated successfully');
      setTimeout(() => setUserActionFeedback(''), 3000);
      fetchUsers();
      fetchAnalytics();
    } catch (err) {
      setUserActionFeedback(err.message || 'Could not update this user.');
      setTimeout(() => setUserActionFeedback(''), 4000);
    }
  };

  // User Actions: Reset Password from Admin Console
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!resetModalUser || !newPasswordInput.trim()) return;

    setResetLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${resetModalUser.id}`, {
        method: 'PATCH',
        headers: getAdminHeaders(),
        body: JSON.stringify({ newPassword: newPasswordInput.trim() }),
      });
      if (res.status === 401) {
        handleLockConsole('Admin session has expired or is unauthorized. Please log in.');
        return;
      }
      const data = await res.json();
      if (data.success) {
        setUserActionFeedback(`Password reset successfully for ${resetModalUser.email}`);
        setTimeout(() => setUserActionFeedback(''), 4000);
        setResetModalUser(null);
        setNewPasswordInput('');
        fetchUsers();
      } else {
        alert(data.error || 'Failed to reset password');
      }
    } catch (err) {
      alert(err.message || 'Error updating password');
    } finally {
      setResetLoading(false);
    }
  };

  // User Actions: Delete User
  const handleDeleteUser = async (userId, userEmail) => {
    if (!window.confirm(`Are you sure you want to delete user "${userEmail}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: getAdminHeaders(),
      });
      if (res.status === 401) {
        handleLockConsole('Admin session has expired or is unauthorized. Please log in.');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setUserActionFeedback(data.error || `Could not delete ${userEmail}.`);
        setTimeout(() => setUserActionFeedback(''), 4000);
        return;
      }
      setUserActionFeedback(`User ${userEmail} deleted successfully`);
      setTimeout(() => setUserActionFeedback(''), 3000);
      fetchUsers();
      fetchAnalytics();
    } catch (err) {
      setUserActionFeedback(err.message || `Could not delete ${userEmail}.`);
      setTimeout(() => setUserActionFeedback(''), 4000);
    }
  };

  // Filtered Users List
  const filteredUsers = useMemo(() => {
    return usersList.filter((u) => {
      const matchesSearch =
        (u.name || '').toLowerCase().includes(userSearchQuery.toLowerCase()) ||
        (u.email || '').toLowerCase().includes(userSearchQuery.toLowerCase());
      const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
      return matchesSearch && matchesRole;
    });
  }, [usersList, userSearchQuery, userRoleFilter]);

  // Real chart calculation points
  const chartPoints = useMemo(() => {
    if (!analyticsData?.chartData || analyticsData.chartData.length === 0) {
      return [
        { x: 50, y: 140, label: 'Mon', val: '1' },
        { x: 150, y: 125, label: 'Tue', val: '2' },
        { x: 250, y: 110, label: 'Wed', val: '3' },
        { x: 350, y: 90, label: 'Thu', val: '4' },
        { x: 450, y: 70, label: 'Fri', val: '5' },
        { x: 550, y: 50, label: 'Sat', val: '5' },
        { x: 650, y: 30, label: 'Sun', val: '5' },
      ];
    }

    const data = analyticsData.chartData;
    const maxVal = Math.max(...data.map((d) => d.cumulative || d.signups || 1), 5);
    const stepX = 600 / Math.max(1, data.length - 1);

    return data.map((item, idx) => {
      const val = item.cumulative || item.signups || 0;
      const normalizedY = 150 - (val / maxVal) * 120;
      return {
        x: 50 + idx * stepX,
        y: Math.max(25, Math.min(150, normalizedY)),
        label: item.day,
        date: item.date,
        val: String(val),
      };
    });
  }, [analyticsData]);

  // ─── 1. LOCKED STATE / ADMIN LOGIN GATE ───
  if (!isUnlocked) {
    return (
      <div className="admin-login-wrapper">
        <div className="admin-login-card">
          <div className="admin-login-header">
            <Link className="u-6b7607e" to="/">
              <BrandLogo height={42} />
            </Link>
            <div className="admin-badge">
              <IconSecurity size={15} />
              <span>Restricted Master Access</span>
            </div>
            <h2>EduVault Admin Console</h2>
            <p>Please enter your master Admin ID and Password to manage backend credentials and user infrastructure.</p>
          </div>

          {loginError && <div className="admin-alert error">✕ {loginError}</div>}

          <form onSubmit={handleAdminLogin} className="admin-login-form">
            <div className="admin-form-group">
              <label htmlFor="admin-username-input">Admin ID / Username</label>
              <input
                id="admin-username-input"
                type="text"
                value={adminUsernameInput}
                onChange={(e) => setAdminUsernameInput(e.target.value)}
                placeholder="e.g. admin"
                autoComplete="off"
                data-lpignore="true"
                required
                autoFocus
              />
            </div>

            <div className="admin-form-group">
              <label htmlFor="admin-password-input">Admin Password</label>
              <div className="admin-input-wrapper">
                <input
                  id="admin-password-input"
                  type={showLoginPassword ? 'text' : 'password'}
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  placeholder="Master Admin Password"
                  autoComplete="off"
                  data-lpignore="true"
                  required
                />
                <button
                  type="button"
                  className="admin-field-btn"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  title="Toggle Password Visibility"
                >
                  {showLoginPassword ? <IconEye size={15} /> : <IconEyeOff size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="admin-login-btn"
              disabled={loginLoading || !adminUsernameInput || !adminPasswordInput}
            >
              {loginLoading ? 'Authenticating…' : 'Unlock Admin Console →'}
            </button>
          </form>

          <div className="admin-login-footer">
            <Link to="/">← Return to EduVault Home</Link>
          </div>
        </div>
      </div>
    );
  }

  // ─── 2. UNLOCKED STATE / FULL ADMIN CONSOLE ───
  return (
    <div className="admin-container">
      {/* Header & Title Bar */}
      <div className="admin-header">
        <div className="admin-header-title">
          <div className="admin-badge">
            <IconSecurity size={15} />
            <span>EduVault Master Console</span>
          </div>
          <h2>Backend Infrastructure &amp; User Management</h2>
          <p>Inspect whether required environment variables are configured. Secrets are never shown here.</p>
        </div>

        <div className="admin-header-actions">
          <div
            className={`admin-timer-pill ${inactivityTimer < 60 ? 'urgent' : ''}`}
            title="Console will automatically lock itself if no activity is detected."
          >
            <span>⏱️</span>
            <span>
              Auto-locks in {Math.floor(inactivityTimer / 60).toString().padStart(2, '0')}:{(inactivityTimer % 60).toString().padStart(2, '0')}
            </span>
          </div>

          <button
            type="button"
            className="admin-btn secondary"
            onClick={() => handleLockConsole('Admin console manually locked.')}
            title="Lock Console"
          >
            <IconLock size={15} />
            <span>Lock Console</span>
          </button>
          <button
            type="button"
            className="admin-btn secondary"
            onClick={() => {
              fetchCredentials();
              fetchUsers();
              fetchAnalytics();
            }}
            disabled={loading}
            title="Reload from .env & database"
          >
            <IconRefresh size={14} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className="admin-btn primary"
            disabled
            title="Secrets are managed outside this console"
          >
            <IconSave size={14} />
            <span>Host-managed secrets</span>
          </button>
        </div>
      </div>

      <div className="admin-unsaved-banner">
        <span className="u-48a19c8">
          <IconAlertTriangle size={17} />
          Secrets stay in host environment variables. This console only shows whether each key is configured.
        </span>
      </div>

      {saveSuccess && <div className="admin-alert success"><IconCheck size={14} /> {saveSuccess}</div>}
      {saveError && <div className="admin-alert error">✕ {saveError}</div>}
      {userActionFeedback && <div className="admin-alert success"><IconCheck size={14} /> {userActionFeedback}</div>}

      {/* Main Dashboard Layout */}
      <div className="admin-grid">
        {/* Navigation Sidebar with Clean Stroke Icons */}
        <div className="admin-sidebar">
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <span className="admin-nav-icon"><IconOverview /></span>
            <span>System Overview</span>
          </button>
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            <span className="admin-nav-icon"><IconUsers /></span>
            <span>User Management</span>
            <span className="admin-status-pill active u-d590c44">
              {usersList.length}
            </span>
          </button>
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            <span className="admin-nav-icon"><IconAnalytics /></span>
            <span>Traffic &amp; Analytics</span>
          </button>
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'security' ? 'active' : ''}`}
            onClick={() => setActiveTab('security')}
          >
            <span className="admin-nav-icon"><IconLock /></span>
            <span>Admin Auth &amp; ID</span>
          </button>
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'mongodb' ? 'active' : ''}`}
            onClick={() => setActiveTab('mongodb')}
          >
            <span className="admin-nav-icon"><IconDatabase /></span>
            <span>MongoDB Database</span>
            <span className={`admin-status-dot ${config.MONGODB_URI ? 'online' : 'offline'}`} />
          </button>
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'smtp' ? 'active' : ''}`}
            onClick={() => setActiveTab('smtp')}
          >
            <span className="admin-nav-icon"><IconEmail /></span>
            <span>Gmail / SMTP OTP</span>
            <span className={`admin-status-dot ${configured.SMTP_USER && configured.SMTP_PASS ? 'online' : 'offline'}`} />
          </button>
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'redis' ? 'active' : ''}`}
            onClick={() => setActiveTab('redis')}
          >
            <span className="admin-nav-icon"><IconRedis /></span>
            <span>Upstash Redis</span>
            <span className={`admin-status-dot ${config.REDIS_URL ? 'online' : 'offline'}`} />
          </button>
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'apis' ? 'active' : ''}`}
            onClick={() => setActiveTab('apis')}
          >
            <span className="admin-nav-icon"><IconApi /></span>
            <span>Google &amp; Cloud APIs</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="admin-content">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="admin-tab-pane">
              <h3 className="admin-section-title">Infrastructure Health &amp; Real-Time Status</h3>
              <div className="admin-cards-grid">
                {/* Users Count Card */}
                <div className="admin-summary-card">
                  <div className="summary-card-header">
                    <div className="summary-icon u-dc2e428"><IconUsers size={20} /></div>
                    <span className="admin-status-pill active">{usersList.length} Real Accounts</span>
                  </div>
                  <h4>User Management</h4>
                  <p className="summary-desc">Manage accounts, inspect credentials, and assign admin roles.</p>
                  <button className="admin-card-action" onClick={() => setActiveTab('users')}>
                    View All Users ({usersList.length}) →
                  </button>
                </div>

                {/* Analytics Card */}
                <div className="admin-summary-card">
                  <div className="summary-card-header">
                    <div className="summary-icon u-a805525"><IconAnalytics size={20} /></div>
                    <span className="admin-status-pill active">{analyticsData?.stats?.totalBooks ?? '—'} Resources</span>
                  </div>
                  <h4>Traffic &amp; Analytics</h4>
                  <p className="summary-desc">User growth graphs and catalog totals from live data.</p>
                  <button className="admin-card-action" onClick={() => setActiveTab('analytics')}>
                    View Graphs &amp; Stats →
                  </button>
                </div>

                {/* MongoDB Card */}
                <div className="admin-summary-card">
                  <div className="summary-card-header">
                    <div className="summary-icon u-acd97a4"><IconDatabase size={20} /></div>
                    <span className={`admin-status-pill ${config.MONGODB_URI ? 'active' : 'inactive'}`}>
                      {config.MONGODB_URI ? 'Atlas Connected' : 'Missing URI'}
                    </span>
                  </div>
                  <h4>MongoDB Atlas</h4>
                  <p className="summary-desc">Database collection with {usersList.length} user records.</p>
                  <button className="admin-card-action" onClick={() => setActiveTab('mongodb')}>
                    Configure &amp; Test →
                  </button>
                </div>

                {/* SMTP Email Card */}
                <div className="admin-summary-card">
                  <div className="summary-card-header">
                    <div className="summary-icon u-6a6a237"><IconEmail size={20} /></div>
                    <span className={`admin-status-pill ${config.SMTP_PASS ? 'active' : 'inactive'}`}>
                      {config.SMTP_PASS ? 'SMTP Active' : 'No Password'}
                    </span>
                  </div>
                  <h4>Email Dispatch (SMTP)</h4>
                  <p className="summary-desc">6-digit OTP delivery for registrations &amp; password recovery.</p>
                  <button className="admin-card-action" onClick={() => setActiveTab('smtp')}>
                    Send Test Email →
                  </button>
                </div>
              </div>

              {systemStats && (
                <div className="admin-system-info-box">
                  <h4 className="u-015a5e7">
                    <IconServer size={18} />
                    <span>System Diagnostics</span>
                  </h4>
                  <div className="system-info-grid">
                    <div>
                      <small>Node.js Runtime</small>
                      <strong>{systemStats.nodeVersion}</strong>
                    </div>
                    <div>
                      <small>Operating System</small>
                      <strong>{systemStats.platform}</strong>
                    </div>
                    <div>
                      <small>MongoDB</small>
                      <strong>{systemStats.dbConnected ? 'Connected' : 'Unavailable'}</strong>
                    </div>
                    <div>
                      <small>Redis</small>
                      <strong>{systemStats.redisReady ? 'Ready' : 'Not ready'}</strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: USER MANAGEMENT (WITH PASSWORD INSPECTION & RESET) */}
          {activeTab === 'users' && (
            <div className="admin-tab-pane">
              <div className="admin-pane-header">
                <div>
                  <h3 className="admin-section-title u-b87ca32">
                    <IconUsers size={20} />
                    <span>Real MongoDB User Accounts ({usersList.length})</span>
                  </h3>
                  <p className="admin-section-subtitle">
                    Live accounts registered in your MongoDB Atlas database collection. View credentials, roles, and security details.
                  </p>
                </div>
                <button
                  type="button"
                  className="admin-action-btn"
                  onClick={fetchUsers}
                  disabled={usersLoading}
                >
                  <IconRefresh size={14} />
                  <span>{usersLoading ? 'Refreshing…' : 'Refresh Users'}</span>
                </button>
              </div>

              {/* Clean Autofill-Proof Search & Filter Bar */}
              <div className="admin-search-bar-row">
                <div className="admin-search-box">
                  <svg className="u-57f9e31" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input
                    type="search"
                    id="admin-search-accounts-query"
                    name="q_filter_account"
                    autoComplete="off"
                    data-lpignore="true"
                    data-form-type="other"
                    data-dashlane-ignore="true"
                    data-1p-ignore="true"
                    data-protonpass-ignore="true"
                    data-bwignore="true"
                    data-tempmail-ignore="true"
                    aria-autocomplete="none"
                    spellCheck="false"
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    placeholder="Search accounts or filter students..."
                  />
                  {userSearchQuery && (
                    <button className="u-87e56f1"
                      type="button"
                      onClick={() => setUserSearchQuery('')}
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="u-01ef7fc">
                  <label className="u-3c5f42a">Role:</label>
                  <select className="u-e8c0d72"
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                  >
                    <option value="all">All Roles ({usersList.length})</option>
                    <option value="admin">Admins</option>
                    <option value="student">Students</option>
                  </select>
                </div>
              </div>

              {/* Users Table with Password Column */}
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>User Profile</th>
                      <th>Auth Provider</th>
                      <th>Password / Security Hash</th>
                      <th>Role</th>
                      <th>Verification Status</th>
                      <th>Registration Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td className="u-2e587c2" colSpan="7">
                          {usersLoading ? 'Loading real users from database…' : 'No matching users found.'}
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <div className="admin-user-cell">
                              <div className="admin-user-avatar">
                                {u.avatar && u.avatar !== '🎓' && u.avatar.startsWith('http') ? (
                                  <AvatarImage className="u-61be7c9" src={u.avatar} alt={u.name} size={32} />
                                ) : (
                                  u.name?.charAt(0)?.toUpperCase() || 'U'
                                )}
                              </div>
                              <div className="admin-user-info-text">
                                <strong>{u.name}</strong>
                                <small>{u.email}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className={`admin-tag ${u.provider === 'google' ? 'google' : 'email'}`}>
                              {u.provider === 'google' ? 'Google OAuth' : 'Direct Email'}
                            </span>
                          </td>
                          <td>
                            {u.provider === 'google' ? (
                              <span className="u-2551a01">
                                Google SSO (No Password)
                              </span>
                            ) : (
                              <div className="u-b88d181">
                                <span className="u-5e8848b">Password set</span>
                                <button
                                  type="button"
                                  className="admin-row-btn u-af822be"
                                  onClick={() => {
                                    setResetModalUser(u);
                                    setNewPasswordInput('');
                                  }}
                                  title="Change User Password"
                                >
                                  <IconKey size={11} /> Reset
                                </button>
                              </div>
                            )}
                          </td>
                          <td>
                            <span className={`admin-tag ${u.role === 'admin' ? 'admin-role' : 'email'}`}>
                              {u.role === 'admin' ? 'Administrator' : 'Student'}
                            </span>
                          </td>
                          <td>
                            <span className={`admin-tag ${u.isVerified ? 'verified' : 'unverified'}`}>
                              {u.isVerified ? 'Verified' : 'Pending OTP'}
                            </span>
                          </td>
                          <td>
                            <div className="u-5db90ce">
                              <span className="u-6472a28">
                                {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Aug 20, 2026'}
                              </span>
                              <span className="u-d4cdcd5">
                                {u.createdAt ? new Date(u.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }) : ''}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div className="admin-table-actions">
                              <button
                                type="button"
                                className="admin-row-btn"
                                onClick={() => handleUpdateUser(u.id, { isVerified: !u.isVerified })}
                                title="Toggle Email Verification Status"
                              >
                                {u.isVerified ? 'Unverify' : 'Verify'}
                              </button>
                              <button
                                type="button"
                                className="admin-row-btn"
                                onClick={() => handleUpdateUser(u.id, { role: u.role === 'admin' ? 'student' : 'admin' })}
                                title="Toggle Admin Role"
                              >
                                {u.role === 'admin' ? 'Demote' : 'Make Admin'}
                              </button>
                              <button
                                type="button"
                                className="admin-row-btn danger"
                                onClick={() => handleDeleteUser(u.id, u.email)}
                                title="Delete User from Database"
                              >
                                <IconTrash size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Password Reset Modal Dialog */}
              {resetModalUser && (
                <div className="global-search-modal-overlay" onClick={() => setResetModalUser(null)}>
                  <div
                    className="admin-login-card u-a3dd003"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="admin-login-header u-905d8b3">
                      <div className="admin-badge">
                        <IconKey size={14} />
                        <span>Security Management</span>
                      </div>
                      <h3 className="u-3714220">
                        Set Password for {resetModalUser.name}
                      </h3>
                      <p className="u-7a35b96">
                        User Email: <strong>{resetModalUser.email}</strong>
                      </p>
                    </div>

                    <form className="u-c7da915" onSubmit={handleResetPasswordSubmit}>
                      <div className="admin-form-group">
                        <label className="u-f18eb62">New Password</label>
                        <input className="u-009c8eb"
                          type="text"
                          value={newPasswordInput}
                          onChange={(e) => setNewPasswordInput(e.target.value)}
                          placeholder="Enter new password (e.g. Pass@1234)"
                          required
                          autoFocus
                        />
                        <small className="admin-field-hint">
                          Use 8–128 characters, including at least one letter and one number or special character. Common passwords are rejected.
                        </small>
                      </div>

                      <div className="u-c12dff4">
                        <button
                          type="button"
                          className="admin-btn secondary admin-btn-equal"
                          onClick={() => {
                            setResetModalUser(null);
                            setNewPasswordInput('');
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="admin-btn primary admin-btn-equal"
                          disabled={resetLoading}
                        >
                          {resetLoading ? 'Updating…' : 'Save Password'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: TRAFFIC & ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="admin-tab-pane">
              <div className="admin-pane-header">
                <div>
                  <h3 className="admin-section-title u-b87ca32">
                    <IconAnalytics size={20} />
                    <span>Real User Growth &amp; Resource Analytics</span>
                  </h3>
                  <p className="admin-section-subtitle">
                    Live registration velocity computed from {usersList.length} real MongoDB accounts and {analyticsData?.stats?.totalBooks ?? '—'} catalog resources.
                  </p>
                </div>
                <button
                  type="button"
                  className="admin-action-btn"
                  onClick={fetchAnalytics}
                  disabled={analyticsLoading}
                >
                  <IconRefresh size={14} />
                  <span>{analyticsLoading ? 'Updating…' : 'Refresh Analytics'}</span>
                </button>
              </div>

              {/* KPI Cards Grid */}
              <div className="analytics-grid">
                <div className="analytics-card">
                  <div className="analytics-card-header">
                    <span className="analytics-card-title">Real Registered Users</span>
                    <span className="analytics-trend-badge">▲ MongoDB Live</span>
                  </div>
                  <div className="analytics-metric-large">
                    {analyticsData?.stats?.totalUsers || usersList.length}
                  </div>
                  <small className="u-57f9e31">
                    {analyticsData?.stats?.verifiedUsers || usersList.length} verified accounts in database
                  </small>
                </div>

                <div className="analytics-card">
                  <div className="analytics-card-header">
                    <span className="analytics-card-title">Catalog Resources</span>
                    <span className="analytics-trend-badge u-499848e">Active</span>
                  </div>
                  <div className="analytics-metric-large">
                    {analyticsData?.stats?.totalBooks ?? '—'}
                  </div>
                  <small className="u-57f9e31">
                    {analyticsData?.stats?.ncertTextbooks ?? 0} NCERT textbooks · {analyticsData?.stats?.videos ?? 0} video courses
                  </small>
                </div>

                <div className="analytics-card">
                  <div className="analytics-card-header">
                    <span className="analytics-card-title">Saved Library Items</span>
                    <span className="analytics-trend-badge u-9922351">Live</span>
                  </div>
                  <div className="analytics-metric-large">
                    {analyticsData?.stats?.totalSavedBooks ?? 0}
                  </div>
                  <small className="u-57f9e31">Total bookmarks stored on user accounts</small>
                </div>

                <div className="analytics-card">
                  <div className="analytics-card-header">
                    <span className="analytics-card-title">Google Sign-In Users</span>
                    <span className="analytics-trend-badge">Google</span>
                  </div>
                  <div className="analytics-metric-large">
                    {analyticsData?.stats?.googleUsers ?? 0}
                  </div>
                  <small className="u-57f9e31">Accounts created or linked with Google</small>
                </div>

                <div className="analytics-card">
                  <div className="analytics-card-header">
                    <span className="analytics-card-title">Email Sign-In Users</span>
                    <span className="analytics-trend-badge u-499848e">Email</span>
                  </div>
                  <div className="analytics-metric-large">
                    {analyticsData?.stats?.emailUsers ?? 0}
                  </div>
                  <small className="u-57f9e31">Accounts using email and password</small>
                </div>
              </div>

              {/* Real User Growth Line Chart */}
              <div className="chart-wrapper-card">
                <div className="chart-header">
                  <div>
                    <h4>Real User Registration Timeline</h4>
                    <small className="u-57f9e31">Cumulative user account growth over the past 7 days based on real timestamps</small>
                  </div>
                </div>

                <div className="svg-chart-container u-83b62c3">
                  <svg width="100%" height="240" viewBox="0 0 700 240" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="userGrowthGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0d9488" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#0d9488" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Background Grid Lines */}
                    <line x1="0" y1="30" x2="700" y2="30" stroke="var(--border)" strokeDasharray="4" />
                    <line x1="0" y1="75" x2="700" y2="75" stroke="var(--border)" strokeDasharray="4" />
                    <line x1="0" y1="120" x2="700" y2="120" stroke="var(--border)" strokeDasharray="4" />
                    <line x1="0" y1="165" x2="700" y2="165" stroke="var(--border)" />

                    {/* Area fill */}
                    <polygon
                      points={`${chartPoints.map((p) => `${p.x},${p.y}`).join(' ')} 650,165 50,165`}
                      fill="url(#userGrowthGrad)"
                    />

                    {/* Trend Line */}
                    <polyline
                      points={chartPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke="#0d9488"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Points & Labels */}
                    {chartPoints.map((pt, idx) => (
                      <g key={idx}>
                        <circle cx={pt.x} cy={pt.y} r="5" fill="#ffffff" stroke="#0d9488" strokeWidth="2.5" />
                        <text x={pt.x} y={pt.y - 12} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text-color, #0f172a)">
                          {pt.val}
                        </text>
                        <text x={pt.x} y="190" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text-color, #0f172a)">
                          {pt.label}
                        </text>
                        {pt.date && (
                          <text x={pt.x} y="208" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="var(--muted, #64748b)">
                            {pt.date}
                          </text>
                        )}
                      </g>
                    ))}
                  </svg>
                </div>
              </div>

              <div className="admin-subcard">
                <div className="admin-subcard-title">
                  <span>Recent registrations</span>
                </div>
                {(analyticsData?.recentUsers || []).length === 0 ? (
                  <p className="admin-section-subtitle">No recent user accounts to show yet.</p>
                ) : (
                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Provider</th>
                          <th>Joined</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(analyticsData?.recentUsers || []).map((recent) => (
                          <tr key={`${recent.email}-${recent.date}`}>
                            <td>{recent.name || 'Student'}</td>
                            <td>{recent.email}</td>
                            <td>{recent.provider || 'email'}</td>
                            <td>{recent.date || 'Recent'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="admin-subcard">
                <div className="admin-subcard-title">
                  <span>Unavailable metrics</span>
                </div>
                <p className="admin-section-subtitle">
                  Page views, session duration, device breakdown, and search keywords are not tracked, so they are omitted.
                </p>
              </div>
            </div>
          )}

          {/* TAB 4: ADMIN SECURITY & ID */}
          {activeTab === 'security' && (
            <div className="admin-tab-pane">
              <div className="admin-pane-header">
                <div>
                  <h3 className="admin-section-title u-b87ca32">
                    <IconLock size={20} />
                    <span>Admin ID &amp; Security Passcode</span>
                  </h3>
                  <p className="admin-section-subtitle">
                    Manage the master credentials required to unlock the Admin Console.
                  </p>
                </div>
              </div>

              <div className="admin-grid-2col">
                <div className="admin-form-group">
                  <label>ADMIN_USERNAME</label>
                  <div className="admin-input-wrapper">
                    <input
                      type="text"
                      value={config.ADMIN_USERNAME || (configured.ADMIN_USERNAME ? 'Configured' : 'Not configured')}
                      readOnly
                      placeholder="Configured in host environment"
                    />
                  </div>
                </div>

                <div className="admin-form-group">
                  <label>ADMIN_PASSWORD</label>
                  <div className="admin-input-wrapper">
                    <input
                      type="text"
                      value={config.ADMIN_PASSWORD || (configured.ADMIN_PASSWORD ? 'Configured' : 'Not configured')}
                      readOnly
                      placeholder="Configured in host environment"
                    />
                  </div>
                </div>
              </div>

              <div className="admin-subcard">
                <p className="u-b0225b5">
                  Admin ID and password are loaded from host environment variables and cannot be edited here.
                </p>
              </div>
            </div>
          )}

          {/* TAB 5: MONGODB */}
          {activeTab === 'mongodb' && (
            <div className="admin-tab-pane">
              <div className="admin-pane-header">
                <div>
                  <h3 className="admin-section-title u-b87ca32">
                    <IconDatabase size={20} />
                    <span>MongoDB Atlas Database</span>
                  </h3>
                  <p className="admin-section-subtitle">
                    Primary persistent data store for user credentials, hashed passwords, and book metadata.
                  </p>
                </div>
                <button
                  type="button"
                  className="admin-action-btn"
                  onClick={handleTestDb}
                  disabled={dbTestLoading || !config.MONGODB_URI}
                >
                  <IconFlask size={14} />
                  <span>{dbTestLoading ? 'Probing Database…' : 'Test Connection'}</span>
                </button>
              </div>

              {/* DB Test Result Banner */}
              {dbTestResult && (
                <div className={`admin-test-result-box ${dbTestResult.success ? 'success' : 'error'}`}>
                  {dbTestResult.success ? (
                    <div>
                      <strong>Connected Successfully</strong>
                      <p>
                        Database: <code>{dbTestResult.databaseName}</code> · Latency: <strong>{dbTestResult.latencyMs}ms</strong> · Collections: <strong>{dbTestResult.collectionsCount}</strong> ({dbTestResult.collections?.join(', ')})
                      </p>
                    </div>
                  ) : (
                    <div>
                      <strong>Connection Failed:</strong>
                      <p>{dbTestResult.error}</p>
                    </div>
                  )}
                </div>
              )}

              <div className="admin-form-group">
                <label>MONGODB_URI</label>
                <div className="admin-input-wrapper">
                  <input
                    type="text"
                    value={config.MONGODB_URI || (configured.MONGODB_URI ? 'Configured' : 'Not configured')}
                    readOnly
                    placeholder="Configured in host environment"
                  />
                </div>
                <small className="admin-field-hint">
                  Database username and password stay inside <code>MONGODB_URI</code>. This console only reports whether that URI is configured.
                </small>
              </div>
            </div>
          )}

          {/* TAB 6: SMTP EMAIL */}
          {activeTab === 'smtp' && (
            <div className="admin-tab-pane">
              <div className="admin-pane-header">
                <div>
                  <h3 className="admin-section-title u-b87ca32">
                    <IconEmail size={20} />
                    <span>Gmail &amp; SMTP Email Configuration</span>
                  </h3>
                  <p className="admin-section-subtitle">
                    Configures outbound delivery of 6-digit OTP verification codes for account signup and recovery.
                  </p>
                </div>
              </div>

              {/* Live Test Email Section */}
              <div className="admin-test-email-card">
                <h4 className="u-015a5e7">
                  <IconFlask size={16} />
                  <span>Live SMTP Diagnostic Tool</span>
                </h4>
                <p>Send a real test verification message to ensure your Gmail App Password and SMTP port are working.</p>
                <div className="admin-test-email-bar">
                  <input
                    type="email"
                    value={smtpTestEmail}
                    onChange={(e) => setSmtpTestEmail(e.target.value)}
                    placeholder="Recipient email address (e.g. tzk7865@gmail.com)"
                  />
                  <button
                    type="button"
                    className="admin-action-btn primary"
                    onClick={handleTestSmtp}
                    disabled={smtpTestLoading || !smtpTestEmail}
                  >
                    <IconSend size={14} />
                    <span>{smtpTestLoading ? 'Sending Test…' : 'Send Test Email'}</span>
                  </button>
                </div>

                {smtpTestResult && (
                  <div className={`admin-test-result-box ${smtpTestResult.success ? 'success' : 'error'} u-d6f2af6`}>
                    {smtpTestResult.success ? (
                      <div>
                        <strong>Email Delivered Successfully</strong>
                        <p>{smtpTestResult.message} (Message ID: <code>{smtpTestResult.messageId}</code>)</p>
                      </div>
                    ) : (
                      <div>
                        <strong>SMTP Dispatch Failed:</strong>
                        <p>{smtpTestResult.error}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="admin-grid-2col">
                <div className="admin-form-group">
                  <label>SMTP_HOST</label>
                  <input
                    type="text"
                    value={config.SMTP_HOST || 'smtp.gmail.com'}
                    readOnly onChange={(e) => handleFieldChange('SMTP_HOST', e.target.value)}
                    placeholder="smtp.gmail.com"
                  />
                </div>
                <div className="admin-form-group">
                  <label>SMTP_PORT</label>
                  <input
                    type="text"
                    value={config.SMTP_PORT || '465'}
                    readOnly onChange={(e) => handleFieldChange('SMTP_PORT', e.target.value)}
                    placeholder="465 (SSL) or 587 (TLS)"
                  />
                </div>
              </div>

              <div className="admin-grid-2col">
                <div className="admin-form-group">
                  <label>SMTP_USER (Sender Email Address)</label>
                  <input
                    type="text"
                    value={config.SMTP_USER || 'Not configured'}
                    readOnly
                    placeholder="Configured in host environment"
                  />
                </div>
                <div className="admin-form-group">
                  <label>SMTP_PASS (16-character Google App Password)</label>
                  <div className="admin-input-wrapper">
                    <input
                      type="text"
                      value={config.SMTP_PASS || 'Not configured'}
                      readOnly
                      placeholder="Configured in host environment"
                    />
                  </div>
                  <small className="admin-field-hint">
                    Spaces are automatically stripped upon saving. Generated from Google Account &gt; Security &gt; 2-Step Verification &gt; App Passwords.
                  </small>
                </div>
              </div>

              <div className="admin-form-group">
                <label>EMAIL_FROM (Sender Display Header)</label>
                <input
                  type="text"
                  value={config.EMAIL_FROM || ''}
                  readOnly onChange={(e) => handleFieldChange('EMAIL_FROM', e.target.value)}
                  placeholder='"EduVault Security" <no-reply@eduvault.io>'
                />
              </div>
            </div>
          )}

          {/* TAB 7: REDIS */}
          {activeTab === 'redis' && (
            <div className="admin-tab-pane">
              <div className="admin-pane-header">
                <div>
                  <h3 className="admin-section-title u-b87ca32">
                    <IconRedis size={20} />
                    <span>Upstash Redis Cache &amp; Rate Limiting</span>
                  </h3>
                  <p className="admin-section-subtitle">
                    Ultra-low latency key-value memory store for API rate limits and 10-minute OTP expiration timers.
                  </p>
                </div>
                <button
                  type="button"
                  className="admin-action-btn"
                  onClick={handleTestRedis}
                  disabled={redisTestLoading}
                >
                  <IconFlask size={14} />
                  <span>{redisTestLoading ? 'Pinging Redis…' : 'Ping Redis'}</span>
                </button>
              </div>

              {redisTestResult && (
                <div className={`admin-test-result-box ${redisTestResult.success ? 'success' : 'error'}`}>
                  {redisTestResult.success ? (
                    <div>
                      <strong>Redis Operational</strong>
                      <p>{redisTestResult.message} (Status: <code>{redisTestResult.status?.ready ? 'Ready' : 'Not ready'}</code>)</p>
                    </div>
                  ) : (
                    <div>
                      <strong>Redis Test Failed:</strong>
                      <p>{redisTestResult.error}</p>
                    </div>
                  )}
                </div>
              )}

              <div className="admin-form-group">
                <label>REDIS_URL (Upstash Redis Connection URL)</label>
                <div className="admin-input-wrapper">
                  <input
                    type="text"
                    value={config.REDIS_URL || (configured.REDIS_URL ? 'Configured' : 'Not configured')}
                    readOnly
                    placeholder="Configured in host environment"
                  />
                </div>
                <small className="admin-field-hint">
                  Redis is required for OTPs, lockout, and rate limits. If Redis is unavailable, those checks fail closed with 503.
                </small>
              </div>
            </div>
          )}

          {/* TAB 8: GOOGLE & CLOUD APIS */}
          {activeTab === 'apis' && (
            <div className="admin-tab-pane">
              <div className="admin-pane-header">
                <div>
                  <h3 className="admin-section-title u-b87ca32">
                    <IconApi size={20} />
                    <span>Google Cloud &amp; 3rd-Party APIs</span>
                  </h3>
                  <p className="admin-section-subtitle">
                    OAuth Client credentials for 1-click Google Sign-In and optional YouTube Data API access.
                  </p>
                </div>
              </div>

              {/* Google OAuth Section */}
              <div className="admin-subcard">
                <div className="admin-subcard-title">
                  <span className="u-015a5e7">
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 8v8" />
                      <path d="M8 12h8" />
                    </svg>
                    Google Cloud OAuth 2.0
                  </span>
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noreferrer"
                    className="admin-external-link">
                    Open Google Cloud Console ↗
                  </a>
                </div>

                <div className="admin-form-group">
                  <label>NEXT_PUBLIC_GOOGLE_CLIENT_ID (Frontend OAuth Client ID)</label>
                  <div className="admin-input-wrapper">
                    <input
                      type="text"
                      value={config.NEXT_PUBLIC_GOOGLE_CLIENT_ID || config.GOOGLE_CLIENT_ID || ''}
                      readOnly
                      placeholder="e.g. 627819986888-...apps.googleusercontent.com"
                    />
                    <button
                      type="button"
                      className="admin-field-btn"
                      onClick={() => copyToClipboard('GOOGLE_CLIENT_ID', config.NEXT_PUBLIC_GOOGLE_CLIENT_ID || config.GOOGLE_CLIENT_ID)}
                    >
                      {copiedKey === 'GOOGLE_CLIENT_ID' ? <IconCheck size={14} /> : <IconCopy size={14} />}
                    </button>
                  </div>
                </div>

                <div className="admin-form-group">
                  <label>GOOGLE_CLIENT_SECRET (Backend OAuth Secret)</label>
                  <div className="admin-input-wrapper">
                    <input
                      type="text"
                      value={config.GOOGLE_CLIENT_SECRET || 'Not configured'}
                      readOnly
                      placeholder="Configured in host environment"
                    />
                  </div>
                </div>
              </div>

              {/* YouTube API Section */}
              <div className="admin-subcard">
                <div className="admin-subcard-title">
                  <span className="u-015a5e7">
                    <IconYoutube size={17} />
                    YouTube Data API v3
                  </span>
                  <a
                    href="https://console.cloud.google.com/apis/library/youtube.googleapis.com"
                    target="_blank"
                    rel="noreferrer"
                    className="admin-external-link">
                    YouTube API Library ↗
                  </a>
                </div>

                <div className="admin-form-group">
                  <label>YOUTUBE_API_KEY</label>
                  <div className="admin-input-wrapper">
                    <input
                      type="text"
                      value={config.VITE_YOUTUBE_API_KEY || 'Not configured'}
                      readOnly
                      placeholder="Configured in host environment"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminPanel;
