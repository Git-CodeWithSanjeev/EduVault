'use client';

import '../styles/auth.css';
import '../styles/mobile.css';
import React, { useEffect, useState } from 'react';
import { useNavigate, Link, isSafeInternalPath } from '../utils/router';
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
          const storedDest = sessionStorage.getItem('eduvault-redirect-after-auth') || '/';
          const dest = isSafeInternalPath(storedDest) ? storedDest : '/';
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
        } else {
          const me = await fetch('/api/auth/me', { credentials: 'include' });
          if (!me.ok) {
            navigate('/login', { replace: true, state: { notice: 'No active Google session found. Please sign in below.' } });
            return;
          }
        }

        const storedDest = sessionStorage.getItem('eduvault-redirect-after-auth') || '/';
        const dest = isSafeInternalPath(storedDest) ? storedDest : '/';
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
        <div className="auth-page-card u-3457447">
          <div className="u-9f43eff" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h3 className="u-eeeebc7">Authentication Error</h3>
          <p className="u-e552a01">{error}</p>
          <Link
            to="/login"
            className="auth-submit-btn u-a6b9081">
            Back to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page-container">
      <div className="auth-page-card u-af76b64">
        <div className="nav-skeleton-spinner u-8e9ac8d" />
        <h3 className="u-762d705">
          Synchronizing Your Session…
        </h3>
        <p className="u-b0225b5">
          Authenticating with Google and taking you to your destination.
        </p>
      </div>
    </div>
  );
}

export default AuthCallback;
