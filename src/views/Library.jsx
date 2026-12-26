'use client';

import '../styles/library.css';
import '../styles/mobile.css';
import React, { useState, useEffect, useMemo, useCallback, useDeferredValue } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { cats, rankSearch, buildSearchIndex } from '../lib/catalog';
import { Cards } from '../components/ResourceGrid';
import { NCERT_CLASSES, subjectIcon, groupByClass, listSubjects, normalizeSubject } from '../utils/subjects';
import { searchOpenLibrary, fetchOpenLibrarySubject } from '../services/open-library';

export { NCERT_CLASSES, subjectIcon, groupByClass };

function LibIcon({ name, size = 15 }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '2.2',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    className: 'lib-icon',
  };
  if (name === 'openstax' || name === 'grad') {
    return (
      <svg {...props}>
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    );
  }
  if (name === 'openlib' || name === 'globe') {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
    );
  }
  if (name === 'category' || name === 'folder') {
    return (
      <svg {...props}>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (name === 'search') {
    return (
      <svg {...props}>
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    );
  }
  if (name === 'chevron-down') {
    return (
      <svg {...props} width={12} height={12}>
        <polyline points="6 9 12 15 18 9" />
      </svg>
    );
  }
  if (name === 'chevron-up') {
    return (
      <svg {...props} width={12} height={12}>
        <polyline points="18 15 12 9 6 15" />
      </svg>
    );
  }
  if (name === 'close') {
    return (
      <svg {...props} width={12} height={12}>
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    );
  }
  if (name === 'check') {
    return (
      <svg {...props} width={13} height={13} strokeWidth="2.6">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

/* ── Component ──────────────────────────────────────────────────── */
const LIB_TABS = ['class', 'openstax', 'openlib', 'category'];
const LIB_TAB_META = [
  { id: 'class', label: 'By Class', icon: 'class' },
  { id: 'openstax', label: 'OpenStax College', icon: 'openstax' },
  { id: 'openlib', label: 'Open Library', icon: 'openlib' },
  { id: 'category', label: 'By Category', icon: 'category' },
];

function searchValue(search, key) {
  const value = search?.[key];
  if (Array.isArray(value)) return value[0] || '';
  return value || '';
}

export function Library({ items = [], stats = {}, saved = [], toggle = () => {}, initialSearch = {} }) {
  const router = useRouter();
  const pathname = usePathname();

  const [tab, setTab] = useState(() => {
    const t = searchValue(initialSearch, 'tab');
    if (LIB_TABS.includes(t)) return t;
    return searchValue(initialSearch, 'q') ? 'search' : 'class';
  });
  const [q, setQ] = useState(() => searchValue(initialSearch, 'q'));
  const [activeClass, setActiveClass] = useState(() => {
    const c = searchValue(initialSearch, 'class');
    return NCERT_CLASSES.includes(c) ? c : NCERT_CLASSES[11];
  });
  const [activeCat, setActiveCat] = useState(() => {
    const c = searchValue(initialSearch, 'category');
    return cats.includes(c) ? c : cats[0];
  });
  const [activeSub, setActiveSub] = useState(() => {
    const subject = searchValue(initialSearch, 'subject') || 'All';
    return subject === 'All' ? 'All' : normalizeSubject(subject);
  });
  const [activeMedium, setActiveMedium] = useState(() => searchValue(initialSearch, 'medium') || 'All');
  const [openstaxSub, setOpenstaxSub] = useState(() => searchValue(initialSearch, 'subject') || 'All');
  const [openlibSub, setOpenlibSub] = useState(() => searchValue(initialSearch, 'subject') || 'All');
  const [openlibLiveQ, setOpenlibLiveQ] = useState('');
  const [openlibLiveResults, setOpenlibLiveResults] = useState([]);
  const [openlibLoading, setOpenlibLoading] = useState(false);
  const [openlibSearchActive, setOpenlibSearchActive] = useState(false);

  // Keep filters in the URL so a filtered library view can be shared or bookmarked.
  useEffect(() => {
    const params = new URLSearchParams();
    if (tab !== 'class' && tab !== 'search') params.set('tab', tab);
    if (q.trim()) params.set('q', q.trim());
    if (tab === 'class' && activeClass !== NCERT_CLASSES[11]) params.set('class', activeClass);
    if (tab === 'category' && activeCat !== cats[0]) params.set('category', activeCat);
    const subject = tab === 'openlib' ? openlibSub : tab === 'openstax' ? openstaxSub : tab === 'class' ? activeSub : 'All';
    if (subject && subject !== 'All') params.set('subject', subject);
    if (activeMedium !== 'All') params.set('medium', activeMedium);
    const next = params.toString();
    const current = typeof window !== 'undefined' ? window.location.search.replace(/^\?/, '') : '';
    if (next !== current) {
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    }
  }, [tab, q, activeClass, activeCat, activeSub, openstaxSub, openlibSub, activeMedium, pathname, router]);

  useEffect(() => {
    document.querySelectorAll('.lib-class-chips .lib-class-chip.active, .lib-toolbar-strip .lib-tab.active').forEach((chip) => {
      chip.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    });
  }, [activeClass, activeSub, openstaxSub, openlibSub, tab]);

  const mediumOptions = useMemo(() => {
    const set = new Set(items.map((b) => b.medium || 'English'));
    return ['All', ...Array.from(set).sort()];
  }, [items]);

  const matchesMedium = useCallback(
    (b) => activeMedium === 'All' || (b.medium || 'English') === activeMedium,
    [activeMedium]
  );

  const libraryIndex = useMemo(() => buildSearchIndex(items.map((b) => ({
    ...b,
    searchText: [b.title, b.subject, b.author, b.authors, b.level, b.source, b.category, b.medium, b.description].filter(Boolean).join(' '),
  }))), [items]);
  const deferredQ = useDeferredValue(q);

  /* ─── OPEN LIBRARY tab data ─── */
  const openlibBooksList = useMemo(() => items.filter(x => x.source === 'Open Library' && matchesMedium(x)), [items, matchesMedium]);
  const filteredOpenlibBooks = useMemo(() => {
    if (openlibSub === 'All') return openlibBooksList;
    return openlibBooksList.filter(b => b.subject === openlibSub);
  }, [openlibBooksList, openlibSub]);

  /* Live search Open Library */
  const handleOpenlibLiveSearch = useCallback(async (queryToSearch) => {
    const targetQ = queryToSearch !== undefined ? queryToSearch : openlibLiveQ;
    if (!targetQ.trim()) {
      setOpenlibSearchActive(false);
      setOpenlibLiveResults([]);
      return;
    }
    setOpenlibLoading(true);
    setOpenlibSearchActive(true);
    try {
      const res = await searchOpenLibrary(targetQ, 1, 24);
      setOpenlibLiveResults((res.docs || []).map((book) => ({ ...book, liveExternal: true })));
    } catch (err) {
      console.warn('Open Library search failed:', err);
    } finally {
      setOpenlibLoading(false);
    }
  }, [openlibLiveQ]);

  const handleOpenlibLiveSubject = useCallback(async (subjectSlug) => {
    setOpenlibLoading(true);
    setOpenlibSearchActive(true);
    setOpenlibLiveQ(`Subject: ${subjectSlug}`);
    try {
      const res = await fetchOpenLibrarySubject(subjectSlug, 24);
      setOpenlibLiveResults((res.works || []).map((book) => ({ ...book, liveExternal: true })));
    } catch (err) {
      console.warn('Open Library subject fetch failed:', err);
    } finally {
      setOpenlibLoading(false);
    }
  }, []);

  /* ─── OPENSTAX tab data ─── */
  const openstaxBooksList = useMemo(() => items.filter(x => x.source === 'OpenStax' && matchesMedium(x)), [items, matchesMedium]);
  const filteredOpenstaxBooks = useMemo(() => {
    if (openstaxSub === 'All') return openstaxBooksList;
    return openstaxBooksList.filter(b => b.subject === openstaxSub);
  }, [openstaxBooksList, openstaxSub]);

  /* ─── SEARCH tab filter ─── */
  const searchResults = useMemo(() => {
    if (!deferredQ.trim()) return [];
    return rankSearch(libraryIndex, deferredQ, items.length).filter(matchesMedium);
  }, [deferredQ, libraryIndex, items.length, matchesMedium]);

  /* ─── CLASS tab data ─── */
  const ncertOnly  = useMemo(() => items.filter(x => x.source === 'NCERT' && matchesMedium(x)), [items, matchesMedium]);
  const classGroup = useMemo(() => groupByClass(ncertOnly), [ncertOnly]);
  const classBooksAllSubjects = useMemo(() => {
    const subjectMap = classGroup[activeClass] || {};
    return Object.values(subjectMap).flat();
  }, [classGroup, activeClass]);
  const classSubjects = useMemo(() => listSubjects(classBooksAllSubjects), [classBooksAllSubjects]);
  const openstaxSubjects = useMemo(() => listSubjects(openstaxBooksList), [openstaxBooksList]);
  const openlibSubjects = useMemo(() => listSubjects(openlibBooksList), [openlibBooksList]);
  const classBooks = useMemo(() => {
    if (activeSub === 'All') return classBooksAllSubjects;
    return classBooksAllSubjects.filter((book) => normalizeSubject(book.subject) === activeSub);
  }, [classBooksAllSubjects, activeSub]);
  /* ─── CATEGORY tab data ─── */
  const catResults = useMemo(() => {
    const slug = activeCat.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
    return items.filter(x => {
      if (!matchesMedium(x)) return false;
      const xSlug = (x.category || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (xSlug === slug) return true;
      // fallback subject-based match
      if (slug === 'science') return ['Physics','Chemistry','Biology','Mathematics','Science','Environmental Science','Astronomy'].includes(x.subject);
      if (slug === 'computer-science-it') return ['Computer Science','Informatics Practices'].includes(x.subject);
      if (slug === 'arts-humanities') return ['History','Geography','Political Science','Economics','Sociology','Psychology','Philosophy','Literature & Classics'].includes(x.subject);
      if (slug === 'board-books') return x.source === 'NCERT';
      if (slug === 'undergraduate-ug') return x.level === 'Undergraduate' || x.source === 'OpenStax' || x.source === 'Open Library';
      return false;
    });
  }, [items, activeCat, matchesMedium]);


  return (
    <section className="lib-page">
      {/* ── Hero Header ── */}
      <div className="lib-hero">
        <p className="eyebrow">RESOURCE LIBRARY</p>
        <h1 className="lib-hero-title">Free NCERT Books and Study Material</h1>
        <p className="lib-hero-sub">
          <span className="lib-hero-sub-full">
            {stats.ncertTextbooks || 238} NCERT textbooks · {stats.storedNcertTextbooks || 109} stored on EduVault · OpenStax · Open License
          </span>
          <span className="lib-hero-sub-mobile">
            {stats.ncertTextbooks || 238} NCERT books · OpenStax · Free
          </span>
        </p>

        <div className="lib-discovery-bar">
          <label className="lib-search-field">
            <LibIcon name="search" size={16} />
            <span className="sr-only">Search the library</span>
            <input
              id="library-search"
              name="library-search"
              type="search"
              value={q}
              onChange={(e) => {
                const value = e.target.value;
                setQ(value);
                if (value.trim()) setTab('search');
                else if (tab === 'search') setTab('class');
              }}
              placeholder="Search titles, subjects, or authors"
              aria-label="Search the library"
            />
          </label>

          <label className="lib-medium-field">
            <span>Medium</span>
            <select
              id="library-medium"
              name="library-medium"
              value={activeMedium}
              onChange={(e) => setActiveMedium(e.target.value)}
              aria-label="Filter by medium"
            >
              {mediumOptions.map((m) => (
                <option key={m} value={m}>{m === 'All' ? 'All mediums' : m}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="lib-toolbar-strip" role="tablist" aria-label="Library sections">
          {LIB_TAB_META.map((item) => {
            const isActive = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`lib-tab ${isActive ? 'active' : ''}`}
                onClick={() => {
                  setTab(item.id);
                  if (item.id !== 'search' && q.trim()) setQ('');
                }}
              >
                <LibIcon name={item.icon} size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'class' && (
          <>
            <div className="lib-class-chips" role="group" aria-label="Filter by class">
              {NCERT_CLASSES.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  aria-pressed={activeClass === cls}
                  onClick={() => {
                    setActiveClass(cls);
                    setActiveSub('All');
                  }}
                  className={`lib-class-chip ${activeClass === cls ? 'active' : ''}`}
                >
                  {cls}
                </button>
              ))}
            </div>
            {classSubjects.length > 0 && (
              <div className="lib-class-chips lib-subject-chips" role="group" aria-label="Filter by subject">
                <button
                  type="button"
                  aria-pressed={activeSub === 'All'}
                  onClick={() => setActiveSub('All')}
                  className={`lib-class-chip ${activeSub === 'All' ? 'active' : ''}`}
                >
                  All subjects
                </button>
                {classSubjects.map((subject) => (
                  <button
                    key={subject}
                    type="button"
                    aria-pressed={activeSub === subject}
                    onClick={() => setActiveSub(subject)}
                    className={`lib-class-chip ${activeSub === subject ? 'active' : ''}`}
                  >
                    {subject}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'openstax' && openstaxSubjects.length > 0 && (
          <div className="lib-class-chips lib-subject-chips" role="group" aria-label="Filter OpenStax by subject">
            <button
              type="button"
              aria-pressed={openstaxSub === 'All'}
              onClick={() => setOpenstaxSub('All')}
              className={`lib-class-chip ${openstaxSub === 'All' ? 'active' : ''}`}
            >
              All subjects
            </button>
            {openstaxSubjects.map((subject) => (
              <button
                key={subject}
                type="button"
                aria-pressed={openstaxSub === subject}
                onClick={() => setOpenstaxSub(subject)}
                className={`lib-class-chip ${openstaxSub === subject ? 'active' : ''}`}
              >
                {subject}
              </button>
            ))}
          </div>
        )}

        {tab === 'openlib' && openlibSubjects.length > 0 && (
          <div className="lib-class-chips lib-subject-chips" role="group" aria-label="Filter Open Library by subject">
            <button
              type="button"
              aria-pressed={openlibSub === 'All'}
              onClick={() => setOpenlibSub('All')}
              className={`lib-class-chip ${openlibSub === 'All' ? 'active' : ''}`}
            >
              All subjects
            </button>
            {openlibSubjects.map((subject) => (
              <button
                key={subject}
                type="button"
                aria-pressed={openlibSub === subject}
                onClick={() => setOpenlibSub(subject)}
                className={`lib-class-chip ${openlibSub === subject ? 'active' : ''}`}
              >
                {subject}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════
           SEARCH RESULTS
      ════════════════════════════════════════════ */}
      {tab === 'search' && (
        <div className="lib-content">
          <div className="lib-section-header">
            <span className="u-48a19c8">
              <LibIcon name="search" size={16} />
              <span>Search results for &ldquo;<strong>{q}</strong>&rdquo;</span>
            </span>
            <span className="lib-count-badge">{searchResults.length} found</span>
          </div>
          {searchResults.length === 0
            ? <div className="lib-empty">No results found. Try a different term.</div>
            : <Cards list={searchResults} saved={saved} toggle={toggle} groupBySubject />
          }
        </div>
      )}

      {/* ════════════════════════════════════════════
           BY CLASS TAB
      ════════════════════════════════════════════ */}
      {tab === 'class' && (
        <div className="lib-content">
          {/* Active Subject Filter Badge */}
          {activeSub !== 'All' && (
            <div className="u-ba2b4d3">
              <span className="u-2551a01">Active Subject Filter:</span>
              <span className="u-a464b9f">
                <LibIcon name="class" size={13} />
                <span>{activeSub}</span>
                <button className="u-c69a244"
                  type="button"
                  onClick={() => setActiveSub('All')}
                  aria-label="Remove active subject filter"
                  title="Remove filter"
                >
                  <LibIcon name="close" />
                </button>
              </span>
            </div>
          )}

          <div className="lib-section-header">
            <span className="u-48a19c8">
              <LibIcon name="class" size={16} />
              <span>
                <strong>{activeClass}</strong>
                {activeSub !== 'All' && ` · ${activeSub}`}
              </span>
            </span>
            <span className="lib-count-badge">{classBooks.length} books</span>
          </div>

          {classBooks.length === 0
            ? <div className="lib-empty">No books found for this selection.</div>
            : <Cards list={classBooks} saved={saved} toggle={toggle} groupBySubject={activeSub === 'All'} />
          }
        </div>
      )}

      {/* ════════════════════════════════════════════
           OPENSTAX TAB
      ════════════════════════════════════════════ */}
      {tab === 'openstax' && (
        <div className="lib-content">
          {openstaxSub !== 'All' && (
            <div className="u-ba2b4d3">
              <span className="u-2551a01">Active Subject Filter:</span>
              <span className="u-a464b9f">
                <LibIcon name="openstax" size={13} />
                <span>{openstaxSub}</span>
                <button className="u-c69a244"
                  type="button"
                  onClick={() => setOpenstaxSub('All')}
                  aria-label="Remove OpenStax subject filter"
                  title="Remove filter"
                >
                  <LibIcon name="close" />
                </button>
              </span>
            </div>
          )}

          <div className="lib-section-header">
            <span className="u-48a19c8">
              <LibIcon name="openstax" size={16} />
              <span>
                <strong>OpenStax College &amp; AP Textbooks</strong>
                {openstaxSub !== 'All' && ` · ${openstaxSub}`}
              </span>
            </span>
            <span className="lib-count-badge">{filteredOpenstaxBooks.length} books</span>
          </div>

          {filteredOpenstaxBooks.length === 0 ? (
            <div className="lib-empty">No OpenStax books found for subject &ldquo;{openstaxSub}&rdquo;.</div>
          ) : (
            <Cards list={filteredOpenstaxBooks} saved={saved} toggle={toggle} groupBySubject={openstaxSub === 'All'} />
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════
           OPEN LIBRARY TAB (GLOBAL DIGITAL ARCHIVE)
      ════════════════════════════════════════════ */}
      {tab === 'openlib' && (
        <div className="lib-content">
          {/* Open Library Banner & Live Search Bar */}
          <div className="u-a331c89">
            <div className="u-735aa0c">
              <div>
                <div className="u-143e030">
                  <span className="u-9ad3cb0">
                    <LibIcon name="openlib" size={20} />
                  </span>
                  <h3 className="u-c5b37e2">
                    Open Library Digital Catalog
                  </h3>
                  <span className="home-bento-track-badge">
                    Internet Archive
                  </span>
                </div>
                <p className="u-0322cfe">
                  Explore iconic textbooks, public domain masterpieces, scientific treatises, and millions of digitized editions with full cover artwork and digital reader integration.
                </p>
              </div>

              {/* Reset to Curated Masterpieces */}
              {openlibSearchActive && (
                <button className="u-2fe1f19"
                  type="button"
                  onClick={() => {
                    setOpenlibSearchActive(false);
                    setOpenlibLiveQ('');
                    setOpenlibLiveResults([]);
                  }}
                >
                  ← Back to Curated Masterpieces
                </button>
              )}
            </div>

            {/* Live Search Form */}
            <form className="u-4473c24"
              onSubmit={(e) => {
                e.preventDefault();
                handleOpenlibLiveSearch();
              }}
            >
              <input className="u-4f06c0b"
                id="openlib-live-search"
                name="openlib-live-search"
                type="text"
                value={openlibLiveQ}
                onChange={(e) => setOpenlibLiveQ(e.target.value)}
                placeholder="Live search millions of books on Open Library (e.g., Deep Learning, Plato, Einstein)..."
              />
              <button className="u-233539e"
                type="submit"
                disabled={openlibLoading}
              >
                {openlibLoading ? 'Searching…' : 'Search API ↗'}
              </button>
            </form>

            {/* Quick Topic Chips */}
            <div className="u-6b0cdcb">
              <span className="u-b18015f">
                Quick Topics:
              </span>
              {[
                { label: 'Computer Science', slug: 'computer_science' },
                { label: 'Physics', slug: 'physics' },
                { label: 'Mathematics', slug: 'mathematics' },
                { label: 'Classic Literature', slug: 'classic_literature' },
                { label: 'Philosophy', slug: 'philosophy' },
                { label: 'History', slug: 'history' },
                { label: 'Psychology', slug: 'psychology' },
                { label: 'Economics', slug: 'economics' },
              ].map(topic => (
                <button className="u-3e8683a"
                  key={topic.slug}
                  type="button"
                  onClick={() => handleOpenlibLiveSubject(topic.slug)}
                >
                  {topic.label}
                </button>
              ))}
            </div>
          </div>

          {/* Section Header */}
          <div className="lib-section-header">
            <span className="u-48a19c8">
              <LibIcon name={openlibSearchActive ? 'search' : 'openlib'} size={16} />
              <span>
                {openlibSearchActive
                  ? `Open Library Results for "${openlibLiveQ}"`
                  : (openlibSub !== 'All' ? `Open Library · ${openlibSub}` : 'Curated Open Library Masterpieces')
                }
              </span>
            </span>
            <span className="lib-count-badge">
              {openlibSearchActive ? `${openlibLiveResults.length} live results` : `${filteredOpenlibBooks.length} books`}
            </span>
          </div>

          {/* Shimmer Skeleton Loading Indicator */}
          {openlibLoading && (
            <div className="resource-grid" aria-label="Loading books from Open Library" role="status">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="shimmer-card-skeleton">
                  <div className="shimmer-block u-8628574" />
                  <div className="shimmer-block u-5534056" />
                  <div className="shimmer-block u-27f2a6b" />
                  <div className="u-5875c30">
                    <div className="shimmer-block u-5a59099" />
                    <div className="shimmer-block u-5a59099" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Books Results */}
          {!openlibLoading && (
            openlibSearchActive ? (
              openlibLiveResults.length === 0 ? (
                <div className="lib-empty">
                  No books found on Open Library for "{openlibLiveQ}". Try searching another title or author.
                </div>
              ) : (
                <Cards list={openlibLiveResults} saved={saved} toggle={toggle} groupBySubject />
              )
            ) : (
              filteredOpenlibBooks.length === 0 ? (
                <div className="lib-empty">No Open Library books found for subject "{openlibSub}".</div>
              ) : (
                <Cards list={filteredOpenlibBooks} saved={saved} toggle={toggle} groupBySubject={openlibSub === 'All'} />
              )
            )
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════
           BY CATEGORY TAB
      ════════════════════════════════════════════ */}

      {tab === 'category' && (
        <div className="lib-split">
          {/* Category Rail */}
          <div className="lib-class-rail lib-cat-rail">
            <div className="lib-rail-label">Categories</div>
            {cats.map((c) => (
              <button
                key={c}
                className={`lib-class-btn ${activeCat === c ? 'active' : ''}`}
                onClick={() => { setActiveCat(c); }}
              >
                {c}
              </button>
            ))}
          </div>

          {/* Category Panel */}
          <div className="lib-books-panel">
            <div className="lib-section-header">
              <span className="u-48a19c8">
                <LibIcon name="category" size={16} />
                <strong>{activeCat}</strong>
              </span>
              <span className="lib-count-badge">{catResults.length} items</span>
            </div>

            {catResults.length === 0
              ? <div className="lib-empty">No items in this category yet.</div>
              : <Cards list={catResults} saved={saved} toggle={toggle} groupBySubject />
            }
          </div>
        </div>
      )}
    </section>
  );
}

export default Library;
