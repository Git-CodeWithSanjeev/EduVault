import React, { useEffect, useRef, useState } from 'react';
import { proxyUrl } from '../utils/pdfHelpers';

/**
 * Global dynamic loader for EmbedPDF Web Component
 * Based on https://github.com/embedpdf/embed-pdf-viewer
 * Registers the <embedpdf-viewer> custom element with PDFium WASM engine.
 */
let embedPdfScriptPromise = null;

export function loadEmbedPdfScript() {
  if (typeof window === 'undefined') return Promise.resolve();

  // If already registered in customElements registry
  if (window.customElements && window.customElements.get('embedpdf-viewer')) {
    return Promise.resolve();
  }

  if (!embedPdfScriptPromise) {
    embedPdfScriptPromise = new Promise((resolve, reject) => {
      // Check if tag already exists in DOM
      const existing = document.querySelector('script[data-embedpdf-loader]');
      if (existing) {
        let attempts = 0;
        const interval = setInterval(() => {
          attempts++;
          if (window.customElements && window.customElements.get('embedpdf-viewer')) {
            clearInterval(interval);
            resolve();
          } else if (attempts > 100) {
            clearInterval(interval);
            resolve(); // proceed anyway
          }
        }, 50);
        return;
      }

      const script = document.createElement('script');
      script.type = 'module';
      script.src = 'https://cdn.jsdelivr.net/npm/@embedpdf/viewer@3/dist/embedpdf.js';
      script.setAttribute('data-embedpdf-loader', 'true');

      script.onload = () => {
        let attempts = 0;
        const interval = setInterval(() => {
          attempts++;
          if (window.customElements && window.customElements.get('embedpdf-viewer')) {
            clearInterval(interval);
            resolve();
          } else if (attempts > 60) {
            clearInterval(interval);
            resolve();
          }
        }, 50);
      };

      script.onerror = (err) => {
        console.warn('[EmbedPDF] Failed to load WASM script from CDN:', err);
        reject(err);
      };

      document.head.appendChild(script);
    });
  }

  return embedPdfScriptPromise;
}

/**
 * Modern EmbedPDF Viewer Component
 * Features:
 *  - High-performance PDFium WebAssembly rendering engine
 *  - Thumbnail drawer & navigation sidebar
 *  - In-document full text search with highlighting
 *  - Text selection, highlight, underline, annotations & comments
 *  - Zoom, fit-width, fit-page, and rotation
 *  - Print & direct download
 *  - Theme switching (light / dark)
 */
export function EmbedPdfViewer({
  url,
  cloudUrl,
  officialUrl,
  title,
  theme = 'light',
  className = 'embedpdf-container',
  style = { width: '100%', height: '100%', minHeight: '600px', display: 'block' },
  onReady,
  onError,
}) {
  const [isScriptReady, setIsScriptReady] = useState(false);
  const [isPdfVerified, setIsPdfVerified] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [docError, setDocError] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const elementRef = useRef(null);

  // 1. Resolve proxy URL with CORS headers enabled
  const targetPdfUrl = cloudUrl || url;
  const activePdfSource = targetPdfUrl ? proxyUrl(targetPdfUrl) : null;
  const fallbackExternalUrl = officialUrl || targetPdfUrl;

  // 2. Load EmbedPDF script asynchronously
  useEffect(() => {
    let isMounted = true;

    loadEmbedPdfScript()
      .then(() => {
        if (isMounted) setIsScriptReady(true);
      })
      .catch((err) => {
        if (isMounted) {
          setLoadError(err);
          if (onError) onError(err);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [onError]);

  // 3. Pre-verify PDF stream through proxy (warms server cache & catches 403/502 cleanly)
  useEffect(() => {
    if (!activePdfSource) {
      setDocError('No PDF document URL is configured for this resource.');
      setIsPdfVerified(false);
      return;
    }

    const controller = new AbortController();
    let isMounted = true;
    setDocError(null);
    setIsPdfVerified(false);

    fetch(activePdfSource, {
      headers: { Range: 'bytes=0-15' },
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          let detail = `Server returned HTTP ${res.status}`;
          try {
            const data = await res.json();
            if (data?.details || data?.error) detail = data.details || data.error;
          } catch { }
          throw new Error(detail);
        }
        if (isMounted) setIsPdfVerified(true);
      })
      .catch((err) => {
        if (err.name === 'AbortError' || !isMounted) return;
        setDocError(err.message || 'The document could not be loaded.');
        if (onError) onError(err);
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [activePdfSource, retryNonce, onError]);

  // 4. Attach properties and event listeners to the custom element
  useEffect(() => {
    const el = elementRef.current;
    if (!el || !isScriptReady || !isPdfVerified || !activePdfSource) return;

    try {
      // Set properties on the custom element
      el.src = activePdfSource;
      el.theme = theme;

      const handleReady = (e) => {
        if (onReady) onReady(el.viewer || e.detail);
      };

      el.addEventListener('epdf:ready', handleReady);
      return () => {
        el.removeEventListener('epdf:ready', handleReady);
      };
    } catch (err) {
      console.warn('[EmbedPDF] Config error:', err);
    }
  }, [isScriptReady, isPdfVerified, activePdfSource, theme, onReady]);

  // Fallback state if CDN script or PDF fetch fails
  if (loadError || docError) {
    const isScriptError = Boolean(loadError);
    return (
      <div style={{
        width: '100%',
        height: '100%',
        minHeight: '520px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background: 'var(--surface-subtle)',
      }}>
        <div style={{
          maxWidth: '460px',
          width: '100%',
          padding: '32px',
          textAlign: 'center',
          background: 'var(--card)',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--line)',
          boxShadow: 'var(--shadow-sm)',
        }}>
          <div style={{ display: 'inline-flex', color: 'var(--warning)', marginBottom: '12px' }} aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <p style={{ fontWeight: 700, fontSize: '16px', color: 'var(--ink)', marginBottom: '8px' }}>
            {isScriptError ? 'EmbedPDF WebAssembly engine could not be loaded' : 'Unable to open PDF inside viewer'}
          </p>
          <p style={{ fontSize: '13px', color: 'var(--muted)', marginBottom: '20px', lineHeight: 1.55 }}>
            {isScriptError
              ? 'Your network connection may be blocking the external engine script.'
              : docError}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center' }}>
            {!isScriptError && (
              <button
                type="button"
                onClick={() => setRetryNonce((n) => n + 1)}
                className="detail-button-secondary"
              >
                Try Again
              </button>
            )}
            {fallbackExternalUrl && (
              <a
                href={fallbackExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="detail-button detail-primary-cta"
                style={{ textDecoration: 'none' }}
              >
                Open Official Source ↗
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Loading skeleton state
  if (!isScriptReady || !isPdfVerified) {
    return (
      <div style={{
        width: '100%',
        height: '100%',
        minHeight: '560px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--surface-subtle)',
        gap: '16px',
      }}>
        <div style={{
          width: '42px',
          height: '42px',
          border: '3px solid var(--line)',
          borderTopColor: 'var(--accent)',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite',
        }} />
        <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink2)' }}>
          {!isScriptReady ? 'Initializing EmbedPDF Engine…' : 'Loading PDF Document…'}
        </p>
        <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
          {title || 'Loading document'}
        </span>
      </div>
    );
  }

  return (
    <embedpdf-viewer
      ref={elementRef}
      src={activePdfSource}
      theme={theme}
      class={className}
      style={style}
    />
  );
}

export default EmbedPdfViewer;
