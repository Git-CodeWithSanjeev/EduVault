'use client';

import '../styles/reader.css';
import '../styles/detail.css';
import '../styles/mobile.css';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from '../utils/router';
import { hasAccessiblePdf } from '../lib/catalog';
import { EmbedPdfViewer } from './EmbedPdfViewer';
import { fetchPdfResponse } from '../utils/pdf-url';
import { useAuth } from '../context/AuthContext';
import { triggerAuthPrompt } from '../utils/auth-prompt';

/** Downloads a PDF from R2 or OpenStax when allowed, otherwise through the streaming proxy. */
export function DownloadPDFButton({ url, cloudUrl, filename, label, className = 'pdf-btn' }) {
  const [phase, setPhase] = useState('idle');

  const handleDownload = async (e) => {
    e.preventDefault();
    if (phase === 'fetching') return;
    setPhase('fetching');

    try {
      const rawTarget = cloudUrl || url;
      const res = await fetchPdfResponse(rawTarget);
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename || (rawTarget ? rawTarget.split('/').pop() : 'document.pdf');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      setPhase('done');
      setTimeout(() => setPhase('idle'), 2500);
    } catch {
      setPhase('error');
      setTimeout(() => setPhase('idle'), 3000);
    }
  };

  return (
    <button onClick={handleDownload} className={className} disabled={phase === 'fetching'}>
      {phase === 'fetching' ? 'Downloading…' : phase === 'done' ? 'Downloaded!' : (label || 'Download PDF')}
    </button>
  );
}

export function PDFReader({ book = null, chapters = [], saved = [], toggle = () => { }, initialChapterId = '' }) {
  const navigate = useNavigate();
  const { isLoggedIn, user } = useAuth();
  const b = book;

  const handleSaveBook = () => {
    if (!b) return;
    if (!isLoggedIn) {
      triggerAuthPrompt({
        feature: 'Save Book to Library',
        title: 'Sign In to Save Book',
        message: 'Please sign in or create an account to save this book to your personal library and access bookmarks anywhere.',
        from: `/read/${b.id}`,
      });
      return;
    }
    if (toggle) toggle(b.id);
  };

  const handleBack = (e) => {
    e.preventDefault();
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/library');
    }
  };

  const [activeChapIdx, setActiveChapIdx] = useState(() => {
    if (!book || !Array.isArray(chapters) || chapters.length === 0) return 0;
    if (initialChapterId) {
      const wanted = String(initialChapterId).trim();
      const padded = /^\d+$/.test(wanted) ? wanted.padStart(2, '0') : wanted;
      const requested = chapters.findIndex((ch) => String(ch?.id) === wanted || String(ch?.id) === padded);
      if (requested >= 0) return requested;
    }
    try {
      const progressMap = JSON.parse(localStorage.getItem('eduvault-progress') || '{}');
      const savedPage = Number(progressMap?.[book.id]?.page);
      if (Number.isInteger(savedPage) && savedPage >= 1 && savedPage <= chapters.length) {
        return savedPage - 1;
      }
    } catch (_) {}
    // New readers start on the first real chapter rather than the prelims.
    const firstChapter = chapters.findIndex((ch) => ch && ch.id !== 'ps');
    return firstChapter > 0 ? firstChapter : 0;
  });
  const [readerTheme, setReaderTheme] = useState('light');
  const resumePageFor = (idx) => {
    if (!book) return 1;
    try {
      const progressMap = JSON.parse(localStorage.getItem('eduvault-progress') || '{}');
      const entry = progressMap?.[book.id] || {};
      const chapterId = chapters[idx]?.id || String(idx);
      const mapped = Number(entry.chapterPageMap?.[chapterId]);
      if (Number.isInteger(mapped) && mapped >= 1) return mapped;
      const pageInChapter = Number(entry.page) === idx + 1 ? Number(entry.pageInChapter) : 1;
      return Number.isInteger(pageInChapter) && pageInChapter > 1 ? pageInChapter : 1;
    } catch (_) {
      return 1;
    }
  };
  const [resumePage, setResumePage] = useState(() => resumePageFor(activeChapIdx));
  const resumeChapterRef = useRef(activeChapIdx);
  if (resumeChapterRef.current !== activeChapIdx) {
    resumeChapterRef.current = activeChapIdx;
    const nextResume = resumePageFor(activeChapIdx);
    if (nextResume !== resumePage) setResumePage(nextResume);
  }
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [isChapterDrawerOpen, setIsChapterDrawerOpen] = useState(false);
  const progressSyncTimer = useRef(null);
  const preMountLocalUpdatedAtRef = useRef(null);
  if (preMountLocalUpdatedAtRef.current === null) {
    try {
      const progressMap = typeof window !== 'undefined'
        ? JSON.parse(localStorage.getItem('eduvault-progress') || '{}')
        : {};
      preMountLocalUpdatedAtRef.current = Date.parse(progressMap?.[book?.id]?.updatedAt || 0) || 0;
    } catch (_) {
      preMountLocalUpdatedAtRef.current = 0;
    }
  }
  const remoteHydrationPendingRef = useRef((() => {
    try {
      if (typeof window === 'undefined') return false;
      const saved = JSON.parse(localStorage.getItem('eduvault_auth_user') || 'null');
      return Boolean(saved?.token);
    } catch (_) {
      return false;
    }
  })());
  const userChangedProgressRef = useRef(false);
  const [progressReady, setProgressReady] = useState(() => !remoteHydrationPendingRef.current);

  const queueProgressSync = useCallback((payload) => {
    if (!isLoggedIn || !user?.token || !payload?.bookId) return;
    if (progressSyncTimer.current) clearTimeout(progressSyncTimer.current);
    progressSyncTimer.current = setTimeout(() => {
      fetch('/api/pdf/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
        body: JSON.stringify(payload),
      }).catch(() => { });
    }, 700);
  }, [isLoggedIn, user?.token]);

  useEffect(() => () => {
    if (progressSyncTimer.current) clearTimeout(progressSyncTimer.current);
  }, []);

  useEffect(() => {
    if (!b) return undefined;
    if (!isLoggedIn || !user?.token) {
      try {
        const saved = JSON.parse(localStorage.getItem('eduvault_auth_user') || 'null');
        if (!saved?.token) {
          remoteHydrationPendingRef.current = false;
          setProgressReady(true);
        }
      } catch (_) {
        remoteHydrationPendingRef.current = false;
        setProgressReady(true);
      }
      return undefined;
    }
    remoteHydrationPendingRef.current = true;
    let cancelled = false;
    const settleHydration = () => {
      if (cancelled) return;
      remoteHydrationPendingRef.current = false;
      setProgressReady(true);
    };
    fetch(`/api/pdf/progress?bookId=${encodeURIComponent(b.id)}`, {
      headers: { Authorization: `Bearer ${user.token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const remote = data?.progress;
        if (remote) {
          try {
            const progressMap = JSON.parse(localStorage.getItem('eduvault-progress') || '{}');
            const local = progressMap[b.id] || {};
            const localTime = preMountLocalUpdatedAtRef.current || 0;
            const remoteTime = Date.parse(remote.updatedAt || 0) || 0;
            if (remoteTime >= localTime) {
              const nextPage = Number(remote.page);
              const remotePageInChapter = Number(remote.pageInChapter);
              const chapterId = Number.isInteger(nextPage) && nextPage >= 1
                ? (chapters[nextPage - 1]?.id || String(nextPage - 1))
                : null;
              const chapterPageMap = local.chapterPageMap && typeof local.chapterPageMap === 'object'
                ? { ...local.chapterPageMap }
                : {};
              if (chapterId && Number.isInteger(remotePageInChapter) && remotePageInChapter >= 1) {
                chapterPageMap[chapterId] = remotePageInChapter;
              }
              progressMap[b.id] = {
                ...local,
                ...remote,
                page: Number.isInteger(nextPage) && nextPage >= 1 ? nextPage : local.page,
                chapterPageMap,
              };
              localStorage.setItem('eduvault-progress', JSON.stringify(progressMap));
              if (!initialChapterId && Number.isInteger(nextPage) && nextPage >= 1 && nextPage <= chapters.length) {
                setActiveChapIdx(nextPage - 1);
              }
              if (Number.isInteger(remotePageInChapter) && remotePageInChapter >= 1) {
                setResumePage(remotePageInChapter);
              }
            }
          } catch (_) {}
        }
        settleHydration();
      })
      .catch(() => {
        settleHydration();
      });
    return () => {
      cancelled = true;
    };
  }, [b?.id, isLoggedIn, user?.token, chapters.length, initialChapterId]);

  useEffect(() => {
    const syncTheme = () => {
      try {
        const attr = document.documentElement.dataset.theme;
        if (attr === 'dark' || attr === 'light') {
          setReaderTheme(attr);
          return;
        }
        const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        setReaderTheme(prefersDark ? 'dark' : 'light');
      } catch {
        setReaderTheme('light');
      }
    };
    syncTheme();
    window.addEventListener('eduvault-theme-change', syncTheme);
    return () => window.removeEventListener('eduvault-theme-change', syncTheme);
  }, []);

  const handleToggleFullscreen = () => {
    const stage = document.querySelector('.reader-stage-container') || document.documentElement;
    if (!document.fullscreenElement) {
      stage.requestFullscreen().catch(() => { });
    } else {
      document.exitFullscreen().catch(() => { });
    }
  };

  // Screen resize tracking
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const persistChapterProgress = useCallback(() => {
    if (!b) return;
    if ((!progressReady || remoteHydrationPendingRef.current) && !userChangedProgressRef.current) return;
    try {
      const chaps = chapters;
      const total = Math.max(chaps.length, 1);
      const activeCh = chaps[activeChapIdx] ?? chaps[0];
      const computedPct = total === 1
        ? 25
        : Math.max(10, Math.min(100, Math.round(((activeChapIdx + 1) / total) * 100)));

      const progressMap = JSON.parse(localStorage.getItem('eduvault-progress') || '{}');
      const prevPct = Number(progressMap[b.id]?.percentage || 0);
      const percentage = Math.max(prevPct, computedPct);
      const previous = progressMap[b.id] || {};
      const chapterPagesMap = previous.chapterPageMap && typeof previous.chapterPageMap === 'object' ? previous.chapterPageMap : {};
      const sameChapter = Number(previous.page) === activeChapIdx + 1;
      const remembered = Number(chapterPagesMap[activeCh?.id]) || (sameChapter ? Number(previous.pageInChapter) : 0) || 1;
      progressMap[b.id] = {
        ...previous,
        page: activeChapIdx + 1,
        totalPages: total,
        percentage,
        chapterName: activeCh?.name || '',
        pageInChapter: remembered,
        chapterPageMap: chapterPagesMap,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem('eduvault-progress', JSON.stringify(progressMap));
      queueProgressSync({
        bookId: b.id,
        page: activeChapIdx + 1,
        totalPages: total,
        percentage,
        pageInChapter: remembered,
        chapterName: activeCh?.name || '',
      });
    } catch (_) { }
  }, [b, chapters, activeChapIdx, queueProgressSync, progressReady]);

  // Track recently opened books, reading progress & daily study streak
  useEffect(() => {
    if (!b) return;
    try {
      const prev = JSON.parse(localStorage.getItem('eduvault-recent') || '[]');
      const updated = [b.id, ...prev.filter((x) => x !== b.id)].slice(0, 6);
      localStorage.setItem('eduvault-recent', JSON.stringify(updated));
      persistChapterProgress();
    } catch (_) { }
  }, [b?.id, persistChapterProgress, progressReady]);

  // Count only the time the reader is actually visible.
  useEffect(() => {
    if (!b) return undefined;
    let lastTick = Date.now();
    const flush = () => {
      const now = Date.now();
      const elapsed = now - lastTick;
      lastTick = now;
      if (document.visibilityState !== 'visible' || elapsed <= 0) return;
      try {
        const day = new Date();
        const dayKey = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
        const studyLog = JSON.parse(localStorage.getItem('eduvault-study-log') || '{}');
        const dayEntry = studyLog[dayKey] || { minutes: 0, seen: [] };
        const seconds = Number(dayEntry.seconds || 0) + Math.min(elapsed, 60000) / 1000;
        dayEntry.seconds = seconds;
        dayEntry.minutes = Math.round((seconds / 60) * 10) / 10;
        if (!Array.isArray(dayEntry.seen)) dayEntry.seen = [];
        studyLog[dayKey] = dayEntry;
        localStorage.setItem('eduvault-study-log', JSON.stringify(studyLog));
      } catch (_) {}
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
      lastTick = Date.now();
    };
    const timer = setInterval(flush, 15000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      flush();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [b?.id]);

  const handlePageChange = useCallback((pageInChapter, chapterPages) => {
    if (!b) return;
    if ((!progressReady || remoteHydrationPendingRef.current) && !userChangedProgressRef.current) return;
    try {
      const progressMap = JSON.parse(localStorage.getItem('eduvault-progress') || '{}');
      const current = progressMap[b.id] || {};
      const chapterId = chapters[activeChapIdx]?.id || String(activeChapIdx);
      progressMap[b.id] = {
        ...current,
        page: activeChapIdx + 1,
        pageInChapter,
        chapterPages,
        chapterPageMap: { ...(current.chapterPageMap || {}), [chapterId]: pageInChapter },
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem('eduvault-progress', JSON.stringify(progressMap));
      queueProgressSync({
        bookId: b.id,
        page: activeChapIdx + 1,
        totalPages: Math.max(chapters.length, 1),
        percentage: Number(progressMap[b.id]?.percentage || 0),
        pageInChapter,
        chapterName: chapters[activeChapIdx]?.name || '',
      });
    } catch (_) {}
  }, [b, activeChapIdx, chapters, queueProgressSync, progressReady]);

  // Warm the next chapter once the current one has had time to open.
  useEffect(() => {
    const next = chapters[activeChapIdx + 1];
    const nextUrl = next && (next.cloudUrl || next.pdfUrl);
    if (!nextUrl) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const connection = navigator.connection;
      if (connection && (connection.saveData || /2g/.test(connection.effectiveType || ''))) return;
      fetchPdfResponse(nextUrl, { signal: controller.signal, priority: 'low', headers: { Range: 'bytes=0-262143' } })
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .catch(() => {});
    }, 2500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [chapters, activeChapIdx]);

  if (!b) {
    return (
      <section className="page empty u-6ede5da">
        <h2>Book Not Found</h2>
        <p className="u-e49737d">
          The requested textbook could not be found in EduVault library archive.
        </p>
        <Link to="/library" className="pdf-btn u-40c8f5b">
          ← Back to Library
        </Link>
      </section>
    );
  }

  if (!hasAccessiblePdf(b)) {
    return (
      <section className="page empty u-1978455">
        <p className="eyebrow u-03c4bb6">{b.source} · {b.type || 'External Resource'}</p>
        <h2 className="u-8a77e5a">{b.title}</h2>
        <p className="u-2ab1bb8">
          This resource is hosted as an interactive web portal or external course page rather than a standalone PDF file.
        </p>
        <div className="u-b509147">
          <Link to={'/outbound/' + b.id} className="detail-button detail-primary-cta">
            Open Official Resource ↗
          </Link>
          <Link to={'/resource/' + b.id} className="detail-button-secondary">
            View Resource Details
          </Link>
        </div>
      </section>
    );
  }

  const chapterPdfs = chapters;
  const activeChapter = chapterPdfs[activeChapIdx] ?? chapterPdfs[0];
  const isSaved = Array.isArray(saved) && saved.includes(b.id);

  // Derive real chapter metadata (excluding Prelims & Answers for chapter numbering)
  const realChapters = chapterPdfs.filter(
    (ch) => ch.id !== 'ps' && ch.id !== 'an' && ch.id !== 'full'
  );
  const totalRealChapters = realChapters.length > 0 ? realChapters.length : chapterPdfs.length;

  const getChapterInfo = (ch, idx) => {
    if (!ch) return { isSpecial: false, num: 1, label: 'Chapter 1', shortLabel: 'Ch. 1' };

    if (ch.id === 'ps' || ch.name?.toLowerCase().includes('prelim')) {
      return { isSpecial: true, type: 'prelims', label: 'Prelims & Index', shortLabel: 'Prelims' };
    }
    if (ch.id === 'an' || ch.name?.toLowerCase().includes('answer')) {
      return { isSpecial: true, type: 'answers', label: 'Answers & Solutions', shortLabel: 'Answers' };
    }
    if (ch.id === 'full') {
      return { isSpecial: true, type: 'full', label: 'Full PDF', shortLabel: 'Full Book' };
    }

    const match = ch.name ? ch.name.match(/^(\d+)\./) : null;
    let num;
    if (match) {
      num = parseInt(match[1], 10);
    } else {
      const realIdx = realChapters.findIndex((c) => c.id === ch.id);
      num = realIdx >= 0 ? realIdx + 1 : idx + 1;
    }

    return {
      isSpecial: false,
      num,
      label: `Chapter ${num}`,
      shortLabel: `Ch. ${num}`,
    };
  };

  const activeChapInfo = getChapterInfo(activeChapter, activeChapIdx);

  const getMobileChapterButtonLabel = () => {
    if (totalRealChapters <= 1) {
      return activeChapInfo.shortLabel;
    }
    if (activeChapInfo.isSpecial) {
      return activeChapInfo.shortLabel;
    }
    return `Ch. ${activeChapInfo.num} of ${totalRealChapters}`;
  };

  const selectChapter = (idx) => {
    userChangedProgressRef.current = true;
    setActiveChapIdx(idx);
  };

  const handlePrevChapter = () => {
    if (activeChapIdx > 0) selectChapter(activeChapIdx - 1);
  };

  const handleNextChapter = () => {
    if (activeChapIdx < chapterPdfs.length - 1) selectChapter(activeChapIdx + 1);
  };

  return (
    <div className={`pdf-reader-fullscreen-shell ${isMobile ? 'is-mobile-screen' : ''}`}>

      {/* ─── 1. DESKTOP READER HEADER (Desktop Only) ─── */}
      {!isMobile && (
        <header className="desktop-reader-toolbar">
          <div className="reader-toolbar-left">
            <a href="/library" onClick={handleBack} className="reader-back-btn">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Library</span>
            </a>
            <div className="reader-toolbar-divider" />
            <div className="reader-toolbar-bookinfo">
              <span className="reader-book-title" title={b.title}>{b.title}</span>
              <span className="reader-chap-badge">{activeChapter.name}</span>
            </div>
          </div>

          {/* Center Chapter Navigation */}
          <div className="reader-toolbar-center">
            {chapterPdfs.length > 1 && (
              <div className="reader-page-nav-pill">
                <button
                  type="button"
                  className="reader-tool-btn"
                  onClick={handlePrevChapter}
                  disabled={activeChapIdx <= 0}
                  title="Previous Chapter"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>
                <span className="reader-zoom-text u-ddb511f">
                  {activeChapInfo.isSpecial
                    ? activeChapInfo.label
                    : `Chapter ${activeChapInfo.num} of ${totalRealChapters}`}
                </span>
                <button
                  type="button"
                  className="reader-tool-btn"
                  onClick={handleNextChapter}
                  disabled={activeChapIdx >= chapterPdfs.length - 1}
                  title="Next Chapter"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          <div className="reader-toolbar-right">
            {/* Fullscreen Toggle */}
            <button
              type="button"
              className="reader-icon-btn"
              onClick={handleToggleFullscreen}
              title="Toggle Fullscreen"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
              </svg>
            </button>

            {/* Save Book */}
            <button
              type="button"
              className={`reader-save-btn ${isSaved ? 'saved' : ''}`}
              onClick={handleSaveBook}
              title={isSaved ? 'Saved to Library' : 'Save Book'}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </header>
      )}

      {/* ─── 2. MOBILE HEADER (Mobile Only) ─── */}
      {isMobile && (
        <div className="mobile-reader-header">
          <a href="/library" onClick={handleBack} className="mobile-back-btn">
            <svg className="u-6ee0661" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>Library</span>
          </a>

          <div className="mobile-book-info">
            <h4 title={b.title}>{b.title}</h4>
          </div>

          <button
            className="mobile-chapter-menu-btn"
            onClick={() => setIsChapterDrawerOpen(true)}
            aria-label="Open Chapters Menu"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
            <span>{getMobileChapterButtonLabel()}</span>
          </button>

          <button
            type="button"
            className={`mobile-save-toggle-btn u-7087faa ${isSaved ? 'is-saved u-save-on' : 'u-save-off-muted'}`}
            onClick={handleSaveBook}
            title={isSaved ? 'In My Library' : 'Save Book'}
            aria-label={isSaved ? 'Book is saved in library' : 'Save book to library'}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill={isSaved ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </button>
        </div>
      )}

      {/* ─── 2. MOBILE CHAPTER STRIP ─── */}
      {isMobile && chapterPdfs.length > 1 && (
        <div className="mobile-chap-pill-strip">
          {chapterPdfs.map((ch, idx) => (
            <button
              key={ch.id}
              className={`mobile-chap-pill ${activeChapIdx === idx ? 'active' : ''}`}
              onClick={() => selectChapter(idx)}
            >
              {ch.name}
            </button>
          ))}
        </div>
      )}

      {/* ─── 3. MAIN READER BODY ─── */}
      <div className="reader-body-layout">
        {/* Stage Viewport with EmbedPDF WASM Viewer */}
        <div className="reader-stage-container">
          <EmbedPdfViewer
            key={`embed-${activeChapter.pdfUrl}-${activeChapter.cloudUrl || ''}`}
            url={activeChapter.pdfUrl}
            cloudUrl={activeChapter.cloudUrl}
            officialUrl={b.url}
            title={`${b.title} - ${activeChapter.name}`}
            theme={readerTheme}
            initialPage={resumePage}
            onPageChange={handlePageChange}
          />
        </div>

        {/* Desktop Chapter Sidebar */}
        {!isMobile && (
          <div className="reader-sidebar">
            <div className="reader-sidebar-title">
              <span>CHAPTERS</span>
              <span className="sidebar-count-badge">{totalRealChapters} Chapters</span>
            </div>

            <div className="chapter-list-scroll u-8ad919d">
              {chapterPdfs.map((ch, idx) => (
                <div
                  key={ch.id}
                  className={`chapter-nav-item ${activeChapIdx === idx ? 'active' : ''}`}
                  onClick={() => selectChapter(idx)}
                >
                  <span className="chapter-nav-name">{ch.name}</span>
                  <span className="chapter-badge">PDF</span>
                </div>
              ))}
            </div>

            {/* Sidebar Quick Action Buttons (Download, Save) */}
            <div className="sidebar-actions-panel u-717aa93">
              <DownloadPDFButton
                url={activeChapter.pdfUrl}
                cloudUrl={activeChapter.cloudUrl}
                filename={`${b.title} - ${activeChapter.name}.pdf`}
              />

              <button
                className={`sidebar-btn-save ${isSaved ? 'saved' : ''} u-aad8bd1 ${(isSaved) ? 'u-a0d07c9' : 'u-028ef3f'}`}
                onClick={handleSaveBook}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill={isSaved ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
                <span>{isSaved ? 'Saved to Library' : 'Save Book'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ─── 4. MOBILE CHAPTER SHEET ─── */}
      {isMobile && isChapterDrawerOpen && (
        <div className="mobile-chapter-sheet-backdrop" onClick={() => setIsChapterDrawerOpen(false)}>
          <div className="mobile-chapter-sheet-card" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-sheet-header">
              <div className="mobile-sheet-title">
                <h3>Chapters</h3>
                <small>{totalRealChapters} Chapters Available</small>
              </div>
              <button
                className="mobile-sheet-close"
                onClick={() => setIsChapterDrawerOpen(false)}
                aria-label="Close"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="mobile-sheet-list">
              {chapterPdfs.map((ch, idx) => {
                const info = getChapterInfo(ch, idx);
                const isActive = activeChapIdx === idx;
                return (
                  <button
                    key={ch.id}
                    className={`mobile-sheet-item ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      selectChapter(idx);
                      setIsChapterDrawerOpen(false);
                    }}
                  >
                    <span>{ch.name}</span>
                    {isActive ? (
                      <span className="mobile-sheet-active-tag">Active</span>
                    ) : (
                      <span className="mobile-sheet-pdf-tag">
                        {info.isSpecial ? info.shortLabel : `Ch. ${info.num}`}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Mobile Sheet Footer Actions (Download & Save) */}
            <div className="mobile-sheet-actions u-fe48b88">
              <DownloadPDFButton
                url={activeChapter.pdfUrl}
                cloudUrl={activeChapter.cloudUrl}
                filename={`${b.title} - ${activeChapter.name}.pdf`}
              />
              <button
                type="button"
                className={`sidebar-btn-save ${isSaved ? 'saved' : ''} u-2cf21cf ${(isSaved) ? 'u-a0d07c9' : 'u-028ef3f'}`}
                onClick={handleSaveBook}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill={isSaved ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
                <span>{isSaved ? 'Saved to Library' : 'Save Book to Library'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PDFReader;
