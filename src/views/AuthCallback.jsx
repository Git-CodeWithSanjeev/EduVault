'use client';

import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from '../utils/routerCompat';
import { useAuth } from '../context/AuthContext';

export function AuthCallback() {
  const navigate = useNavigate();
  const { loginWithGoogle, isLoggedIn, user, setIsAuthLoading } = useAuth();
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function handleOAuthCallback() {
      if (typeof setIsAuthLoading === 'function') {
        setIsAuthLoading(true);
      }

      try {
        // 1. If user is already authenticated, redirect immediately
        if (isLoggedIn && user) {
          const dest = sessionStorage.getItem('eduvault-redirect-after-auth') || '/';
          sessionStorage.removeItem('eduvault-redirect-after-auth');
          navigate(dest, { replace: true });
          return;
        }

        // 2. Parse OAuth tokens from URL hash or query search parameters
        const rawHash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
        const hashParams = new URLSearchParams(rawHash);
        const searchParams = new URLSearchParams(window.location.search);

        const credential = hashParams.get('credential') || searchParams.get('credential');
        const idToken = hashParams.get('id_token') || searchParams.get('id_token');
        const accessToken = hashParams.get('access_token') || searchParams.get('access_token');
        const token = searchParams.get('token');

        if (credential || idToken) {
          await loginWithGoogle(credential || idToken);
        } else if (accessToken) {
          // Fetch Google User Profile using Access Token
          const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (!userInfoRes.ok) throw new Error('Could not fetch user profile from Google.');
          const profile = await userInfoRes.json();
          await loginWithGoogle({
            email: profile.email,
            name: profile.name || profile.given_name || profile.email.split('@')[0],
            avatar: profile.picture || '🎓',
            googleId: profile.sub,
            accessToken,
          });
        } else if (token) {
          await loginWithGoogle({ token });
        } else {
          // Check if session was already set in localStorage
          const stored = localStorage.getItem('eduvault_auth_user');
          if (!stored) {
            navigate('/login', { replace: true, state: { notice: 'No active Google session found. Please sign in below.' } });
            return;
          }
        }

        const dest = sessionStorage.getItem('eduvault-redirect-after-auth') || '/';
        sessionStorage.removeItem('eduvault-redirect-after-auth');
        navigate(dest, { replace: true });
      } catch (err) {
        console.error('[OAuth Callback Resolution Error]:', err);
        if (active) {
          setError(err.message || 'Google authentication resolution encountered an error.');
          if (typeof setIsAuthLoading === 'function') {
            setIsAuthLoading(false);
          }
        }
      }
    }

    handleOAuthCallback();

    return () => {
      active = false;
    };
  }, [navigate, loginWithGoogle, isLoggedIn, user, setIsAuthLoading]);

  if (error) {
    return (
      <div className="auth-page-container">
        <div className="auth-page-card" style={{ textAlign: 'center', padding: '36px 24px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'var(--error-bg)', color: 'var(--error)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }} aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h3 style={{ fontSize: '18px', color: 'var(--error)', marginBottom: '10px' }}>Authentication Error</h3>
          <p style={{ fontSize: '13.5px', color: 'var(--muted)', marginBottom: '20px', lineHeight: 1.5 }}>{error}</p>
          <Link
            to="/login"
            className="auth-submit-btn"
            style={{ display: 'inline-flex', width: 'auto', padding: '0 24px' }}
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page-container">
      <div className="auth-page-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
        <div className="nav-skeleton-spinner" style={{ width: '32px', height: '32px', margin: '0 auto 16px', borderWidth: '3px' }} />
        <h3 style={{ fontSize: '17px', color: 'var(--ink)', marginBottom: '8px', fontWeight: 700 }}>
          Synchronizing Your Session…
        </h3>
        <p style={{ fontSize: '13px', color: 'var(--muted)', margin: 0 }}>
          Authenticating with Google and taking you to your destination.
        </p>
      </div>
    </div>
  );
}

export default AuthCallback;
