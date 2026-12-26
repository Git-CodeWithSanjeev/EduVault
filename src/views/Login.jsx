'use client';

import '../styles/auth.css';
import '../styles/mobile.css';
import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from '../utils/router';
import { useAuth } from '../context/AuthContext';
import { PasswordInput, AuthAlert, GoogleAuthButton, AuthDivider } from '../components/FormElements';
import { isValidEmail } from '../utils/validation';
import { triggerDirectGoogleLogin, loadGoogleScript } from '../utils/google-auth';
import { BrandLogo } from '../components/BrandLogo';

export function Login() {
  const { login, loginWithGoogle, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [from, setFrom] = useState('/');
  const [redirectNotice, setRedirectNotice] = useState(null);

  useEffect(() => {
    try {
      const storedFrom = sessionStorage.getItem('eduvault-redirect-after-auth');
      const storedNotice = sessionStorage.getItem('eduvault-login-notice');
      if (storedFrom && storedFrom.startsWith('/')) setFrom(storedFrom);
      if (storedNotice) setRedirectNotice(storedNotice);
    } catch {}
  }, []);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleStage, setGoogleStage] = useState('');

  useEffect(() => {
    loadGoogleScript();
  }, []);

  useEffect(() => {
    if (isLoggedIn) {
      navigate(from, { replace: true });
    }
  }, [isLoggedIn, from, navigate]);

  const handleGoogleLogin = async () => {
    setError('');
    setGoogleLoading(true);
    setGoogleStage('Opening Google…');

    try {
      const googleProfile = await triggerDirectGoogleLogin((stage) => {
        if (stage === 'opening') setGoogleStage('Opening Google…');
        else if (stage === 'fetching') setGoogleStage('Fetching details…');
        else if (stage === 'signing_in') setGoogleStage('Signing in…');
      });
      setGoogleStage('Signing in…');
      await loginWithGoogle(googleProfile);
      setGoogleStage('Redirecting…');
      try {
        sessionStorage.removeItem('eduvault-redirect-after-auth');
        sessionStorage.removeItem('eduvault-login-notice');
      } catch {}
      navigate(from, { replace: true });
    } catch (err) {
      console.warn('[Google Login Warning]:', err.message);
      if (err.message === 'GOOGLE_ORIGIN_BLOCKED' || err.message?.includes('invalid_client')) {
        setError('Google Sign-In: Domain not authorized in Google Cloud Console. You can sign in with your email/password below.');
      } else if (!err.message?.includes('popup_closed') && !err.message?.includes('user_closed')) {
        setError(err.message || 'Google sign-in was interrupted. Please try again or use email sign-in.');
      }
    } finally {
      setGoogleLoading(false);
      setGoogleStage('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanInput = email.trim().toLowerCase();

    if (!cleanInput) {
      setError('Please enter your email address');
      return;
    }
    if (!password) {
      setError('Please enter your password');
      return;
    }

    setLoading(true);

    if (!isValidEmail(cleanInput)) {
      setError('Please enter a valid email address (e.g. name@example.com)');
      setLoading(false);
      return;
    }

    try {
      await login(cleanInput, password, honeypot);
      try {
        sessionStorage.removeItem('eduvault-redirect-after-auth');
        sessionStorage.removeItem('eduvault-login-notice');
      } catch {}
      navigate(from, { replace: true });
    } catch (err) {
      if (err.message === 'UNVERIFIED_EMAIL') {
        navigate('/verify-email', { state: { email: cleanInput } });
      } else {
        setError(err.message || 'Authentication failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-container">
      <div className="auth-page-card">
        <div className="auth-header u-91a8701">
          <link rel="preconnect" href="https://accounts.google.com" />
          <Link className="u-2f6566a" to="/">
            <BrandLogo height={42} />
          </Link>
          <h2>Sign In to EduVault</h2>
          <p>Choose your preferred sign-in method to access your account.</p>
        </div>

        {redirectNotice && <AuthAlert type="info" message={redirectNotice} />}
        <AuthAlert type="error" message={error} />

        {/* 1-Click Google OAuth Sign In */}
        <GoogleAuthButton
          onClick={handleGoogleLogin}
          loading={googleLoading}
          loadingText={googleStage}
          disabled={loading || googleLoading}
          text="Continue with Google"
        />

        <AuthDivider text="or sign in with email" />

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {/* Invisible Anti-Bot Honeypot Field */}
          <div className="u-2d09a39" aria-hidden="true">
            <input
              type="text"
              name="website_url_hp"
              tabIndex="-1"
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>
          <div className="auth-field">
            <label htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              required
              autoFocus
              autoComplete="email"
            />
          </div>

          <div className="auth-field">
            <div className="label-row">
              <label htmlFor="login-password">Password</label>
              <Link to="/reset-password" className="auth-forgot-link">
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              required
              autoComplete="current-password"
            />
          </div>

          <button type="submit" className="auth-submit-btn" disabled={loading}>
            {loading ? 'Signing In…' : 'Sign In →'}
          </button>
        </form>

        <div className="auth-page-footer">
          Don't have an account? <Link to="/register">Create an account</Link>
        </div>
      </div>
    </div>
  );
}

export default Login;
