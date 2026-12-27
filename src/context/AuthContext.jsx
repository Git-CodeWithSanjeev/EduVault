import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';

const AuthContext = createContext();
const API_BASE = '';
const STORAGE_KEY = 'eduvault_auth_user';

function publicStoredUser(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { token, ...rest } = raw;
  return rest;
}

/** Helper to decode base64url Google JWT payload on client */
export function decodeGoogleCredential(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

/**
 * Global authentication state listener (onAuthStateChanged).
 * Triggers callback immediately with current session and subscribes to real-time auth changes.
 */
export function onAuthStateChanged(callback) {
  if (typeof callback !== 'function') return () => {};

  const handleAuthEvent = (e) => {
    callback(e.detail ?? null);
  };

  const handleStorageEvent = (e) => {
    if (e.key === STORAGE_KEY) {
      try {
        callback(e.newValue ? publicStoredUser(JSON.parse(e.newValue)) : null);
      } catch {
        callback(null);
      }
    }
  };

  window.addEventListener('eduvault-auth-change', handleAuthEvent);
  window.addEventListener('storage', handleStorageEvent);

  // Synchronous immediate invocation with current stored state
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    callback(current ? publicStoredUser(JSON.parse(current)) : null);
  } catch {
    callback(null);
  }

  return () => {
    window.removeEventListener('eduvault-auth-change', handleAuthEvent);
    window.removeEventListener('storage', handleStorageEvent);
  };
}

export function AuthProvider({ children }) {
  // 1. Start empty so server and first client render match, then restore the session.
  const [user, setUser] = useState(null);
  const sessionEpochRef = useRef(0);

  // 2. isAuthLoading state: true if OAuth redirect/callback is in flight or actively resolving
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  useEffect(() => {
    const isCallback = window.location.pathname.startsWith('/auth/callback');
    const hasOAuthParams =
      window.location.hash.includes('access_token') ||
      window.location.hash.includes('id_token') ||
      window.location.search.includes('credential=') ||
      window.location.search.includes('code=') ||
      window.location.search.includes('token=');
    if (isCallback || hasOAuthParams) setIsAuthLoading(true);
  }, []);

  /**
   * Synchronously persists auth session to localStorage, updates React state,
   * and dispatches global event to immediately update navbar and all subscribers.
   */
  const syncUser = (newUserData) => {
    const storedUser = publicStoredUser(newUserData);
    try {
      if (storedUser) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(storedUser));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) {
      console.error('[Auth Storage Sync Error]:', e);
    }
    sessionEpochRef.current += 1;
    setUser(storedUser);
    setIsAuthLoading(false);
    window.dispatchEvent(new CustomEvent('eduvault-auth-change', { detail: storedUser }));
  };

  // Cross-tab and global in-app instantaneous auth synchronization listener
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setUser(publicStoredUser(JSON.parse(saved)));
    } catch {
      // ignore storage access errors
    }

    const epoch = sessionEpochRef.current;
    fetch('/api/auth/me', { credentials: 'include' })
      .then(async (res) => {
        if (epoch !== sessionEpochRef.current) return;
        if (res.status === 401) {
          syncUser(null);
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (epoch !== sessionEpochRef.current) return;
        if (data?.success && data.user) syncUser(data.user);
      })
      .catch(() => {});

    const handleAuthChange = (e) => {
      setUser(e.detail ?? null);
      setIsAuthLoading(false);
    };

    const handleStorageEvent = (e) => {
      if (e.key === STORAGE_KEY) {
        try {
          const fresh = e.newValue ? publicStoredUser(JSON.parse(e.newValue)) : null;
          setUser(fresh);
          setIsAuthLoading(false);
        } catch {
          setUser(null);
          setIsAuthLoading(false);
        }
      }
    };

    window.addEventListener('eduvault-auth-change', handleAuthChange);
    window.addEventListener('storage', handleStorageEvent);

    return () => {
      window.removeEventListener('eduvault-auth-change', handleAuthChange);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, []);

  const [pendingEmail, setPendingEmailState] = useState('');

  const setPendingEmail = (value) => {
    const next = String(value || '').trim().toLowerCase();
    setPendingEmailState(next);
    try {
      if (next) sessionStorage.setItem('eduvault-pending-email', next);
      else sessionStorage.removeItem('eduvault-pending-email');
    } catch {}
  };

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('eduvault-pending-email') || '';
      if (stored) setPendingEmailState(stored);
    } catch {}
  }, []);

  /** 1. Direct MongoDB Email/Password Registration with OTP Verification */
  const register = async (name, email, password, honeypot = '') => {
    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanName || cleanName.length < 2) {
      throw new Error('Full Name must be at least 2 characters long.');
    }
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      throw new Error('Please enter a valid email address.');
    }
    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }
    if (!/[a-zA-Z]/.test(password) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
      throw new Error('Password must include both letters and at least one number or special character.');
    }

    const data = await sendAuthRequest('/api/auth/register', {
      name: cleanName,
      email: cleanEmail,
      password,
      website_url_hp: honeypot,
    });
    setPendingEmail(cleanEmail);

    return { success: true, requireOtp: true, email: cleanEmail, message: data.message };
  };

  /** 1.1 Verify Signup OTP & Complete Account Creation */
  const verifyOtp = async (email, otp) => {
    const cleanEmail = (email || pendingEmail || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim();

    if (!cleanEmail) {
      throw new Error('Email is required.');
    }
    if (!cleanOtp || cleanOtp.length !== 6) {
      throw new Error('Please enter the complete 6-digit verification code.');
    }

    const data = await sendAuthRequest('/api/auth/verify-signup-otp', { email: cleanEmail, otp: cleanOtp });

    const authUser = {
      ...data.user,
      isVerified: data.user?.isVerified !== false,
      isGoogle: false,
    };

    // Purge admin console tokens to prevent cross-account privilege inheritance
    sessionStorage.removeItem('eduvault_admin_auth');
    sessionStorage.removeItem('eduvault_admin_token');

    syncUser(authUser);
    setPendingEmail('');
    return { success: true, user: authUser };
  };

  /** 1.2 Resend Signup OTP */
  const resendOtp = async (email) => {
    const cleanEmail = (email || pendingEmail || '').trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('Email is required.');
    }

    return await sendAuthRequest('/api/auth/resend-signup-otp', { email: cleanEmail });
  };

  /** 2. Direct MongoDB Email/Password Login */
  const login = async (email, password, honeypot = '') => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('Please enter your email address.');
    }
    if (!password) {
      throw new Error('Please enter your password.');
    }

    let data;
    try {
      data = await sendAuthRequest('/api/auth/login', {
        email: cleanEmail,
        password,
        website_url_hp: honeypot,
      });
    } catch (err) {
      if (err.message === 'UNVERIFIED_EMAIL') setPendingEmail(cleanEmail);
      throw err;
    }

    const authUser = {
      ...data.user,
      isVerified: data.user?.isVerified !== false,
      isGoogle: data.user.provider === 'google',
    };

    // Purge admin console tokens on student login
    sessionStorage.removeItem('eduvault_admin_auth');
    sessionStorage.removeItem('eduvault_admin_token');

    syncUser(authUser);
    return { success: true, user: authUser };
  };

  /** 3. Direct Google Authentication (Straight to MongoDB) */
  const loginWithGoogle = async (googleCredentialOrProfile) => {
    let payload = {};

    if (typeof googleCredentialOrProfile === 'string') {
      // It's a Google JWT credential
      const decoded = decodeGoogleCredential(googleCredentialOrProfile);
      payload = {
        credential: googleCredentialOrProfile,
        email: decoded?.email,
        name: decoded?.name,
        avatar: decoded?.picture,
        googleId: decoded?.sub,
      };
    } else if (googleCredentialOrProfile && typeof googleCredentialOrProfile === 'object') {
      payload = googleCredentialOrProfile;
    }

    const data = await sendAuthRequest('/api/auth/google', payload);

    const authUser = {
      ...data.user,
      isVerified: data.user?.isVerified !== false,
      isGoogle: (data.user?.provider || 'google') === 'google',
      provider: data.user?.provider || 'google',
    };

    // Purge admin console tokens on Google auth
    sessionStorage.removeItem('eduvault_admin_auth');
    sessionStorage.removeItem('eduvault_admin_token');

    syncUser(authUser);
    return { success: true, user: authUser };
  };

  /** Helper to safely send auth POST requests with JSON validation & multi-host retry */
  const sendAuthRequest = async (endpoint, payload) => {
    const res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('Server error. Please try again.');
    }
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Request failed. Please check your details.');
    }
    return data;
  };

  /** 4. Request Password Reset OTP */
  const requestPasswordReset = async (email) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      throw new Error('Please enter a valid email address.');
    }

    return await sendAuthRequest('/api/auth/forgot-password', { email: cleanEmail });
  };

  /** 5. Verify Password Reset OTP */
  const verifyResetOtp = async (email, otp) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim();

    if (!cleanEmail) {
      throw new Error('Email is required.');
    }
    if (!cleanOtp || cleanOtp.length !== 6) {
      throw new Error('Please enter the 6-digit verification code.');
    }

    return await sendAuthRequest('/api/auth/verify-reset-otp', { email: cleanEmail, otp: cleanOtp });
  };

  /** 6. Reset Password with Verified OTP */
  const resetPasswordWithOtp = async (email, otp, newPassword) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim();

    if (!cleanEmail) {
      throw new Error('Email is required.');
    }
    if (!cleanOtp || cleanOtp.length !== 6) {
      throw new Error('Please enter the 6-digit verification code.');
    }
    if (!newPassword || newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters long.');
    }
    if (!/[a-zA-Z]/.test(newPassword) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword)) {
      throw new Error('Password must include both letters and at least one number or special character.');
    }

    return await sendAuthRequest('/api/auth/reset-password', { email: cleanEmail, otp: cleanOtp, newPassword });
  };

  /** 7. Update Password (Logged-in user) */
  const updatePassword = async (currentPassword, newPassword) => {
    if (!user || !user.email) {
      throw new Error('You must be logged in to update your password.');
    }
    if (!currentPassword) {
      throw new Error('Current password is required.');
    }
    if (!newPassword || newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters long.');
    }
    if (!/[a-zA-Z]/.test(newPassword) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword)) {
      throw new Error('Password must include both letters and at least one number or special character.');
    }

    const data = await sendAuthRequest('/api/auth/update-password', {
      email: user.email,
      currentPassword,
      newPassword,
    });
    return data;
  };

  /** 8. Update Profile Details (Name, Avatar, Bio, Grade) */
  const updateProfile = async ({ name, avatar, bio, grade }) => {
    if (!user || !user.email) {
      throw new Error('You must be logged in to update your profile.');
    }

    const res = await fetch(`${API_BASE}/api/auth/update-profile`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: user.email, name, avatar, bio, grade }),
    });

    const contentType = res.headers.get('content-type') || '';
    let data = {};
    if (contentType.includes('application/json')) {
      data = await res.json();
    } else {
      const text = await res.text();
      console.error('[Update Profile Non-JSON Response]:', text);
      throw new Error('Server endpoint not found. Please restart server.');
    }

    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to update profile.');
    }

    const updatedUser = {
      ...user,
      ...(data.user || {}),
      name: name || user.name,
      avatar: avatar || user.avatar,
      bio: typeof bio === 'string' ? bio : user.bio,
      grade: typeof grade === 'string' ? grade : user.grade,
    };

    syncUser(updatedUser);
    return { success: true, user: updatedUser };
  };

  const deleteAccount = async ({ password = '', confirmation = '' } = {}) => {
    if (!user?.email) {
      throw new Error('You must be logged in to delete your account.');
    }
    const res = await fetch('/api/auth/delete-account', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password, confirmation }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Could not delete the account.');
    }
    logout();
    return data;
  };

  /** 9. Logout */
  const logout = () => {
    fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    syncUser(null);
    sessionStorage.removeItem('eduvault-redirect-after-auth');
    sessionStorage.removeItem('eduvault-login-notice');
    sessionStorage.removeItem('eduvault-pending-email');
    sessionStorage.removeItem('eduvault_admin_auth');
    sessionStorage.removeItem('eduvault_admin_token');
    try {
      localStorage.removeItem('eduvault-saved');
      localStorage.removeItem('eduvault-video-saved');
      localStorage.removeItem('eduvault-progress');
      localStorage.removeItem('eduvault-recent');
    } catch {}
  };

  const contextValue = useMemo(() => ({
        user,
        loading: isAuthLoading,
        isAuthLoading,
        setIsAuthLoading,
        isLoggedIn: !!user,
        syncUser,
        pendingEmail,
        setPendingEmail,
        login,
        register,
        verifyOtp,
        resendOtp,
        loginWithGoogle,
        requestPasswordReset,
        verifyResetOtp,
        resetPasswordWithOtp,
        updatePassword,
        updateProfile,
        deleteAccount,
        logout,
      }), [user, isAuthLoading, pendingEmail]);

  return (
    <AuthContext.Provider value={contextValue}>

      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
