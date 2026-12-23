import React, { useEffect, useRef, useState } from 'react';
import { pdfDeliveryUrl, proxiedPdfUrl } from '../utils/pdf-url';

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
      script.src = '/vendor/embedpdf/embedpdf.js';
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
        console.warn('[EmbedPDF] Failed to load WASM script:', err);
        embedPdfScriptPromise = null;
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
  onReady,
  onError,
  initialPage = 1,
  onPageChange,
}) {
  const [isScriptReady, setIsScriptReady] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [docError, setDocError] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [fallbackTarget, setFallbackTarget] = useState(null);
  const elementRef = useRef(null);
  const initialPageRef = useRef(initialPage);
  const onPageChangeRef = useRef(onPageChange);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  onPageChangeRef.current = onPageChange;
  onReadyRef.current = onReady;
  onErrorRef.current = onError;

  // 1. Load R2 files directly when the bucket allows it; otherwise use the streaming proxy.
  const targetPdfUrl = cloudUrl || url;
  const directSource = targetPdfUrl ? pdfDeliveryUrl(targetPdfUrl) : null;
  const proxySource = targetPdfUrl ? proxiedPdfUrl(targetPdfUrl) : null;
  const usingDirect = Boolean(directSource && directSource !== proxySource && fallbackTarget !== targetPdfUrl);
  const activePdfSource = usingDirect ? directSource : proxySource;
  const fallbackRef = useRef(null);
  fallbackRef.current = usingDirect ? () => setFallbackTarget(targetPdfUrl) : null;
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

  // 3. Attach properties and event listeners to the custom element.
  // The viewer opens the PDF itself, so there is no separate preflight request.
  useEffect(() => {
    const el = elementRef.current;
    if (!activePdfSource) {
      setDocError('No PDF document URL is configured for this resource.');
      return undefined;
    }
    if (!el || !isScriptReady) return undefined;

    let stopWatch = null;
    let restored = false;
    let lastPage = 0;
    setDocError(null);

    const attach = (viewer) => {
      if (!viewer || stopWatch) return;
      if (onReadyRef.current) onReadyRef.current(viewer);
      try {
        stopWatch = viewer.watch(
          () => {
            const doc = viewer.documents?.getActive?.();
            const stage = viewer.tryGet?.('stage');
            return {
              status: doc?.status || '',
              error: doc?.error?.message || '',
              page: stage ? stage.getCurrentPageIndex() + 1 : 0,
              total: stage ? stage.getPageCount() : 0,
            };
          },
          (state) => {
            if (state.status === 'error') {
              if (fallbackRef.current) {
                fallbackRef.current();
                return;
              }
              const message = state.error || 'The document could not be loaded.';
              setDocError(message);
              if (onErrorRef.current) onErrorRef.current(new Error(message));
              return;
            }
            if (!state.total || !state.page) return;
            const stage = viewer.tryGet?.('stage');
            if (!restored && stage) {
              restored = true;
              const wanted = Math.min(Math.max(Number(initialPageRef.current) || 1, 1), state.total);
              if (wanted > 1 && state.page !== wanted) {
                try {
                  stage.goToPage(wanted - 1);
                  lastPage = wanted;
                  if (onPageChangeRef.current) onPageChangeRef.current(wanted, state.total);
                  return;
                } catch {}
              }
            }
            if (state.page !== lastPage) {
              lastPage = state.page;
              if (onPageChangeRef.current) onPageChangeRef.current(state.page, state.total);
            }
          },
          {
            immediate: true,
            isEqual: (a, b) => a.status === b.status && a.page === b.page && a.total === b.total,
          }
        );
      } catch (err) {
        console.warn('[EmbedPDF] Could not watch viewer:', err);
      }
    };

    try {
      el.src = activePdfSource;

      const handleReady = (e) => attach(el.viewer || e.detail);
      const handleError = () => {
        if (fallbackRef.current) fallbackRef.current();
      };
      el.addEventListener('epdf:ready', handleReady);
      el.addEventListener('error', handleError);
      if (el.viewer) attach(el.viewer);
      return () => {
        el.removeEventListener('epdf:ready', handleReady);
        el.removeEventListener('error', handleError);
        if (typeof stopWatch === 'function') stopWatch();
      };
    } catch (err) {
      console.warn('[EmbedPDF] Config error:', err);
      if (fallbackRef.current) fallbackRef.current();
      return undefined;
    }
  }, [isScriptReady, activePdfSource, retryNonce]);

  useEffect(() => {
    const el = elementRef.current;
    if (el && isScriptReady) el.theme = theme;
  }, [isScriptReady, theme, retryNonce]);

  // Fallback state if CDN script or PDF fetch fails
  if (loadError || docError) {
    const isScriptError = Boolean(loadError);
    return (
      <div className="u-0917f8d">
        <div className="u-bbd3d6b">
          <div className="u-0cefb9d" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <p className="u-31e2b73">
            {isScriptError ? 'EmbedPDF WebAssembly engine could not be loaded' : 'Unable to open PDF inside viewer'}
          </p>
          <p className="u-7a4901d">
            {isScriptError
              ? 'The reading engine could not be loaded. Check your connection and try again.'
              : docError}
          </p>
          <div className="u-6408761">
            {!isScriptError && (
              <button
                type="button"
                onClick={() => setRetryNonce((n) => n + 1)}
                className="detail-button-secondary">
                Try Again
              </button>
            )}
            {fallbackExternalUrl && (
              <a
                href={fallbackExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="detail-button detail-primary-cta u-80d654f">
                Open Official Source ↗
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Loading skeleton state
  if (!isScriptReady) {
    return (
      <div className="u-b12a16d">
        <div className="u-d0d0088" />
        <p className="u-d3ce0e2">
          {!isScriptReady ? 'Initializing EmbedPDF Engine…' : 'Loading PDF Document…'}
        </p>
        <span className="u-7fc448e">
          {title || 'Loading document'}
        </span>
      </div>
    );
  }

  return (
    <embedpdf-viewer
      key={retryNonce}
      ref={elementRef}
      src={activePdfSource}
      theme={theme}
      class={`${className} embedpdf-host`}
    />
  );
}

export default EmbedPdfViewer;
