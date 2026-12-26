/**
 * Direct Google Authentication Helper using Google Identity Services SDK
 *
 * NEXT_PUBLIC_ values must be read with a static property access so Next.js
 * can inline them into the browser bundle. Dynamic process.env[key] lookups
 * are not replaced at build time.
 */

const GOOGLE_CLIENT_ID = String(
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    (typeof window === 'undefined' ? process.env.GOOGLE_CLIENT_ID : '') ||
    ''
).trim();

const SCRIPT_LOAD_TIMEOUT_MS = 8000;

function waitForGoogleSdk(scriptEl) {
  return new Promise((resolve) => {
    if (window.google?.accounts?.oauth2) {
      resolve(window.google);
      return;
    }

    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      scriptEl.removeEventListener('load', onLoad);
      scriptEl.removeEventListener('error', onError);
      resolve(value);
    };

    const onLoad = () => finish(window.google?.accounts?.oauth2 ? window.google : null);
    const onError = () => finish(null);
    const timeoutId = setTimeout(() => finish(window.google?.accounts?.oauth2 ? window.google : null), SCRIPT_LOAD_TIMEOUT_MS);

    scriptEl.addEventListener('load', onLoad);
    scriptEl.addEventListener('error', onError);
  });
}

/**
 * Loads the Google Identity Services SDK script dynamically if not present
 */
export function loadGoogleScript() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(null);

    if (window.google?.accounts?.oauth2) {
      return resolve(window.google);
    }

    const existing = document.getElementById('google-gsi-script');
    if (existing) {
      waitForGoogleSdk(existing).then(resolve);
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
    waitForGoogleSdk(script).then(resolve);
  });
}

// Automatically preload Google SDK as soon as possible in browser environment
if (typeof window !== 'undefined') {
  if (document.readyState === 'complete') {
    loadGoogleScript();
  } else {
    window.addEventListener('load', () => loadGoogleScript(), { once: true });
  }
}

function classifyGisError(err) {
  const type = String(err?.type || '').toLowerCase();
  const message = String(err?.message || err?.error || '');
  const combined = `${type} ${message}`.toLowerCase();

  if (type === 'popup_closed' || combined.includes('popup_closed') || combined.includes('user_closed') || combined.includes('closed')) {
    return 'popup_closed';
  }
  if (type === 'popup_failed_to_open' || combined.includes('popup_failed_to_open') || (combined.includes('popup') && combined.includes('block'))) {
    return 'GOOGLE_POPUP_BLOCKED';
  }
  if (combined.includes('fedcm') || combined.includes('identity credential')) {
    return 'GOOGLE_FEDCM_ERROR';
  }
  if (type === 'access_denied' || combined.includes('access_denied')) {
    return 'GOOGLE_ACCESS_DENIED';
  }
  if (
    combined.includes('origin_mismatch') ||
    combined.includes('invalid_client') ||
    combined.includes('origin')
  ) {
    return 'GOOGLE_ORIGIN_BLOCKED';
  }
  return type || message || 'GOOGLE_SIGNIN_FAILED';
}

export function googleAuthErrorMessage(err, fallback = 'Google sign-in was interrupted. Please try again or use email sign-in.') {
  const code = String(err?.message || err || '');
  if (!code || code.includes('popup_closed') || code.includes('user_closed')) return '';
  if (code === 'GOOGLE_POPUP_BLOCKED') {
    return 'Google Sign-In popup was blocked. Allow popups for this site and try again, or use email sign-in.';
  }
  if (code === 'GOOGLE_FEDCM_ERROR') {
    return 'Google Sign-In could not complete in this browser. Try again, allow third-party sign-in, or use email sign-in.';
  }
  if (code === 'GOOGLE_ACCESS_DENIED') {
    return 'Google Sign-In was cancelled or access was denied. You can try again or use email sign-in.';
  }
  if (code === 'GOOGLE_ORIGIN_BLOCKED' || code.includes('invalid_client')) {
    return 'Google Sign-In: Domain not authorized in Google Cloud Console. You can sign in with your email/password below.';
  }
  if (code === 'GOOGLE_SIGNIN_FAILED') return fallback;
  return code || fallback;
}

/**
 * Trigger direct Google OAuth popup window & fetch user profile
 * @param {Function} [onStageChange] Optional callback for tracking stage ('opening' | 'fetching' | 'signing_in')
 */
export async function triggerDirectGoogleLogin(onStageChange) {
  const clientId = GOOGLE_CLIENT_ID;

  if (!clientId || clientId.includes('YOUR_GOOGLE_CLIENT_ID')) {
    throw new Error(
      'Google Client ID is missing. Please add GOOGLE_CLIENT_ID in your .env file.'
    );
  }

  if (typeof onStageChange === 'function') onStageChange('opening');
  const google = await loadGoogleScript();
  if (!google?.accounts?.oauth2) {
    throw new Error('Google Identity Services SDK failed to load. Please check your connection or ad-blocker.');
  }

  return new Promise((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      clearTimeout(timeoutId);
    };

    const safeResolve = (val) => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve(val);
      }
    };

    const safeReject = (err) => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(err);
      }
    };

    // Safety timeout: 60 seconds max
    const timeoutId = setTimeout(() => {
      if (!settled) {
        safeReject(new Error('Google sign-in timed out. Please try again.'));
      }
    }, 60000);

    try {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'email profile openid',
        callback: async (tokenResponse) => {
          if (tokenResponse.error) {
            console.error('[Google OAuth Error]:', tokenResponse.error, tokenResponse.error_description || '');
            const classified = classifyGisError({
              type: tokenResponse.error,
              message: tokenResponse.error_description || tokenResponse.error,
            });
            return safeReject(new Error(classified));
          }

          if (typeof onStageChange === 'function') onStageChange('fetching');

          try {
            // Fetch verified user profile directly from Google with 6s timeout
            const controller = new AbortController();
            const fetchTimeout = setTimeout(() => controller.abort(), 6000);

            const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: {
                Authorization: `Bearer ${tokenResponse.access_token}`,
              },
              signal: controller.signal,
            }).finally(() => clearTimeout(fetchTimeout));

            if (!userInfoRes.ok) {
              return safeReject(new Error('Failed to fetch user profile from Google.'));
            }

            const profile = await userInfoRes.json();
            if (typeof onStageChange === 'function') onStageChange('signing_in');

            safeResolve({
              email: profile.email,
              name: profile.name || profile.given_name || profile.email.split('@')[0],
              avatar: profile.picture || '🎓',
              googleId: profile.sub,
              accessToken: tokenResponse.access_token,
            });
          } catch (fetchErr) {
            if (fetchErr.name === 'AbortError') {
              safeReject(new Error('Network to Google userinfo timed out. Please try again.'));
            } else {
              safeReject(fetchErr);
            }
          }
        },
        error_callback: (err) => {
          console.error('[Google GIS Error Callback]:', {
            type: err?.type || '',
            message: err?.message || '',
          });
          safeReject(new Error(classifyGisError(err)));
        },
      });

      client.requestAccessToken({ prompt: 'select_account' });
    } catch (err) {
      safeReject(err);
    }
  });
}
