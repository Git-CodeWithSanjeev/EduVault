'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { items, cats } from '../data/openItems';
import { Cards } from '../components/ResourceGrid';
import { NCERT_CLASSES, subjectIcon, groupByClass } from '../utils/subjectHelpers';
import { searchOpenLibrary, fetchOpenLibrarySubject } from '../services/openLibraryService';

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
    style: { flexShrink: 0 },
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

const getSession = (key, fallback) => {
  if (typeof window === 'undefined') return fallback;
  try {
    return sessionStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
};

/* ── Component ──────────────────────────────────────────────────── */
export function Library({ saved = [], toggle = () => {} }) {
  const [tab, setTab] = useState(() => getSession('eduvault_lib_tab', 'class'));
  const [q, setQ] = useState(() => getSession('eduvault_lib_q', ''));
  const [activeClass, setActiveClass] = useState(() => getSession('eduvault_lib_class', NCERT_CLASSES[11]));
  const [activeCat, setActiveCat] = useState(() => getSession('eduvault_lib_cat', cats[0]));
  const [activeSub, setActiveSub] = useState(() => getSession('eduvault_lib_sub', 'All'));
  const [openstaxSub, setOpenstaxSub] = useState(() => getSession('eduvault_lib_openstax_sub', 'All'));
  const [openlibSub, setOpenlibSub] = useState(() => getSession('eduvault_lib_openlib_sub', 'All'));
  const [openlibLiveQ, setOpenlibLiveQ] = useState('');
  const [openlibLiveResults, setOpenlibLiveResults] = useState([]);
  const [openlibLoading, setOpenlibLoading] = useState(false);
  const [openlibSearchActive, setOpenlibSearchActive] = useState(false);
  const [visibleCount, setVisibleCount] = useState(16);
  const [tabDropdownOpen, setTabDropdownOpen] = useState(false);

  const TAB_OPTIONS = [
    { id: 'class', label: 'By Class (NCERT)', icon: 'class' },
    { id: 'openstax', label: 'OpenStax College', icon: 'openstax' },
    { id: 'openlib', label: 'Open Library', icon: 'openlib' },
    { id: 'category', label: 'By Category', icon: 'category' },
  ];

  const currentTabObj = TAB_OPTIONS.find((t) => t.id === tab) || TAB_OPTIONS[0];

  useEffect(() => {
    sessionStorage.setItem('eduvault_lib_tab', tab);
  }, [tab]);

  useEffect(() => {
    sessionStorage.setItem('eduvault_lib_q', q);
  }, [q]);

  useEffect(() => {
    sessionStorage.setItem('eduvault_lib_class', activeClass);
  }, [activeClass]);

  useEffect(() => {
    sessionStorage.setItem('eduvault_lib_cat', activeCat);
  }, [activeCat]);

  useEffect(() => {
    sessionStorage.setItem('eduvault_lib_sub', activeSub);
  }, [activeSub]);

  useEffect(() => {
    sessionStorage.setItem('eduvault_lib_openstax_sub', openstaxSub);
  }, [openstaxSub]);

  useEffect(() => {
    sessionStorage.setItem('eduvault_lib_openlib_sub', openlibSub);
  }, [openlibSub]);

  /* ─── OPEN LIBRARY tab data ─── */
  const openlibBooksList = useMemo(() => items.filter(x => x.source === 'Open Library'), []);
  const openlibSubjects = useMemo(() => {
    const set = new Set(openlibBooksList.map(b => b.subject).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [openlibBooksList]);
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
      setOpenlibLiveResults(res.docs || []);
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
      setOpenlibLiveResults(res.works || []);
    } catch (err) {
      console.warn('Open Library subject fetch failed:', err);
    } finally {
      setOpenlibLoading(false);
    }
  }, []);

  /* ─── OPENSTAX tab data ─── */
  const openstaxBooksList = useMemo(() => items.filter(x => x.source === 'OpenStax'), []);
  const openstaxSubjects = useMemo(() => {
    const set = new Set(openstaxBooksList.map(b => b.subject).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [openstaxBooksList]);
  const filteredOpenstaxBooks = useMemo(() => {
    if (openstaxSub === 'All') return openstaxBooksList;
    return openstaxBooksList.filter(b => b.subject === openstaxSub);
  }, [openstaxBooksList, openstaxSub]);

  /* ─── SEARCH tab filter ─── */
  const searchResults = useMemo(() => {
    if (!q.trim()) return [];
    const lq = q.toLowerCase();
    return items.filter((x) =>
      Object.values(x).join(' ').toLowerCase().includes(lq)
    );
  }, [q]);

  /* ─── CLASS tab data ─── */
  const ncertOnly  = useMemo(() => items.filter(x => x.source === 'NCERT'), []);
  const classGroup = useMemo(() => groupByClass(ncertOnly), [ncertOnly]);
  const classBooks = useMemo(() => {
    const subjectMap = classGroup[activeClass] || {};
    if (activeSub === 'All') return Object.values(subjectMap).flat();
    return subjectMap[activeSub] || [];
  }, [classGroup, activeClass, activeSub]);
  const classSubjects = useMemo(() => {
    const subjectMap = classGroup[activeClass] || {};
    return ['All', ...Object.keys(subjectMap).sort()];
  }, [classGroup, activeClass]);

  /* ─── CATEGORY tab data ─── */
  const catResults = useMemo(() => {
    const slug = activeCat.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
    return items.filter(x => {
      const xSlug = (x.category || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (xSlug === slug) return true;
      // fallback subject-based match
      if (slug === 'science') return ['Physics','Chemistry','Biology','Mathematics','Science','Environmental Science','Astronomy'].includes(x.subject);
      if (slug === 'computer-science-it') return ['Computer Science','Informatics Practices'].includes(x.subject);
      if (slug === 'arts-humanities') return ['History','Geography','Political Science','Economics','Sociology','Psychology','Philosophy','Literature & Classics'].includes(x.subject);
      if (slug === 'board-books') return x.source === 'NCERT';
      if (slug === 'undergraduate-ug') return x.level === 'Undergraduate' || x.source === 'OpenStax' || x.source === 'Open Library';
      return false;
    }).slice(0, visibleCount);
  }, [activeCat, visibleCount]);


  const [libFilterOpen, setLibFilterOpen] = useState(false);

  // Active filter subject depending on current tab
  const currentActiveSub = tab === 'openlib' ? openlibSub : (tab === 'openstax' ? openstaxSub : (tab === 'class' ? activeSub : 'All'));
  const currentSubjectList = tab === 'openlib' ? openlibSubjects : (tab === 'openstax' ? openstaxSubjects : (tab === 'class' ? classSubjects : []));

  const handleSelectSubject = (sub) => {
    if (tab === 'openlib') {
      setOpenlibSub(sub);
      setOpenlibSearchActive(false);
    } else if (tab === 'openstax') {
      setOpenstaxSub(sub);
    } else if (tab === 'class') {
      setActiveSub(sub);
    }
    setLibFilterOpen(false);
  };

  const handleClearSubject = () => {
    if (tab === 'openlib') {
      setOpenlibSub('All');
      setOpenlibSearchActive(false);
    } else if (tab === 'openstax') {
      setOpenstaxSub('All');
    } else if (tab === 'class') {
      setActiveSub('All');
    }
  };

  return (
    <section className="lib-page">
      {/* ── Hero Header ── */}
      <div className="lib-hero">
        <p className="eyebrow">RESOURCE LIBRARY</p>
        <h1 className="lib-hero-title">Free Books &amp; Study Material</h1>
        <p className="lib-hero-sub">
          {items.length}+ verified free textbooks · NCERT · OpenStax · Open License
        </p>

        {/* Integrated Toolbar: Filter Button on Left, Circled Source Tabs to the Right */}
        <div className="lib-toolbar-strip">
          {/* 1. Filter Button & Clear Button */}
          {(currentSubjectList.length > 1 || tab === 'class') && (
            <div className="lib-filter-btn-group">
              <button
                type="button"
                onClick={() => setLibFilterOpen(!libFilterOpen)}
                className={`lib-filter-pill-btn ${currentActiveSub !== 'All' ? 'active' : ''}`}
                aria-expanded={libFilterOpen}
                aria-label="Filter options dropdown"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                <span>
                  {currentActiveSub === 'All' ? 'All Subjects' : currentActiveSub}
                </span>
                <LibIcon name={libFilterOpen ? 'chevron-up' : 'chevron-down'} />
              </button>

              {/* Clear Filter button if a subject is active */}
              {currentActiveSub !== 'All' && (
                <button
                  type="button"
                  onClick={handleClearSubject}
                  className="lib-filter-clear-btn"
                  title="Reset active subject"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <LibIcon name="close" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          )}

          {/* 2. Circled Options: Combined into One Sleek Dropdown */}
          {!q && (
            <div className="lib-tab-dropdown-wrap">
              <button
                type="button"
                onClick={() => {
                  setTabDropdownOpen(!tabDropdownOpen);
                  setLibFilterOpen(false);
                }}
                className={`lib-tab-dropdown-btn ${tabDropdownOpen ? 'active' : ''}`}
                aria-expanded={tabDropdownOpen}
                aria-label="Select source curriculum"
              >
                <LibIcon name={currentTabObj.icon} size={14} />
                <span>{currentTabObj.label}</span>
                <LibIcon name={tabDropdownOpen ? 'chevron-up' : 'chevron-down'} />
              </button>

              {/* Tab Dropdown Menu Popover */}
              {tabDropdownOpen && (
                <>
                  <div
                    onClick={() => setTabDropdownOpen(false)}
                    style={{ position: 'fixed', inset: 0, zIndex: 190 }}
                  />
                  <div className="lib-tab-dropdown-menu">
                    <div style={{ padding: '8px 12px 6px', fontSize: '11px', fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                      Curriculum / Source
                    </div>
                    {TAB_OPTIONS.map((opt) => {
                      const isSelected = tab === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setTab(opt.id);
                            setTabDropdownOpen(false);
                          }}
                          className={`lib-tab-dropdown-item ${isSelected ? 'selected' : ''}`}
                        >
                          <LibIcon name={opt.icon} size={15} />
                          <span style={{ flex: 1, textAlign: 'left', fontWeight: isSelected ? 700 : 500 }}>
                            {opt.label}
                          </span>
                          {isSelected && <span style={{ color: 'var(--accent)', display: 'inline-flex' }}><LibIcon name="check" /></span>}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Floating Dropdown Filter Options Popover */}
        {!q && libFilterOpen && (
          <div className="lib-filter-popover-wrapper">
            <div
              onClick={() => setLibFilterOpen(false)}
              style={{ position: 'fixed', inset: 0, zIndex: 190 }}
            />
            <div className="lib-filter-popover-panel">
                {/* 0. CURRICULUM / SOURCE SWITCHER */}
                <div style={{ marginBottom: '14px', paddingBottom: '12px', borderBottom: '1px solid rgba(13, 148, 136, 0.12)' }}>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--muted)', letterSpacing: '0.4px', textTransform: 'uppercase', marginBottom: '8px' }}>
                    Curriculum / Source
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {TAB_OPTIONS.map((opt) => {
                      const isSelected = tab === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setTab(opt.id);
                          }}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '16px',
                            fontSize: '12px',
                            fontWeight: isSelected ? 800 : 600,
                            cursor: 'pointer',
                            background: isSelected ? 'var(--p)' : 'var(--tonal)',
                            color: isSelected ? 'var(--on-primary)' : 'var(--ink)',
                            border: isSelected ? '1px solid var(--p)' : '1px solid var(--line)',
                            transition: 'all 0.15s ease',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <LibIcon name={isSelected ? 'check' : opt.icon} size={13} />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 1. FILTER BY CLASS SECTION (NCERT) */}
                {tab === 'class' && (
                  <div style={{ marginBottom: '14px', paddingBottom: '12px', borderBottom: '1px solid rgba(13, 148, 136, 0.12)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--muted)', letterSpacing: '0.4px', textTransform: 'uppercase' }}>
                        Filter By Class ({activeClass})
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '6px',
                        maxHeight: '220px',
                        overflowY: 'auto',
                        padding: '2px',
                      }}
                    >
                      {NCERT_CLASSES.map((cls) => {
                        const isClsActive = activeClass === cls;
                        return (
                          <button
                            key={cls}
                            type="button"
                            onClick={() => {
                              setActiveClass(cls);
                              setActiveSub('All');
                            }}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '16px',
                              fontSize: '12px',
                              fontWeight: isClsActive ? 800 : 600,
                              cursor: 'pointer',
                              background: isClsActive ? 'var(--p)' : 'var(--tonal)',
                              color: isClsActive ? 'var(--on-primary)' : 'var(--ink)',
                              border: isClsActive ? '1px solid var(--p)' : '1px solid var(--line)',
                              transition: 'all 0.15s ease',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            {isClsActive && <LibIcon name="check" />}
                            <span>{cls}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2. FILTER BY SUBJECT SECTION */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--muted)', letterSpacing: '0.4px', textTransform: 'uppercase' }}>
                    Select Subject ({currentSubjectList.length})
                  </span>
                  {currentActiveSub !== 'All' && (
                    <button
                      type="button"
                      onClick={handleClearSubject}
                      style={{
                        background: 'none',
                        border: 0,
                        color: 'var(--p)',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Reset to All
                    </button>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '6px',
                    maxHeight: '320px',
                    overflowY: 'auto',
                    padding: '2px',
                  }}
                >
                  {currentSubjectList.map((s) => {
                    const isActive = currentActiveSub === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => handleSelectSubject(s)}
                        style={{
                          padding: '7px 13px',
                          borderRadius: '20px',
                          fontSize: '12px',
                          fontWeight: isActive ? 700 : 600,
                          cursor: 'pointer',
                          background: isActive ? 'var(--p)' : 'var(--surface-subtle)',
                          color: isActive ? 'var(--on-primary)' : 'var(--ink)',
                          border: isActive ? '1px solid var(--p)' : '1px solid var(--line)',
                          transition: 'all 0.15s ease',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        {isActive && <LibIcon name="check" />}
                        <span>{s}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
      </div>

      {/* ════════════════════════════════════════════
           SEARCH RESULTS
      ════════════════════════════════════════════ */}
      {tab === 'search' && (
        <div className="lib-content">
          <div className="lib-section-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <LibIcon name="search" size={16} />
              <span>Search results for &ldquo;<strong>{q}</strong>&rdquo;</span>
            </span>
            <span className="lib-count-badge">{searchResults.length} found</span>
          </div>
          {searchResults.length === 0
            ? <div className="lib-empty">No results found. Try a different term.</div>
            : <Cards list={searchResults} saved={saved} toggle={toggle} />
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <span style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 600 }}>Active Subject Filter:</span>
              <span style={{
                padding: '6px 14px',
                background: 'var(--p)',
                color: 'var(--on-primary)',
                borderRadius: 'var(--radius-md)',
                fontSize: '12px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}>
                <LibIcon name="class" size={13} />
                <span>{activeSub}</span>
                <button
                  type="button"
                  onClick={() => setActiveSub('All')}
                  style={{ background: 'none', border: 0, color: 'var(--on-primary)', cursor: 'pointer', padding: '2px', display: 'inline-flex', alignItems: 'center', marginLeft: '2px' }}
                  aria-label="Remove active subject filter"
                  title="Remove filter"
                >
                  <LibIcon name="close" />
                </button>
              </span>
            </div>
          )}

          <div className="lib-section-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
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
            : <Cards list={classBooks} saved={saved} toggle={toggle} />
          }
        </div>
      )}

      {/* ════════════════════════════════════════════
           OPENSTAX TAB
      ════════════════════════════════════════════ */}
      {tab === 'openstax' && (
        <div className="lib-content">
          {openstaxSub !== 'All' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <span style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 600 }}>Active Subject Filter:</span>
              <span style={{
                padding: '6px 14px',
                background: 'var(--p)',
                color: 'var(--on-primary)',
                borderRadius: 'var(--radius-md)',
                fontSize: '12px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}>
                <LibIcon name="openstax" size={13} />
                <span>{openstaxSub}</span>
                <button
                  type="button"
                  onClick={() => setOpenstaxSub('All')}
                  style={{ background: 'none', border: 0, color: 'var(--on-primary)', cursor: 'pointer', padding: '2px', display: 'inline-flex', alignItems: 'center', marginLeft: '2px' }}
                  aria-label="Remove OpenStax subject filter"
                  title="Remove filter"
                >
                  <LibIcon name="close" />
                </button>
              </span>
            </div>
          )}

          <div className="lib-section-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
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
            <Cards list={filteredOpenstaxBooks} saved={saved} toggle={toggle} />
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════
           OPEN LIBRARY TAB (GLOBAL DIGITAL ARCHIVE)
      ════════════════════════════════════════════ */}
      {tab === 'openlib' && (
        <div className="lib-content">
          {/* Open Library Banner & Live Search Bar */}
          <div style={{
            background: 'var(--surface-subtle)',
            border: '1px solid var(--line)',
            borderRadius: 'var(--radius-xl)',
            padding: '20px 24px',
            marginBottom: '24px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span style={{ color: 'var(--accent)', display: 'inline-flex' }}>
                    <LibIcon name="openlib" size={20} />
                  </span>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: 'var(--ink)' }}>
                    Open Library Digital Catalog
                  </h3>
                  <span className="home-bento-track-badge">
                    Internet Archive
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--muted)', maxWidth: '650px' }}>
                  Explore iconic textbooks, public domain masterpieces, scientific treatises, and millions of digitized editions with full cover artwork and digital reader integration.
                </p>
              </div>

              {/* Reset to Curated Masterpieces */}
              {openlibSearchActive && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenlibSearchActive(false);
                    setOpenlibLiveQ('');
                    setOpenlibLiveResults([]);
                  }}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: 'var(--card)',
                    color: 'var(--ink)',
                    border: '1px solid var(--line)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  ← Back to Curated Masterpieces
                </button>
              )}
            </div>

            {/* Live Search Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleOpenlibLiveSearch();
              }}
              style={{ display: 'flex', gap: '10px', maxWidth: '640px' }}
            >
              <input
                type="text"
                value={openlibLiveQ}
                onChange={(e) => setOpenlibLiveQ(e.target.value)}
                placeholder="Live search millions of books on Open Library (e.g., Deep Learning, Plato, Einstein)..."
                style={{
                  flex: 1,
                  padding: '11px 16px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--line)',
                  fontSize: '13.5px',
                  background: 'var(--card)',
                  color: 'var(--ink)',
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                disabled={openlibLoading}
                style={{
                  padding: '11px 20px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--p)',
                  color: 'var(--on-primary)',
                  fontWeight: 700,
                  fontSize: '13.5px',
                  border: 0,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {openlibLoading ? 'Searching…' : 'Search API ↗'}
              </button>
            </form>

            {/* Quick Topic Chips */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '14px', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase' }}>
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
                <button
                  key={topic.slug}
                  type="button"
                  onClick={() => handleOpenlibLiveSubject(topic.slug)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '12px',
                    fontWeight: 600,
                    background: 'var(--card)',
                    border: '1px solid var(--line)',
                    color: 'var(--ink)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {topic.label}
                </button>
              ))}
            </div>
          </div>

          {/* Section Header */}
          <div className="lib-section-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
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
                  <div className="shimmer-block" style={{ width: '100%', aspectRatio: '3 / 4' }} />
                  <div className="shimmer-block" style={{ width: '82%', height: '14px' }} />
                  <div className="shimmer-block" style={{ width: '58%', height: '11px' }} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '4px' }}>
                    <div className="shimmer-block" style={{ height: '30px' }} />
                    <div className="shimmer-block" style={{ height: '30px' }} />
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
                <Cards list={openlibLiveResults} saved={saved} toggle={toggle} />
              )
            ) : (
              filteredOpenlibBooks.length === 0 ? (
                <div className="lib-empty">No Open Library books found for subject "{openlibSub}".</div>
              ) : (
                <Cards list={filteredOpenlibBooks} saved={saved} toggle={toggle} />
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
                onClick={() => { setActiveCat(c); setVisibleCount(16); }}
              >
                {c}
              </button>
            ))}
          </div>

          {/* Category Panel */}
          <div className="lib-books-panel">
            <div className="lib-section-header">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <LibIcon name="category" size={16} />
                <strong>{activeCat}</strong>
              </span>
              <span className="lib-count-badge">{catResults.length} items</span>
            </div>

            {catResults.length === 0
              ? <div className="lib-empty">No items in this category yet.</div>
              : <Cards list={catResults} saved={saved} toggle={toggle} />
            }

            {/* Load more */}
            {items.filter(x => {
              const slug = activeCat.toLowerCase().replace(/[^a-z0-9]+/g, '-');
              const xSlug = (x.category || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
              return xSlug === slug;
            }).length > visibleCount && (
              <div className="load-more-wrap">
                <button className="load-more-btn" onClick={() => setVisibleCount(v => v + 16)}>
                  Load More ↓
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default Library;
