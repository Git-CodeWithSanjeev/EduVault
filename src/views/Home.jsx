'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link } from '../utils/routerCompat';
import { items } from '../data/openItems';
import { ncertBooks } from '../data/ncertBooksData';
import { educationalGalleryData } from '../data/educationalGalleryData';
import { VideoCard } from '../components/VideoCard';
import { BookCard } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { triggerAuthPrompt } from '../utils/authPrompt';

export function Home({ saved = [], toggle = () => { } }) {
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
  const [recentBook, setRecentBook] = useState({
    id: 'ncert-leph1',
    title: 'Physics Part 1',
    source: 'NCERT',
    chapter: 'Ch. 1: Electric Charges & Fields',
    progress: 0,
  });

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
    let activeBookId = 'ncert-leph1';
    try {
      const storedRecent = JSON.parse(localStorage.getItem('eduvault-recent') || '[]');
      const progressMap = JSON.parse(localStorage.getItem('eduvault-progress') || '{}');

      if (Array.isArray(storedRecent) && storedRecent.length > 0) {
        activeBookId = storedRecent[0];
        const found = [...items, ...ncertBooks].find((x) => x.id === activeBookId);
        const savedProg = progressMap[activeBookId];
        if (found) {
          setRecentBook({
            id: found.id,
            title: found.title,
            source: found.source || 'NCERT',
            chapter: savedProg?.chapterName || (found.subject ? `${found.subject} · Continue Reading` : 'Continue Reading'),
            progress: Number.isFinite(savedProg?.percentage) ? savedProg.percentage : 0,
          });
        }
      } else if (progressMap['ncert-leph1']) {
        const savedProg = progressMap['ncert-leph1'];
        setRecentBook((prev) => ({
          ...prev,
          chapter: savedProg.chapterName || prev.chapter,
          progress: Number.isFinite(savedProg.percentage) ? savedProg.percentage : prev.progress,
        }));
      }

      // Compute 7-day study streak & bars from localStorage('eduvault-study-log')
      const log = JSON.parse(localStorage.getItem('eduvault-study-log') || '{}');
      const today = new Date();
      const dayBars = [];
      let totalMins = 0;
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const key = d.toISOString().slice(0, 10);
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
    if (isLoggedIn && user?.email && activeBookId) {
      fetch(`/api/pdf/progress?email=${encodeURIComponent(user.email)}&bookId=${encodeURIComponent(activeBookId)}`)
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

  // Canonical 3 video playlists from the target design
  const canonicalVideos = useMemo(() => [
    {
      id: 'class-12-quantum-mechanics',
      videoId: 'lZ3bPUKo5zc',
      playlistId: 'PLUl4u3cNGP61-9PEhRognw5vryrSEVLPr',
      title: 'Introduction to Quantum Mechanics',
      description: 'Introduction to quantum science, video courses... and quantum mechanics.',
      channel: 'Samantha Ray',
      tier: 'Class 12',
      level: 'Class 12',
      duration: '12 Hours · 24 Videos',
      theme: 'quantum',
      badgePosition: 'left',
    },
    {
      id: 'ug-organic-chemistry',
      videoId: 'ZgccHLOj3W4',
      playlistId: 'PLgqhGKMp0Djaj_Tmch5c0zjqHEEHAGivd',
      title: 'Organic Chemistry Masterclass',
      description: 'Organic chemistry masterclass chemistry and lots few more.',
      channel: 'James Miller',
      tier: 'Undergraduate (UG)',
      level: 'UG',
      duration: '12 Hours · 24 Videos',
      theme: 'organic-chem',
      badgePosition: 'right',
    },
    {
      id: 'cs-masterclass',
      videoId: 'F0WoVEr0-44',
      playlistId: 'PLWKjhJtqVAbmGw5fN5BQlwuug-8bDmabi',
      title: 'Computer Science Masterclass',
      description: 'Learn programming with molecular and computer.',
      channel: 'Soran Jenkins',
      tier: 'Class 12',
      level: 'Class 12',
      duration: '12 Hours · 24 Videos',
      theme: 'cs-tech',
      badgePosition: 'left',
    },
  ], []);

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

    const exactMatches = educationalGalleryData.filter((v) => checkSubject(v) && checkGrade(v));
    if (exactMatches.length >= 3) return exactMatches.slice(0, 3);

    // Fill remaining slots with subject matches first, then grade matches
    const subjectMatches = educationalGalleryData.filter((v) => checkSubject(v) && !exactMatches.includes(v));
    const gradeMatches = educationalGalleryData.filter((v) => checkGrade(v) && !exactMatches.includes(v) && !subjectMatches.includes(v));
    const combined = [...exactMatches, ...subjectMatches, ...gradeMatches];

    return combined.length > 0 ? combined.slice(0, 3) : canonicalVideos;
  }, [selectedSubject, selectedGrade, canonicalVideos]);

  // Canonical textbooks matching the target design, enriched from catalog data
  const canonicalBooks = useMemo(() => {
    const seeds = [
      {
        id: 'ncert-leph1',
        title: 'Physics Part 1',
        author: 'NCERT',
        source: 'NCERT',
        level: 'Class 12',
        coverBadge: 'Indigo Cover',
        subject: 'Physics',
      },
      {
        id: 'ncert-kech1',
        title: 'Comprehensive Chemistry',
        author: 'NCERT',
        source: 'NCERT',
        level: 'Class 11',
        coverBadge: 'Amber Cover',
        subject: 'Chemistry',
      },
      {
        id: 'python-openstax',
        title: 'Intro to Python Programming',
        author: 'OpenStax',
        source: 'OpenStax',
        level: 'Undergraduate',
        subject: 'Computer Science',
      },
    ];
    return seeds.map((seed) => {
      const catalogItem = items.find((x) => x.id === seed.id);
      return catalogItem ? { ...catalogItem, ...seed } : seed;
    });
  }, []);

  // Featured Textbooks (3 items, filtered by Subject, Grade, and Source tab)
  const featuredBooks = useMemo(() => {
    if (selectedSubject === 'All' && selectedGrade === 'All' && featuredSource === 'all') {
      return canonicalBooks;
    }

    const allBooks = [...items];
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

    const sourcePool = allBooks.filter(checkSource);
    const exact = sortEnglishFirst(sourcePool.filter((b) => checkSubject(b) && checkGrade(b)));
    if (exact.length >= 3) return exact.slice(0, 3);

    const subjOnly = sortEnglishFirst(sourcePool.filter((b) => checkSubject(b) && !exact.includes(b)));
    const gradeOnly = sortEnglishFirst(sourcePool.filter((b) => checkGrade(b) && !exact.includes(b) && !subjOnly.includes(b)));
    const combined = [...exact, ...subjOnly, ...gradeOnly];

    if (combined.length >= 3) return combined.slice(0, 3);
    const fallbackPool = sortEnglishFirst(sourcePool);
    return fallbackPool.length > 0 ? fallbackPool.slice(0, 3) : canonicalBooks;
  }, [selectedSubject, selectedGrade, featuredSource, canonicalBooks]);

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
              Your trusted library for{' '}
              <span className="hero-gradient-text">textbooks &amp; video</span>{' '}
              masterclasses
            </h1>

            <p className="hero-subtitle">
              Access high-quality open textbooks, structured video courses, and verified study resources absolutely free.
            </p>

            {/* Interactive Search Trigger */}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-search-modal'))}
              className="hero-search-pill"
              aria-label="Open quick search modal"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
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
                <span><strong>200+</strong> Open Books</span>
              </span>
              <span className="hero-stat-item">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="6" width="14" height="12" rx="2" />
                  <polygon points="22 8 16 12 22 16 22 8" />
                </svg>
                <span><strong>50+</strong> Video Courses</span>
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
                to={'/read/' + recentBook.id}
                className="hero-bento-card hero-card-reading hero-float-card"
              >
                <div className="hero-bento-card-top">
                  <span className="hero-now-reading-pill">
                    <span className="hero-now-reading-dot" aria-hidden="true" />
                    <span>Now Reading</span>
                  </span>
                  <span className="hero-reading-pct">{recentBook.progress}%</span>
                </div>

                <div className="hero-reading-body">
                  <div className="hero-mini-book-cover" aria-hidden="true">
                    <span className="hero-mini-book-source">{recentBook.source || 'NCERT'}</span>
                    <span className="hero-mini-book-label">
                      {recentBook.title.split(' ').slice(0, 2).join(' ')}
                    </span>
                  </div>
                  <div className="hero-reading-meta">
                    <p className="hero-reading-title" title={recentBook.title}>
                      {recentBook.title}
                    </p>
                    <p className="hero-reading-chapter" title={recentBook.chapter}>
                      {recentBook.chapter}
                    </p>
                  </div>
                </div>

                <div
                  className="hero-progress-track"
                  role="progressbar"
                  aria-label="Current book progress"
                  aria-valuenow={recentBook.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="hero-progress-fill" style={{ width: `${recentBook.progress}%` }} />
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
                          className="hero-streak-bar"
                          title={mins > 0 ? `${mins} min studied` : 'No activity yet'}
                          style={{
                            height: `${pct}%`,
                            background: mins > 0 ? palette[idx] : 'var(--tonal)',
                            animationDelay: `${idx * 50}ms`,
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
                          : `${studyStats.totalMinutes} min`}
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
                to="/video/class-12-quantum-mechanics"
                className="hero-bento-card hero-card-video"
              >
                <div className="hero-bento-card-top">
                  <span className="hero-video-pill">Video Masterclass</span>
                  <span className="hero-video-time">12:40 / 18:15</span>
                </div>

                <div className="hero-video-body">
                  <span className="hero-video-play-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="7 4 20 12 7 20 7 4" />
                    </svg>
                  </span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <p className="hero-video-title">Quantum Mechanics — Ep. 04</p>
                    <p className="hero-video-subtitle">Wave-Particle Duality • Samantha Ray</p>
                  </div>
                </div>

                <div className="hero-video-track" aria-hidden="true">
                  <div className="hero-video-track-fill" />
                </div>
              </Link>

              {/* Card 4: Peer-Reviewed Trust */}
              <Link
                to="/library"
                className="hero-bento-card hero-card-verified hero-float-card-delayed"
              >
                <span className="hero-verified-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <polyline points="9 12 11 14 15 10" />
                  </svg>
                </span>

                <div>
                  <p className="hero-verified-title">Peer-Reviewed</p>
                  <p className="hero-verified-desc">
                    Official OpenStax &amp; NCERT curricula verified under CC BY 4.0 open license.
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
              {canScrollRight && (
                <button
                  type="button"
                  className="home-scroll-chevron"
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, color: 'var(--ink)' }}>Active filters:</span>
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
            {filteredVideos.slice(0, 2).map((vid, idx) => (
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

          {/* Interactive Source Filter Tabs: All, NCERT, OpenStax */}
          <div className="featured-books-filter-tabs" role="tablist" aria-label="Filter featured textbooks by source" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
            {[
              { id: 'all', label: 'All Sources' },
              { id: 'ncert', label: 'NCERT' },
              { id: 'openstax', label: 'OpenStax' },
            ].map((srcTab) => {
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
            {featuredBooks.slice(0, 2).map((b) => (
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
            <p style={{ fontSize: '13px', color: 'var(--muted)', margin: '2px 0 0' }}>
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
              <span className="home-bento-track-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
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
              <span className="home-bento-track-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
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
              <span className="home-bento-track-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="4" width="20" height="16" rx="3" />
                  <polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none" />
                </svg>
              </span>
              <span className="home-bento-track-badge">{educationalGalleryData.length}+ Playlists</span>
            </div>
            <h3 className="home-bento-track-title">Video Masterclasses</h3>
            <p className="home-bento-track-desc">
              Structured multi-lesson video courses for school boards, engineering, and coding.
            </p>
            <span className="home-bento-track-link">
              Watch Courses <span aria-hidden="true">→</span>
            </span>
          </Link>

          <Link to="/saved" className="home-bento-track-card">
            <div className="home-bento-track-top">
              <span className="home-bento-track-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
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
