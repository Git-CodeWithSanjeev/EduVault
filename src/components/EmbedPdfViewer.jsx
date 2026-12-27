import React, { useEffect, useRef, useState } from 'react';
import { pdfDeliveryUrl, probePdfMeta, proxiedPdfUrl } from '../utils/pdf-url';

function nativePdfSrc(url, page) {
  if (!url) return '';
  const base = String(url).split('#')[0];
  return `${base}#page=${Math.max(1, Number(page) || 1)}`;
}

function parsePdfPageCount(bytes) {
  const text = new TextDecoder('latin1').decode(bytes);
  const typed = [...text.matchAll(/\/Type\s*\/Pages[\s\S]{0,180}?\/Count\s+(\d+)/g)]
    .map((match) => Number(match[1]))
    .filter((count) => Number.isInteger(count) && count > 0 && count < 20000);
  if (typed.length) return Math.max(...typed);
  const loose = [...text.matchAll(/\/Count\s+(\d+)/g)]
    .map((match) => Number(match[1]))
    .filter((count) => Number.isInteger(count) && count > 0 && count < 20000);
  return loose.length ? Math.max(...loose) : 0;
}

async function probePdfPageCount(url) {
  const meta = await probePdfMeta(url);
  const size = meta.length;
  if (!meta.ok || !size) return 0;
  const spans = [[Math.max(0, size - 196608), size - 1]];
  if (size > 196608) spans.push([0, Math.min(size, 65536) - 1]);
  let best = 0;
  for (const [start, end] of spans) {
    const res = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } });
    if (!res.ok && res.status !== 206) continue;
    const count = parsePdfPageCount(new Uint8Array(await res.arrayBuffer()));
    if (count > best) best = count;
  }
  return best;
}

/**
 * Global dynamic loader for EmbedPDF Web Component
 * Based on https://github.com/embedpdf/embed-pdf-viewer
 * Registers the <embedpdf-viewer> custom element with PDFium WASM engine.
 */
let embedPdfScriptPromise = null;

function embedPdfScriptSources() {
  const remoteBase = String(process.env.NEXT_PUBLIC_R2_PUBLIC_URL || '').replace(/\/+$/, '');
  const sources = [];
  if (remoteBase) sources.push(`${remoteBase}/vendor/embedpdf/embedpdf.js`);
  sources.push('/vendor/embedpdf/embedpdf.js');
  return sources;
}

function waitForEmbedPdfElement() {
  return new Promise((resolve) => {
    let attempts = 0;
    const interval = setInterval(() => {
      attempts++;
      if (window.customElements && window.customElements.get('embedpdf-viewer')) {
        clearInterval(interval);
        resolve();
      } else if (attempts > 100) {
        clearInterval(interval);
        resolve();
      }
    }, 50);
  });
}

function loadEmbedPdfFrom(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = src;
    script.setAttribute('data-embedpdf-loader', 'true');
    if (/^https?:/i.test(src)) script.crossOrigin = 'anonymous';
    script.onload = () => waitForEmbedPdfElement().then(resolve);
    script.onerror = (err) => {
      script.remove();
      reject(err);
    };
    document.head.appendChild(script);
  });
}

export function loadEmbedPdfScript() {
  if (typeof window === 'undefined') return Promise.resolve();

  // If already registered in customElements registry
  if (window.customElements && window.customElements.get('embedpdf-viewer')) {
    return Promise.resolve();
  }

  if (!embedPdfScriptPromise) {
    embedPdfScriptPromise = (async () => {
      const existing = document.querySelector('script[data-embedpdf-loader]');
      if (existing) {
        await waitForEmbedPdfElement();
        return;
      }

      const sources = embedPdfScriptSources();
      let lastError = null;
      for (const src of sources) {
        try {
          await loadEmbedPdfFrom(src);
          return;
        } catch (err) {
          lastError = err;
          console.warn('[EmbedPDF] Failed to load viewer script from', src);
        }
      }
      embedPdfScriptPromise = null;
      throw lastError || new Error('EmbedPDF script could not be loaded');
    })();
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
const LARGE_PDF_BYTES = 20 * 1024 * 1024;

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
  const [useNativeViewer, setUseNativeViewer] = useState(false);
  const [sizeChecked, setSizeChecked] = useState(false);
  const [nativePage, setNativePage] = useState(() => Math.max(1, Number(initialPage) || 1));
  const [nativeTotal, setNativeTotal] = useState(0);
  const [nativePageInput, setNativePageInput] = useState(() => String(Math.max(1, Number(initialPage) || 1)));
  const [isMobileBrowser, setIsMobileBrowser] = useState(false);

  useEffect(() => {
    const detectMobile = () => {
      const narrow = window.innerWidth < 768;
      const ua = navigator.userAgent || '';
      setIsMobileBrowser(narrow || /Android|iPhone|iPad|iPod|Mobile/i.test(ua));
    };
    detectMobile();
    window.addEventListener('resize', detectMobile);
    return () => window.removeEventListener('resize', detectMobile);
  }, []);
  const elementRef = useRef(null);
  const initialPageRef = useRef(initialPage);
  const onPageChangeRef = useRef(onPageChange);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  const userNavigatedRef = useRef(false);
  const applyingHydratedPageRef = useRef(false);
  const expectedPageRef = useRef(Math.max(1, Number(initialPage) || 1));
  const viewerRef = useRef(null);
  onPageChangeRef.current = onPageChange;
  onReadyRef.current = onReady;
  onErrorRef.current = onError;
  initialPageRef.current = initialPage;

  // 1. Load R2 or OpenStax files directly when the origin allows it; otherwise use the streaming proxy.
  const targetPdfUrl = cloudUrl || url;
  const directSource = targetPdfUrl ? pdfDeliveryUrl(targetPdfUrl) : null;
  const proxySource = targetPdfUrl ? proxiedPdfUrl(targetPdfUrl) : null;
  const usingDirect = Boolean(directSource && directSource !== proxySource && fallbackTarget !== targetPdfUrl);
  const activePdfSource = usingDirect ? directSource : proxySource;
  const fallbackRef = useRef(null);
  fallbackRef.current = usingDirect ? () => setFallbackTarget(targetPdfUrl) : null;
  const fallbackExternalUrl = officialUrl || targetPdfUrl;

  // Large PDFs use the browser viewer so the first page can paint from Range requests.
  useEffect(() => {
    let cancelled = false;
    setSizeChecked(false);
    setUseNativeViewer(false);
    if (!activePdfSource) {
      setSizeChecked(true);
      return undefined;
    }

    probePdfMeta(activePdfSource)
      .then(async (meta) => {
        if (cancelled) return;
        const native = Boolean(meta.ok && meta.length > LARGE_PDF_BYTES && meta.rangeSupported);
        setUseNativeViewer(native);
        if (native) {
          const startPage = Math.max(1, Number(initialPageRef.current) || 1);
          setNativePage(startPage);
          setNativePageInput(String(startPage));
          try {
            const total = await probePdfPageCount(activePdfSource);
            if (!cancelled) setNativeTotal(total);
          } catch {
            if (!cancelled) setNativeTotal(0);
          }
        }
        if (!cancelled) setSizeChecked(true);
      })
      .catch(() => {
        if (!cancelled) {
          setUseNativeViewer(false);
          setSizeChecked(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activePdfSource, retryNonce]);

  useEffect(() => {
    userNavigatedRef.current = false;
  }, [activePdfSource, retryNonce]);

  useEffect(() => {
    if (userNavigatedRef.current) return undefined;
    const wanted = Math.max(1, Number(initialPage) || 1);
    expectedPageRef.current = wanted;
    if (useNativeViewer) {
      setNativePage(wanted);
      setNativePageInput(String(wanted));
      return undefined;
    }
    const viewer = viewerRef.current || elementRef.current?.viewer;
    const stage = viewer?.tryGet?.('stage');
    if (!stage) return undefined;
    const total = stage.getPageCount?.() || 0;
    const current = (stage.getCurrentPageIndex?.() ?? 0) + 1;
    const target = total > 0 ? Math.min(wanted, total) : wanted;
    expectedPageRef.current = target;
    if (target === current) return undefined;
    applyingHydratedPageRef.current = true;
    try {
      stage.goToPage(target - 1);
      if (onPageChangeRef.current) onPageChangeRef.current(target, total);
    } catch {}
    applyingHydratedPageRef.current = false;
    return undefined;
  }, [initialPage, useNativeViewer, sizeChecked, isScriptReady]);

  // 2. Load EmbedPDF script asynchronously
  useEffect(() => {
    if (!sizeChecked || useNativeViewer) return undefined;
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
  }, [onError, sizeChecked, useNativeViewer]);

  // 3. Attach properties and event listeners to the custom element.
  // The viewer opens the PDF itself, so there is no separate preflight request.
  useEffect(() => {
    const el = elementRef.current;
    if (!activePdfSource) {
      setDocError('No PDF document URL is configured for this resource.');
      return undefined;
    }
    if (useNativeViewer || !sizeChecked) return undefined;
    if (!el || !isScriptReady) return undefined;

    let stopWatch = null;
    let restored = false;
    let lastPage = 0;
    setDocError(null);

    const attach = (viewer) => {
      if (!viewer || stopWatch) return;
      viewerRef.current = viewer;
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
              expectedPageRef.current = wanted;
              if (wanted > 1 && state.page !== wanted) {
                try {
                  applyingHydratedPageRef.current = true;
                  stage.goToPage(wanted - 1);
                  lastPage = wanted;
                  if (onPageChangeRef.current) onPageChangeRef.current(wanted, state.total);
                  applyingHydratedPageRef.current = false;
                  return;
                } catch {
                  applyingHydratedPageRef.current = false;
                }
              }
            }
            if (state.page !== lastPage) {
              if (
                restored &&
                !applyingHydratedPageRef.current &&
                state.page !== expectedPageRef.current
              ) {
                userNavigatedRef.current = true;
              }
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
        viewerRef.current = null;
      };
    } catch (err) {
      console.warn('[EmbedPDF] Config error:', err);
      if (fallbackRef.current) fallbackRef.current();
      return undefined;
    }
  }, [isScriptReady, activePdfSource, retryNonce, useNativeViewer, sizeChecked]);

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

  const goNativePage = (nextPage) => {
    const maxPage = nativeTotal > 0 ? nativeTotal : Number.POSITIVE_INFINITY;
    const safePage = Math.min(Math.max(1, Number(nextPage) || 1), maxPage);
    userNavigatedRef.current = true;
    setNativePage(safePage);
    setNativePageInput(String(safePage));
    if (onPageChangeRef.current) onPageChangeRef.current(safePage, nativeTotal || 0);
  };

  if (useNativeViewer && activePdfSource) {
    return (
      <div className="native-pdf-shell">
        <div className="native-pdf-toolbar" role="toolbar" aria-label="PDF page controls">
          <button type="button" onClick={() => goNativePage(nativePage - 1)} disabled={nativePage <= 1}>
            Previous
          </button>
          <label>
            Page
            <input
              type="number"
              min="1"
              max={nativeTotal || undefined}
              value={nativePageInput}
              onChange={(event) => setNativePageInput(event.target.value)}
              onBlur={() => goNativePage(nativePageInput)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') goNativePage(nativePageInput);
              }}
            />
            {nativeTotal ? ` / ${nativeTotal}` : ''}
          </label>
          <button
            type="button"
            onClick={() => goNativePage(nativePage + 1)}
            disabled={nativeTotal > 0 && nativePage >= nativeTotal}
          >
            Next
          </button>
        </div>
        {isMobileBrowser && (
          <div className="native-pdf-mobile-fallback">
            <p>This large PDF may not display inside the page on some phones. Open or download it if the preview stays blank.</p>
            <div className="native-pdf-mobile-actions">
              <a href={nativePdfSrc(activePdfSource, nativePage)} target="_blank" rel="noopener noreferrer">
                Open PDF
              </a>
              <a href={activePdfSource} download>
                Download PDF
              </a>
            </div>
          </div>
        )}
        <iframe
          key={`${retryNonce}-${nativePage}`}
          title={title || 'PDF document'}
          src={nativePdfSrc(activePdfSource, nativePage)}
          className={`${className} embedpdf-host native-pdf-frame`}
          onLoad={() => {
            if (onReadyRef.current) onReadyRef.current(null);
            if (onPageChangeRef.current) onPageChangeRef.current(nativePage, nativeTotal || 0);
          }}
        />
      </div>
    );
  }

  // Loading skeleton state
  if (!sizeChecked || !isScriptReady) {
    return (
      <div className="u-b12a16d">
        <div className="u-d0d0088" />
        <p className="u-d3ce0e2">
          {!sizeChecked ? 'Checking document…' : 'Initializing EmbedPDF Engine…'}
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
