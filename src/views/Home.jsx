'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link } from '../utils/router';
import { VideoCard } from '../components/VideoCard';
import { BookCard } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useSaved } from '../hooks/useSavedItems';
import { displayBookTitle } from '../lib/catalog';
import { triggerAuthPrompt } from '../utils/auth-prompt';

const FEATURED_VIDEO_IDS = ['class-12-physics', 'class-12-chemistry', 'fcc-computer-science'];
const FEATURED_BOOK_IDS = ['ncert-leph1', 'ncert-kech1', 'python-openstax'];
const FEATURED_SOURCES = [
  { id: 'all', label: 'All Sources' },
  { id: 'ncert', label: 'NCERT' },
  { id: 'openstax', label: 'OpenStax' },
];

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function Home({ books: items = [], videos: educationalGalleryData = [], stats = {} }) {
  const { saved, toggle } = useSaved();
  const { isLoggedIn, user } = useAuth();
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [selectedGrade, setSelectedGrade] = useState('All');
  const [featuredSource, setFeaturedSource] = useState('all'); // 'all' | 'ncert' | 'openstax'

  // Subjects configuration matching the curriculum
  const subjects = [
    { id: 'All', label: 'All Subjects' },
    { id: 'Mathematics', label: 'Mathematics' },
    { id: 'Physics', label: 'Physics' },
    { id: 'Chemistry', label: 'Chemistry' },
    { id: 'Computer Science', label: 'Computer Science' },
  ];

  // Grade levels configuration matching the curriculum
  const grades = [
    { id: 'All', label: 'All Levels' },
    { id: 'Class 10', label: 'Class 10' },
    { id: 'Class 11', label: 'Class 11' },
    { id: 'Class 12', label: 'Class 12' },
    { id: 'UG', label: 'UG' },
  ];

  // Live Reading Progress State backed by localStorage + /api/pdf/progress
  const [recentBook, setRecentBook] = useState(null);
  const [recentVideo, setRecentVideo] = useState(null);
  const [hydrated, setHydrated] = useState(false);

  // Live 7-Day Study Streak State backed by localStorage('eduvault-study-log')
  const [studyStats, setStudyStats] = useState({
    streakDays: 0,
    totalMinutes: 0,
    bars: [0, 0, 0, 0, 0, 0, 0],
  });

  const handleSaveBook = (bookId) => {
    if (!isLoggedIn) {
      triggerAuthPrompt({
        feature: 'Save to My Library',
        title: 'Sign In to Save Books',
        message: 'Please sign in or create an account to save books to your personal library and access them across all your devices.',
        from: window.location.pathname,
      });
      return;
    }
    toggle(bookId);
  };

  useEffect(() => {
    let activeBookId = null;
    setHydrated(true);
    try {
      const storedRecent = readStorage('eduvault-recent', []);
      const progressMap = readStorage('eduvault-progress', {}) || {};
      const recentVideoId = readStorage('eduvault-recent-video', null);
      const foundVideo = recentVideoId
        ? educationalGalleryData.find((v) => v.id === recentVideoId || v.videoId === recentVideoId)
        : null;
      setRecentVideo(foundVideo || null);

      const recentId = Array.isArray(storedRecent)
        ? storedRecent.find((rid) => items.some((x) => x.id === rid))
        : null;
      if (recentId) {
        activeBookId = recentId;
        const found = items.find((x) => x.id === activeBookId);
        const savedProg = progressMap[activeBookId];
        if (found) {
          setRecentBook({
            id: found.id,
            title: displayBookTitle(found),
            source: found.source || 'NCERT',
            level: found.level || (found.classNum ? `Class ${found.classNum}` : ''),
            subject: found.subject || '',
            chapter: savedProg?.chapterName || (found.subject ? `${found.subject} · Continue Reading` : 'Continue Reading'),
            progress: Number.isFinite(savedProg?.percentage) ? savedProg.percentage : 0,
          });
        }
      } else {
        setRecentBook(null);
      }

      // Compute 7-day study streak & bars from localStorage('eduvault-study-log')
      const log = JSON.parse(localStorage.getItem('eduvault-study-log') || '{}');
      const today = new Date();
      const dayBars = [];
      let totalMins = 0;
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const mins = Number(log[key]?.minutes || 0);
        totalMins += mins;
        dayBars.push(mins);
      }
      let streak = 0;
      for (let i = dayBars.length - 1; i >= 0; i--) {
        if (dayBars[i] > 0) streak += 1;
        else if (i < dayBars.length - 1) break;
      }
      setStudyStats({ streakDays: streak, totalMinutes: totalMins, bars: dayBars });
    } catch (_) { }

    // Hydrate cloud PDF progress for signed-in users
    if (isLoggedIn && user?.token && activeBookId) {
      fetch(`/api/pdf/progress?bookId=${encodeURIComponent(activeBookId)}`, {
        headers: { Authorization: `Bearer ${user.token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data?.progress) return;
          const parsed = typeof data.progress === 'string' ? JSON.parse(data.progress) : data.progress;
          if (parsed && Number.isFinite(parsed.percentage)) {
            setRecentBook((prev) =>
              prev.id === activeBookId
                ? {
                  ...prev,
                  progress: parsed.percentage,
                  chapter: parsed.chapterName || (parsed.page ? `Chapter ${parsed.page} of ${parsed.totalPages || '?'}` : prev.chapter),
                }
                : prev
            );
          }
        })
        .catch(() => { });
    }
  }, [isLoggedIn, user?.email]);

  // Featured playlists drawn from the real catalog
  const canonicalVideos = useMemo(() => {
    const picked = FEATURED_VIDEO_IDS
      .map((vid) => educationalGalleryData.find((v) => v.id === vid))
      .filter(Boolean);
    return picked.length > 0 ? picked : educationalGalleryData.slice(0, 3);
  }, [educationalGalleryData]);

  const heroVideo = recentVideo || canonicalVideos[0] || null;

  // Filtered Video Playlists (Curated 3 cards by default, real dynamic filtering when subject/grade chosen)
  const filteredVideos = useMemo(() => {
    if (selectedSubject === 'All' && selectedGrade === 'All') {
      return canonicalVideos;
    }

    const sLower = selectedSubject.toLowerCase();
    const gLower = selectedGrade.toLowerCase();
    const gradeNum = selectedGrade.replace(/\D/g, '');

    const checkSubject = (v) => {
      if (selectedSubject === 'All') return true;
      const vSub = (v.subject || v.focusArea || '').toLowerCase();
      const vTitle = (v.title || '').toLowerCase();
      if (selectedSubject === 'Mathematics') {
        return vSub.includes('math') || vTitle.includes('math') || vTitle.includes('calculus') || vTitle.includes('algebra');
      }
      if (selectedSubject === 'Computer Science') {
        return vSub.includes('tech') || vSub.includes('computer') || vTitle.includes('computer') || vTitle.includes('python') || vTitle.includes('web') || vTitle.includes('code') || vTitle.includes('cs50') || vTitle.includes('operating system');
      }
      return vSub.includes(sLower) || vTitle.includes(sLower);
    };

    const checkGrade = (v) => {
      if (selectedGrade === 'All') return true;
      const vTier = (v.tier || '').toLowerCase();
      const vLevel = String(v.level || v.classNum || '').toLowerCase();
      if (selectedGrade === 'UG') {
        return vTier.includes('ug') || vTier.includes('undergraduate') || vLevel.includes('ug') || vTier.includes('competitive');
      }
      return String(v.classNum || '') === gradeNum || vLevel === gLower || vLevel.includes(gLower);
    };

    return educationalGalleryData.filter((v) => checkSubject(v) && checkGrade(v)).slice(0, 3);
  }, [selectedSubject, selectedGrade, educationalGalleryData]);

  // Featured textbooks drawn from the real catalog
  const canonicalBooks = useMemo(() => {
    const picked = FEATURED_BOOK_IDS
      .map((bid) => items.find((x) => x.id === bid))
      .filter(Boolean);
    return picked.length > 0 ? picked : items.slice(0, 3);
  }, [items]);

  // Featured Textbooks (3 items, filtered by Subject, Grade, and Source tab)
  const featuredBooks = useMemo(() => {
    if (selectedSubject === 'All' && selectedGrade === 'All' && featuredSource === 'all') {
      return canonicalBooks;
    }

    const allBooks = items;
    const sLower = selectedSubject.toLowerCase();
    const gLower = selectedGrade.toLowerCase();
    const gradeNum = selectedGrade.replace(/\D/g, '');

    const checkSource = (b) => {
      if (featuredSource === 'all') return true;
      const src = (b.source || '').toLowerCase();
      if (featuredSource === 'ncert') return src === 'ncert';
      if (featuredSource === 'openstax') return src === 'openstax';
      return true;
    };

    const checkSubject = (b) => {
      if (selectedSubject === 'All') return true;
      const bSub = (b.subject || b.category || '').toLowerCase();
      const bTitle = (b.title || '').toLowerCase();
      if (selectedSubject === 'Mathematics') {
        return bSub.includes('math') || bTitle.includes('math') || bTitle.includes('calculus') || bTitle.includes('algebra') || bTitle.includes('ganit');
      }
      if (selectedSubject === 'Computer Science') {
        return bSub.includes('computer') || bSub.includes('informatics') || bTitle.includes('python') || bTitle.includes('computer') || bTitle.includes('cs50');
      }
      return bSub.includes(sLower) || bTitle.includes(sLower);
    };

    const checkGrade = (b) => {
      if (selectedGrade === 'All') return true;
      const bLevel = String(b.level || '').toLowerCase();
      if (selectedGrade === 'UG') {
        return bLevel.includes('undergraduate') || bLevel.includes('ug') || bLevel.includes('college') || b.source === 'OpenStax';
      }
      const match = bLevel.match(/\b(\d+)\b/);
      return (match && match[1] === gradeNum) || bLevel === gLower;
    };

    const isEnglishFirst = (b) => (b.medium || 'English').toLowerCase() === 'english';

    const sortEnglishFirst = (arr) =>
      [...arr].sort((a, b) => Number(isEnglishFirst(b)) - Number(isEnglishFirst(a)));

    return sortEnglishFirst(allBooks.filter((b) => checkSource(b) && checkSubject(b) && checkGrade(b))).slice(0, 3);
  }, [items, selectedSubject, selectedGrade, featuredSource, canonicalBooks]);

  // Horizontal pill scroll chevrons
  const pillsRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = () => {
    const el = pillsRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 6);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 6);
  };

  useEffect(() => {
    checkScroll();
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const class12 = [...document.querySelectorAll('.home-start-path a')].find((el) => el.textContent.trim() === 'Class 12');
    class12?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [hydrated]);

  const videoCourseCount = stats.videos || educationalGalleryData.length;

  return (
    <div className="home-content-container">
      {/* ─── 1. TWO-COLUMN HERO SECTION ─── */}
      <section className="hero-card-section" aria-label="EduVault open educational library overview">
        <div className="hero-grid-layout">
          {/* Left Column: Heading, Description, Search, CTAs & Key Stats */}
          <div className="hero-left-column">
            <span className="hero-eyebrow-pill">
              <span className="hero-eyebrow-dot" aria-hidden="true" />
              <span>Open Educational Library • 100% Free Forever</span>
            </span>

            <h1 className="hero-two-tone-title">
              EduVault free{' '}
              <span className="hero-gradient-text">NCERT books</span>{' '}
              and video courses
            </h1>

            <p className="hero-subtitle">
              Read and download free NCERT textbooks for Classes 1-12, OpenStax college books, and structured video courses on EduVault.
            </p>

            {/* Interactive Search Trigger */}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-search-modal'))}
              className="hero-search-pill"
              aria-label="Open quick search modal"
            >
              <svg className="u-6ee0661" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span className="hero-search-placeholder">
                Search NCERT, OpenStax, or video courses...
              </span>
              <kbd className="hero-search-kbd">
                Ctrl K
              </kbd>
            </button>

            {hydrated && (
              <nav className="home-start-path" aria-label="Start by class">
                {[6, 7, 8, 9, 10, 11, 12].map((level) => (
                  <Link key={level} to={`/library?class=${encodeURIComponent(`Class ${level}`)}`}>
                    Class {level}
                  </Link>
                ))}
                <Link to="/library?tab=openstax">College</Link>
              </nav>
            )}

            {/* CTA Buttons */}
            <div className="hero-cta-row">
              <Link to="/library" className="hero-cta-primary">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                </svg>
                <span>Explore Textbooks</span>
              </Link>

              <Link to="/videos" className="hero-cta-secondary">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none" />
                </svg>
                <span>Watch Playlists</span>
              </Link>
            </div>

            {/* Key Statistics Row */}
            <div className="hero-stats-row">
              <span className="hero-stat-item">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
                <span><strong>{stats.ncertTextbooks || 238}</strong> NCERT Textbooks</span>
              </span>
              <span className="hero-stat-item">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="6" width="14" height="12" rx="2" />
                  <polygon points="22 8 16 12 22 16 22 8" />
                </svg>
                <span><strong>{videoCourseCount}</strong> Video Courses</span>
              </span>
              <span className="hero-stat-item">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <polyline points="9 12 11 14 15 10" />
                </svg>
                <span><strong>100%</strong> Free &amp; Verified</span>
              </span>
              <span className="hero-stat-item">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                </svg>
                <span><strong>Zero</strong> Paywalls</span>
              </span>
            </div>
          </div>

          {/* Right Column: Floating Dashboard Cards */}
          <div className="hero-right-visual">
            <div className="hero-bento-grid">
              {/* Card 1: Now Reading */}
              <Link
                to={recentBook ? '/read/' + recentBook.id : '/library'}
                className="hero-bento-card hero-card-reading hero-float-card">
                <div className="hero-bento-card-top">
                  <span className="hero-now-reading-pill">
                    <span className="hero-now-reading-dot" aria-hidden="true" />
                    <span>{recentBook ? 'Now Reading' : 'Start Reading'}</span>
                  </span>
                  {recentBook && <span className="hero-reading-pct">{recentBook.progress}%</span>}
                </div>

                <div className="hero-reading-body">
                  <div className="hero-mini-book-cover" aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
                      <path d="M4 5.5V21.5" />
                      <path d="M8 7h8M8 11h6" />
                    </svg>
                    <span className="hero-mini-book-source">{recentBook ? (recentBook.source || 'NCERT') : 'Library'}</span>
                  </div>
                  <div className="hero-reading-meta">
                    <p className="hero-reading-title" title={recentBook ? recentBook.title : undefined}>
                      {recentBook ? recentBook.title : (hydrated ? 'Choose your first textbook' : 'Your reading')}
                    </p>
                    <p className="hero-reading-chapter" title={recentBook ? [recentBook.level, recentBook.chapter].filter(Boolean).join(' · ') : 'Open a textbook and your progress will appear here.'}>
                      {recentBook ? [recentBook.chapter, recentBook.subject].filter(Boolean).join(' · ') || recentBook.level : 'Open a textbook and your progress will appear here.'}
                    </p>
                    {recentBook?.level && (
                      <span className="hero-reading-level">{recentBook.level}</span>
                    )}
                  </div>
                </div>

                <div
                  className="hero-progress-track"
                  role="progressbar"
                  aria-label="Current book progress"
                  aria-valuenow={recentBook ? recentBook.progress : 0}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="hero-progress-fill u-fill-width" style={{ '--fill': `${recentBook ? recentBook.progress : 0}%` }} />
                </div>
              </Link>

              {/* Card 2: Weekly Study Streak (Live) */}
              <div className="hero-bento-card hero-card-streak">
                <div className="hero-bento-card-top">
                  <span className="hero-streak-label">Weekly Study Streak</span>
                  <span className="hero-streak-badge">
                    {studyStats.streakDays} {studyStats.streakDays === 1 ? 'Day' : 'Days'}
                  </span>
                </div>

                <div className="hero-streak-bars" role="img" aria-label="Daily study activity across 7 days">
                  {(() => {
                    const palette = [
                      'linear-gradient(180deg, #99F6E4 0%, #5EEAD4 100%)',
                      'linear-gradient(180deg, #99F6E4 0%, #5EEAD4 100%)',
                      'linear-gradient(180deg, #99F6E4 0%, #2DD4BF 100%)',
                      'linear-gradient(180deg, #5EEAD4 0%, #14B8A6 100%)',
                      'linear-gradient(180deg, #2DD4BF 0%, #0D9488 100%)',
                      'linear-gradient(180deg, #14B8A6 0%, #0F766E 100%)',
                      'linear-gradient(180deg, #0D9488 0%, #0F5E53 100%)',
                    ];
                    const maxMins = Math.max(...studyStats.bars, 20);
                    return studyStats.bars.map((mins, idx) => {
                      const pct = mins > 0 ? Math.max(22, Math.round((mins / maxMins) * 98)) : 14;
                      return (
                        <span
                          key={idx}
                          className="hero-streak-bar u-streak-bar"
                          title={mins > 0 ? `${Math.round(mins * 10) / 10} min studied` : 'No activity yet'}
                          style={{
                            '--bar-height': `${pct}%`,
                            '--bar-color': mins > 0 ? palette[idx] : 'var(--tonal)',
                            '--bar-delay': `${idx * 50}ms`,
                          }}
                        />
                      );
                    });
                  })()}
                </div>

                <p className="hero-streak-footer">
                  {studyStats.totalMinutes > 0 ? (
                    <>
                      <strong>
                        {studyStats.totalMinutes >= 60
                          ? `${(studyStats.totalMinutes / 60).toFixed(1)} hrs`
                          : `${Math.round(studyStats.totalMinutes * 10) / 10} min`}
                      </strong>{' '}
                      studied this week
                    </>
                  ) : (
                    <>Open a textbook to start your streak</>
                  )}
                </p>
              </div>

              {/* Card 3: Video Masterclass */}
              <Link
                to={heroVideo ? `/video/${heroVideo.id}` : '/videos'}
                className="hero-bento-card hero-card-video">
                <div className="hero-bento-card-top">
                  <span className="hero-video-pill">{recentVideo ? 'Continue Watching' : 'Video Masterclass'}</span>
                  <span className="hero-video-time">
                    {heroVideo?.videoCount ? `${heroVideo.videoCount} lessons` : 'Video course'}
                  </span>
                </div>

                <div className="hero-video-body">
                  <span className="hero-video-play-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="7 4 20 12 7 20 7 4" />
                    </svg>
                  </span>
                  <div className="u-19fb48c">
                    <p className="hero-video-title">{heroVideo?.title || 'Browse video courses'}</p>
                    <p className="hero-video-subtitle">
                      {heroVideo ? `${heroVideo.subject || 'Course'} • ${heroVideo.channel || 'EduVault'}` : 'Structured lessons for every class'}
                    </p>
                  </div>
                </div>

                <div className="hero-video-track" aria-hidden="true">
                  <div className={recentVideo ? 'hero-video-track-fill' : 'hero-video-track-fill u-fill-empty'} />
                </div>
              </Link>

              {/* Card 4: Peer-Reviewed Trust */}
              <Link
                to="/library"
                className="hero-bento-card hero-card-verified hero-float-card-delayed">
                <span className="hero-verified-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 21.2s7.5-3.7 7.5-9.4V5.4L12 2.6 4.5 5.4v6.4c0 5.7 7.5 9.4 7.5 9.4z" fill="currentColor" fillOpacity="0.16" />
                    <path d="m8.8 12.1 2.2 2.2 4.3-4.4" />
                  </svg>
                </span>

                <div>
                  <p className="hero-verified-title">Peer-Reviewed</p>
                  <p className="hero-verified-desc">
                    Official NCERT textbooks and openly licensed OpenStax curricula.
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="home-sections-wrap">
      {/* ─── 2. MIDDLE STRIP (FILTERS + CONTINUE LEARNING) ─── */}
      <section className="middle-strip-grid" aria-label="Curriculum filters and recent reading">
        {/* Left: Filter Card */}
        <div className="filter-card">
          {/* Row 1: SUBJECTS */}
          <div className="home-filter-row">
            <span className="home-filter-label">SUBJECTS:</span>

            <div className="home-pills-track-wrap">
              <div
                ref={pillsRef}
                onScroll={checkScroll}
                className="home-pills-track"
                role="group"
                aria-label="Filter by subject"
              >
                {subjects.map((sub) => {
                  const isActive = selectedSubject === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setSelectedSubject(sub.id)}
                      className={`home-filter-pill ${isActive ? 'active' : ''}`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
              {canScrollLeft && (
                <button
                  type="button"
                  className="home-scroll-chevron home-scroll-chevron-left"
                  aria-label="Scroll subjects left"
                  onClick={() => pillsRef.current?.scrollBy({ left: -160, behavior: 'smooth' })}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>
              )}
              {canScrollRight && (
                <button
                  type="button"
                  className="home-scroll-chevron home-scroll-chevron-right"
                  aria-label="Scroll subjects right"
                  onClick={() => pillsRef.current?.scrollBy({ left: 160, behavior: 'smooth' })}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Row 2: GRADE */}
          <div className="home-filter-row">
            <span className="home-filter-label">GRADE:</span>

            <div
              className="home-pills-track"
              role="group"
              aria-label="Filter by grade level"
            >
              {grades.map((gr) => {
                const isActive = selectedGrade === gr.id;
                return (
                  <button
                    key={gr.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedGrade(gr.id)}
                    className={`home-filter-pill ${isActive ? 'active' : ''}`}
                  >
                    {gr.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Active Filter Status Bar */}
      {(selectedSubject !== 'All' || selectedGrade !== 'All' || featuredSource !== 'all') && (
        <div className="home-active-filter-bar" role="status" aria-live="polite">
          <div className="u-36764d1">
            <span className="u-7e7454e">Active filters:</span>
            {selectedSubject !== 'All' && (
              <span className="home-bento-track-badge">
                {selectedSubject}
              </span>
            )}
            {selectedGrade !== 'All' && (
              <span className="home-bento-track-badge">
                {selectedGrade}
              </span>
            )}
            {featuredSource !== 'all' && (
              <span className="home-bento-track-badge">
                {featuredSource === 'ncert' ? 'NCERT' : 'OpenStax'}
              </span>
            )}
          </div>
          <button
            type="button"
            className="home-reset-filters-btn"
            onClick={() => {
              setSelectedSubject('All');
              setSelectedGrade('All');
              setFeaturedSource('all');
            }}
          >
            Reset filters
          </button>
        </div>
      )}

      {/* ─── 3. SPLIT 2-PANEL CONTENT SECTION (VIDEOS ON LEFT, TEXTBOOKS ON RIGHT) ─── */}
      <section className="split-panels-grid">
        {/* Panel 1: Popular Video Playlists */}
        <div className="panel-container">
          <div className="home-panel-header">
            <div className="home-panel-title-group">
              <span className="home-panel-icon-badge" aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="7 4 20 12 7 20 7 4" />
                </svg>
              </span>
              <h2 className="home-panel-title">
                Popular Video Playlists
              </h2>
            </div>
            <Link to="/videos" className="home-panel-view-all">
              <span>View All</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="cards-grid-3 videos-grid-responsive">
            {filteredVideos.length === 0 ? (
              <p className="home-empty-filter" role="status">
                No video courses match these filters. Try another subject or level.
              </p>
            ) : filteredVideos.slice(0, 3).map((vid, idx) => (
              <VideoCard key={(vid.id || vid.videoId || 'vid') + '-' + idx} video={vid} />
            ))}
          </div>
        </div>

        {/* Panel 2: Featured Textbooks */}
        <div className="panel-container">
          <div className="home-panel-header">
            <div className="home-panel-title-group">
              <span className="home-panel-icon-badge soft" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              </span>
              <h2 className="home-panel-title">
                Featured Textbooks
              </h2>
            </div>
            <Link to="/library" className="home-panel-view-all">
              <span>View All</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <label className="home-source-select-wrap">
            <span className="sr-only">Filter featured textbooks by source</span>
            <select
              id="home-featured-source"
              name="home-featured-source"
              className="home-source-select"
              value={featuredSource}
              onChange={(e) => setFeaturedSource(e.target.value)}
              aria-label="Filter featured textbooks by source"
            >
              {FEATURED_SOURCES.map((srcTab) => (
                <option key={srcTab.id} value={srcTab.id}>{srcTab.label}</option>
              ))}
            </select>
          </label>

          {/* Interactive Source Filter Tabs: All, NCERT, OpenStax */}
          <div className="featured-books-filter-tabs featured-books-filter-tabs-home" role="tablist" aria-label="Filter featured textbooks by source">
            {FEATURED_SOURCES.map((srcTab) => {
              const isActive = featuredSource === srcTab.id;
              return (
                <button
                  key={srcTab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setFeaturedSource(srcTab.id)}
                  className={`home-source-tab ${isActive ? 'active' : ''}`}
                >
                  {srcTab.label}
                </button>
              );
            })}
          </div>

          <div className="cards-grid-3 textbooks-grid-responsive">
            {featuredBooks.length === 0 && (
              <p className="home-empty-filter" role="status">
                No textbooks match these filters. Try another subject or level.
              </p>
            )}
            {featuredBooks.slice(0, 3).map((b) => (
              <BookCard
                key={b.id}
                item={b}
                isSaved={saved.includes(b.id)}
                onSaveToggle={handleSaveBook}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ─── 4. BENTO LEARNING TRACKS DISCOVERY STRIP ─── */}
      <section className="home-bento-tracks-section" aria-label="Explore by learning track">
        <div className="home-bento-tracks-header">
          <div>
            <h2 className="home-panel-title">Explore by Learning Track</h2>
            <p className="u-4b56d0e">
              Jump straight into school curricula, university textbooks, and video bootcamps.
            </p>
          </div>
          <Link to="/categories" className="home-panel-view-all">
            <span>All Categories</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="home-bento-tracks-grid">
          <Link to="/library" className="home-bento-track-card">
            <div className="home-bento-track-top">
              <span className="home-bento-track-icon tone-teal" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v17H7.5A2.5 2.5 0 0 0 5 21.5z" fill="currentColor" fillOpacity="0.16" />
                  <path d="M5 21.5V4.5" />
                  <path d="M5 21.5A2.5 2.5 0 0 1 7.5 19H19" />
                  <path d="M9 7h6M9 11h4" />
                </svg>
              </span>
              <span className="home-bento-track-badge">Classes 1–12</span>
            </div>
            <h3 className="home-bento-track-title">NCERT Textbooks</h3>
            <p className="home-bento-track-desc">
              Complete chapter-wise school books across Maths, Science, Humanities, and Languages.
            </p>
            <span className="home-bento-track-link">
              Browse NCERT <span aria-hidden="true">→</span>
            </span>
          </Link>

          <Link to="/category/undergraduate-ug" className="home-bento-track-card">
            <div className="home-bento-track-top">
              <span className="home-bento-track-icon tone-indigo" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 9.2 12 4.5l9.5 4.7L12 14z" fill="currentColor" fillOpacity="0.16" />
                  <path d="M6.5 11.6V16c1.6 2.2 3.4 3.2 5.5 3.2s3.9-1 5.5-3.2v-4.4" />
                  <path d="M21.5 9.2V15" />
                </svg>
              </span>
              <span className="home-bento-track-badge">Peer-Reviewed</span>
            </div>
            <h3 className="home-bento-track-title">OpenStax &amp; College</h3>
            <p className="home-bento-track-desc">
              University-grade Physics, Chemistry, Biology, Calculus, and Python textbooks.
            </p>
            <span className="home-bento-track-link">
              Explore College <span aria-hidden="true">→</span>
            </span>
          </Link>

          <Link to="/videos" className="home-bento-track-card">
            <div className="home-bento-track-top">
              <span className="home-bento-track-icon tone-amber" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2.5" y="4.5" width="19" height="15" rx="3.5" fill="currentColor" fillOpacity="0.16" />
                  <path d="M10.2 9.1v5.8l4.8-2.9z" fill="currentColor" />
                </svg>
              </span>
              <span className="home-bento-track-badge">{videoCourseCount} Playlists</span>
            </div>
            <h3 className="home-bento-track-title">Video Masterclasses</h3>
            <p className="home-bento-track-desc">
              Structured multi-lesson video courses for school boards, engineering, and coding.
            </p>
            <span className="home-bento-track-link">
              Watch Courses <span aria-hidden="true">→</span>
            </span>
          </Link>

          <Link to="/my-library" className="home-bento-track-card">
            <div className="home-bento-track-top">
              <span className="home-bento-track-icon tone-rose" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6.5 3.5h11A1.5 1.5 0 0 1 19 5v15.2l-7-4.4-7 4.4V5a1.5 1.5 0 0 1 1.5-1.5z" fill="currentColor" fillOpacity="0.16" />
                  <path d="M9.2 8.2h5.6" />
                </svg>
              </span>
              <span className="home-bento-track-badge">{saved.length} Saved</span>
            </div>
            <h3 className="home-bento-track-title">Personal Study Vault</h3>
            <p className="home-bento-track-desc">
              Bookmark textbooks, track playlist progress, and pick up reading where you left off.
            </p>
            <span className="home-bento-track-link">
              Open My Library <span aria-hidden="true">→</span>
            </span>
          </Link>
        </div>
      </section>
      </div>
    </div>
  );
}

export default Home;
