'use client';

import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from '../utils/routerCompat';
import { items, hasAccessiblePdf } from '../data/openItems';
import { EmbedPdfViewer } from './EmbedPdfViewer';
import { getChapterPdfUrls, proxyUrl } from '../utils/pdfHelpers';
import { useAuth } from '../context/AuthContext';
import { triggerAuthPrompt } from '../utils/authPrompt';

export { getChapterPdfUrls };

/** Self-contained direct Cloudflare R2 download button with CORS streaming proxy */
export function DownloadPDFButton({ url, cloudUrl, filename, label, className = 'pdf-btn' }) {
  const [phase, setPhase] = useState('idle');

  const handleDownload = async (e) => {
    e.preventDefault();
    if (phase === 'fetching') return;
    setPhase('fetching');

    try {
      const rawTarget = cloudUrl || url;
      const target = proxyUrl(rawTarget);
      const res = await fetch(target);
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

export function PDFReader({ saved = [], toggle = () => { } }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isLoggedIn, user } = useAuth();
  const normalizedId = id ? id.trim().replace(/\s+/g, '-') : '';
  const b = items.find((x) => x.id === id || x.id === normalizedId);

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

  const [activeChapIdx, setActiveChapIdx] = useState(0);
  const [readerTheme, setReaderTheme] = useState('light');
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [isChapterDrawerOpen, setIsChapterDrawerOpen] = useState(false);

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

  // Track recently opened books, reading progress & daily study streak
  useEffect(() => {
    if (!b) return;
    try {
      const prev = JSON.parse(localStorage.getItem('eduvault-recent') || '[]');
      const updated = [b.id, ...prev.filter((x) => x !== b.id)].slice(0, 6);
      localStorage.setItem('eduvault-recent', JSON.stringify(updated));

      const chaps = getChapterPdfUrls(b);
      const total = Math.max(chaps.length, 1);
      const activeCh = chaps[activeChapIdx] ?? chaps[0];
      const computedPct = total === 1
        ? 25
        : Math.max(10, Math.min(100, Math.round(((activeChapIdx + 1) / total) * 100)));

      const progressMap = JSON.parse(localStorage.getItem('eduvault-progress') || '{}');
      const prevPct = Number(progressMap[b.id]?.percentage || 0);
      const percentage = Math.max(prevPct, computedPct);
      progressMap[b.id] = {
        page: activeChapIdx + 1,
        totalPages: total,
        percentage,
        chapterName: activeCh?.name || '',
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem('eduvault-progress', JSON.stringify(progressMap));

      // Record daily study activity (5 min per unique book/chapter/day open)
      const dayKey = new Date().toISOString().slice(0, 10);
      const studyLog = JSON.parse(localStorage.getItem('eduvault-study-log') || '{}');
      const dayEntry = studyLog[dayKey] || { minutes: 0, seen: [] };
      const visitKey = `${b.id}:${activeChapIdx}`;
      if (!Array.isArray(dayEntry.seen)) dayEntry.seen = [];
      if (!dayEntry.seen.includes(visitKey)) {
        dayEntry.seen.push(visitKey);
        dayEntry.minutes = Number(dayEntry.minutes || 0) + 5;
        studyLog[dayKey] = dayEntry;
        localStorage.setItem('eduvault-study-log', JSON.stringify(studyLog));
      }

      if (isLoggedIn && user?.email) {
        fetch('/api/pdf/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: user.email,
            bookId: b.id,
            page: activeChapIdx + 1,
            totalPages: total,
            percentage,
          }),
        }).catch(() => { });
      }
    } catch (_) { }
  }, [b?.id, activeChapIdx, isLoggedIn, user?.email]);

  if (!b) {
    return (
      <section className="page empty" style={{ padding: '60px 20px', textAlign: 'center' }}>
        <h2>Book Not Found</h2>
        <p style={{ color: 'var(--muted)', marginTop: '8px' }}>
          The requested textbook could not be found in EduVault library archive.
        </p>
        <Link to="/library" className="pdf-btn" style={{ marginTop: '16px', display: 'inline-block' }}>
          ← Back to Library
        </Link>
      </section>
    );
  }

  if (!hasAccessiblePdf(b)) {
    return (
      <section className="page empty" style={{ padding: '60px 20px', textAlign: 'center', maxWidth: '560px', margin: '0 auto' }}>
        <p className="eyebrow" style={{ justifyContent: 'center' }}>{b.source} · {b.type || 'External Resource'}</p>
        <h2 style={{ marginTop: '8px' }}>{b.title}</h2>
        <p style={{ color: 'var(--muted)', marginTop: '10px', lineHeight: 1.6 }}>
          This resource is hosted as an interactive web portal or external course page rather than a standalone PDF file.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center', marginTop: '24px' }}>
          <Link to={'/go/' + b.id} className="detail-button detail-primary-cta">
            Open Official Resource ↗
          </Link>
          <Link to={'/resource/' + b.id} className="detail-button-secondary">
            View Resource Details
          </Link>
        </div>
      </section>
    );
  }

  const chapterPdfs = getChapterPdfUrls(b);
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

  const handlePrevChapter = () => {
    if (activeChapIdx > 0) setActiveChapIdx(activeChapIdx - 1);
  };

  const handleNextChapter = () => {
    if (activeChapIdx < chapterPdfs.length - 1) setActiveChapIdx(activeChapIdx + 1);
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
                <span className="reader-zoom-text" style={{ fontSize: '11px', fontWeight: 700, padding: '0 8px', whiteSpace: 'nowrap' }}>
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
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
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
            className={`mobile-save-toggle-btn ${isSaved ? 'is-saved' : ''}`}
            onClick={handleSaveBook}
            title={isSaved ? 'In My Library' : 'Save Book'}
            aria-label={isSaved ? 'Book is saved in library' : 'Save book to library'}
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              border: `1px solid ${isSaved ? 'var(--p)' : 'var(--line)'}`,
              background: isSaved ? 'var(--p)' : 'var(--card)',
              color: isSaved ? 'var(--on-primary)' : 'var(--muted)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
              padding: 0,
              transition: 'all 0.15s ease',
            }}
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
              onClick={() => setActiveChapIdx(idx)}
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
          />
        </div>

        {/* Desktop Chapter Sidebar */}
        {!isMobile && (
          <div className="reader-sidebar">
            <div className="reader-sidebar-title">
              <span>CHAPTERS</span>
              <span className="sidebar-count-badge">{totalRealChapters} Chapters</span>
            </div>

            <div className="chapter-list-scroll" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '5px', padding: '10px' }}>
              {chapterPdfs.map((ch, idx) => (
                <div
                  key={ch.id}
                  className={`chapter-nav-item ${activeChapIdx === idx ? 'active' : ''}`}
                  onClick={() => setActiveChapIdx(idx)}
                >
                  <span className="chapter-nav-name">{ch.name}</span>
                  <span className="chapter-badge">PDF</span>
                </div>
              ))}
            </div>

            {/* Sidebar Quick Action Buttons (Download, Save) */}
            <div className="sidebar-actions-panel" style={{ marginTop: 'auto', padding: '10px', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <DownloadPDFButton
                url={activeChapter.pdfUrl}
                cloudUrl={activeChapter.cloudUrl}
                filename={`${b.title} - ${activeChapter.name}.pdf`}
              />

              <button
                className={`sidebar-btn-save ${isSaved ? 'saved' : ''}`}
                onClick={handleSaveBook}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: isSaved ? '1px solid var(--p)' : '1px solid var(--line)',
                  background: isSaved ? 'var(--p)' : 'var(--card)',
                  color: isSaved ? 'var(--on-primary)' : 'var(--ink2)',
                  transition: 'all 0.2s ease',
                }}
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
                      setActiveChapIdx(idx);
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
            <div className="mobile-sheet-actions" style={{ padding: '14px 16px', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: '10px', background: 'var(--surface-subtle)' }}>
              <DownloadPDFButton
                url={activeChapter.pdfUrl}
                cloudUrl={activeChapter.cloudUrl}
                filename={`${b.title} - ${activeChapter.name}.pdf`}
              />
              <button
                type="button"
                className={`sidebar-btn-save ${isSaved ? 'saved' : ''}`}
                onClick={handleSaveBook}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: isSaved ? '1px solid var(--p)' : '1px solid var(--line)',
                  background: isSaved ? 'var(--p)' : 'var(--card)',
                  color: isSaved ? 'var(--on-primary)' : 'var(--ink2)',
                  transition: 'all 0.2s ease',
                  minHeight: '42px',
                }}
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
