'use client';

import React, { useState, useMemo, useEffect, useRef, useDeferredValue } from 'react';
import { usePathname } from 'next/navigation';
import { Link, NavLink, useNavigate } from '../utils/router';
import { useAuth } from '../context/AuthContext';
import { useSearchIndex } from '../hooks/useSearchIndex';
import { rankSearch } from '../lib/catalog';
import { BrandLogo } from './BrandLogo';
import { AvatarImage } from './AvatarImage';

export function Shell({ children, welcomeMsg }) {
  const { user, isLoggedIn, loading, isAuthLoading, logout } = useAuth();
  const authBusy = isAuthLoading || loading;
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchTab, setSearchTab] = useState('all'); // 'all', 'books', 'videos', 'ncert'
  const [activeIndex, setActiveIndex] = useState(0);
  const [themeMode, setThemeMode] = useState('light');
  const pathname = usePathname() || '/';
  const userMenuRef = useRef(null);
  const drawerRef = useRef(null);
  const searchModalRef = useRef(null);
  const authModalRef = useRef(null);

  // Reusable keyboard focus trap + focus restoration for dialogs/drawers
  useEffect(() => {
    const activeContainer = searchModalOpen
      ? searchModalRef.current
      : authPrompt
        ? authModalRef.current
        : drawerOpen
          ? drawerRef.current
          : null;
    if (!activeContainer) return;

    const previouslyFocused = document.activeElement;
    const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

    // Focus first control inside drawer/auth modal if nothing inside is focused yet
    if (!activeContainer.contains(document.activeElement)) {
      const first = activeContainer.querySelector(selector);
      if (first && typeof first.focus === 'function') first.focus();
    }

    const handleTrapKeyDown = (e) => {
      if (e.key !== 'Tab') return;
      const focusable = Array.from(activeContainer.querySelectorAll(selector)).filter(
        (el) => el.offsetParent !== null
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !activeContainer.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !activeContainer.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleTrapKeyDown);
    return () => {
      document.removeEventListener('keydown', handleTrapKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [searchModalOpen, authPrompt, drawerOpen]);

  // Sync theme preference (light / dark) with documentElement & localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('eduvault-theme');
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const resolved = saved === 'dark' || saved === 'light' ? saved : (prefersDark ? 'dark' : 'light');
      setThemeMode(resolved);
      if (saved === 'dark' || saved === 'light') {
        document.documentElement.dataset.theme = saved;
      }
    } catch {
      // ignore storage access errors
    }
  }, []);

  const toggleTheme = () => {
    const next = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    try {
      document.documentElement.dataset.theme = next;
      localStorage.setItem('eduvault-theme', next);
      window.dispatchEvent(new CustomEvent('eduvault-theme-change', { detail: { theme: next } }));
    } catch {
      // ignore storage access errors
    }
  };

  // Close user dropdown menu when tapping/clicking anywhere outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (menuOpen && userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [menuOpen]);

  const [recentSearches, setRecentSearches] = useState([]);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('eduvault_recent_searches');
      if (saved) setRecentSearches(JSON.parse(saved));
    } catch {}
  }, []);

  const saveRecentSearch = (term) => {
    if (!term || !term.trim()) return;
    const clean = term.trim();
    setRecentSearches((prev) => {
      const filtered = prev.filter((s) => s.toLowerCase() !== clean.toLowerCase());
      const updated = [clean, ...filtered].slice(0, 6);
      try {
        localStorage.setItem('eduvault_recent_searches', JSON.stringify(updated));
      } catch (err) {
        console.error(err);
      }
      return updated;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem('eduvault_recent_searches');
    } catch (err) {
      console.error(err);
    }
  };

  const closeDrawer = () => setDrawerOpen(false);
  const isReaderRoute = pathname.startsWith('/read/');

  // Global listeners (Keyboard shortcut Ctrl+K/Cmd+K, Escape to close, open-search-modal, open-auth-prompt)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSearchModalOpen(false);
        setDrawerOpen(false);
        setAuthPrompt(null);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    };
    const handleCustomOpen = () => setSearchModalOpen(true);
    const handleAuthPrompt = (e) => setAuthPrompt(e.detail || {});

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('open-search-modal', handleCustomOpen);
    window.addEventListener('open-auth-prompt', handleAuthPrompt);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('open-search-modal', handleCustomOpen);
      window.removeEventListener('open-auth-prompt', handleAuthPrompt);
    };
  }, []);

  const { index: searchIndex, status: searchIndexStatus } = useSearchIndex(searchModalOpen);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const rawSearchResults = useMemo(() => {
    if (!deferredSearchQuery.trim() || searchIndex.length === 0) return [];
    const pool = searchTab === 'all'
      ? searchIndex
      : searchIndex.filter((r) => (searchTab === 'books' ? r.type !== 'video' : r.type === searchTab));
    return rankSearch(pool, deferredSearchQuery, 20);
  }, [deferredSearchQuery, searchIndex, searchTab]);

  const searchResults = useMemo(() => {
    if (searchTab === 'books') return rawSearchResults.filter((r) => r.type === 'book' || r.type === 'ncert').slice(0, 16);
    if (searchTab === 'videos') return rawSearchResults.filter((r) => r.type === 'video').slice(0, 16);
    if (searchTab === 'ncert') return rawSearchResults.filter((r) => r.type === 'ncert').slice(0, 16);
    return rawSearchResults.slice(0, 20);
  }, [rawSearchResults, searchTab]);

  useEffect(() => {
    setActiveIndex(0);
  }, [searchQuery, searchTab]);

  // Handle arrow key navigation in search modal
  const handleModalKeyDown = (e) => {
    if (!searchModalOpen || searchResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % searchResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = searchResults[activeIndex];
      if (selected) {
        saveRecentSearch(searchQuery);
        setSearchModalOpen(false);
        navigate(selected.url);
      }
    }
  };

  return (
    <>
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      {isReaderRoute ? (
        <main id="main-content" className="reader-page-main u-3ecd543">
          {children}
        </main>
      ) : (
        <div className="app-canvas-wrap">
          <div className="app-viewport-card">
            {/* ─── 1. MAIN WEBSITE HEADER ─── */}
            <header>
              <Link className="logo" to="/" aria-label="EduVault Home">
                <BrandLogo />
              </Link>

              {/* Desktop Navigation in soft floating pill container */}
              <nav className="nav-pill-group" aria-label="Primary navigation">
                <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
                  <svg className="u-db2f629" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                  <span>Home</span>
                </NavLink>
                <NavLink to="/library">Library</NavLink>
                <NavLink to="/categories">Categories</NavLink>
                <NavLink to="/videos">Videos</NavLink>
                <NavLink to="/my-library">My Library</NavLink>
              </nav>

              <div className="head-actions u-79499fc">
                <div className="head-icon-group" role="group" aria-label="Appearance and search">
                {/* Theme Toggle Button (Light / Dark) */}
                <button
                  type="button"
                  className="nav-search-circle-btn nav-theme-btn"
                  onClick={toggleTheme}
                  title={themeMode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                  aria-label={themeMode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                  aria-pressed={themeMode === 'dark'}
                >
                  {themeMode === 'dark' ? (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="5" />
                      <line x1="12" y1="1" x2="12" y2="3" />
                      <line x1="12" y1="21" x2="12" y2="23" />
                      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                      <line x1="1" y1="12" x2="3" y2="12" />
                      <line x1="21" y1="12" x2="23" y2="12" />
                      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                    </svg>
                  ) : (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                    </svg>
                  )}
                </button>

                {/* Circular Search Icon Button */}
                <button
                  type="button"
                  className="nav-search-circle-btn nav-search-btn"
                  onClick={() => setSearchModalOpen(true)}
                  title="Search resources (Ctrl+K)"
                  aria-label="Search resources"
                  aria-keyshortcuts="Control+K Meta+K"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <line x1="20" y1="20" x2="16.2" y2="16.2" />
                  </svg>
                  <kbd className="nav-search-kbd" aria-hidden="true">Ctrl K</kbd>
                </button>
                </div>

                {/* Desktop & Tablet Auth Actions */}
                <div className="desktop-auth-group">
                  {authBusy ? (
                    <div className="auth-nav-skeleton" title="Verifying session…">
                      <div className="nav-skeleton-spinner" />
                    </div>
                  ) : isLoggedIn && user ? (
                    <div className="user-menu-wrap u-d461c96" ref={userMenuRef}>
                      <button
                        type="button"
                        className="user-profile-btn"
                        onClick={() => setMenuOpen(!menuOpen)}
                        aria-label="User Profile Menu"
                        aria-expanded={menuOpen}
                        aria-haspopup="menu"
                      >
                        {user.avatar && typeof user.avatar === 'string' && user.avatar.startsWith('http') ? (
                          <AvatarImage
                            src={user.avatar}
                            alt={user.name}
                            size={32}
                            className="user-avatar-img"
                          />
                        ) : (
                          <span className="user-avatar-icon" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                              <path d="M6 12v5c3 3 9 3 12 0v-5" />
                            </svg>
                          </span>
                        )}
                        <strong className="user-name-label">{user.name}</strong>
                        <svg className="user-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>

                      {menuOpen && (
                        <>
                          <div
                            className="user-dropdown-backdrop u-8b4d7eb"
                            onClick={() => setMenuOpen(false)}
                          />
                          <div className="user-dropdown u-de54f12" onClick={() => setMenuOpen(false)}>
                            <div className="user-dropdown-header u-4f24043">
                              {user.avatar && typeof user.avatar === 'string' && user.avatar.startsWith('http') ? (
                                <AvatarImage
                                  src={user.avatar}
                                  alt={user.name}
                                  size={42}
                                  className="user-avatar-img u-88cb9cc"
                                />
                              ) : (
                                <span className="u-cf3fdb9">{user.avatar || '🎓'}</span>
                              )}
                              <div className="u-3433e91">
                                <p className="u-afafd5b">{user.name}</p>
                                <small className="u-17ea0ad">{user.email}</small>
                              </div>
                            </div>
                            <div className="user-dropdown-body u-4d818db">
                              <Link to="/profile" className="user-dropdown-item u-d134655">
                                Account &amp; Profile
                              </Link>
                              <Link to="/my-library" className="user-dropdown-item u-d134655">
                                Saved Wishlist
                              </Link>
                              <Link to="/contribute" className="user-dropdown-item u-d134655">
                                Contribute Books
                              </Link>
                              <button className="user-dropdown-item logout u-d134655" onClick={logout}>
                                Sign Out
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="u-c6fbc5a">
                      <Link to="/login" className="nav-login-link">
                        Log in
                      </Link>
                      <Link to="/register" className="nav-signup-btn">
                        Sign Up
                      </Link>
                    </div>
                  )}
                </div>

                {/* Hamburger Menu Toggle Button for Mobile & Tablet (<1024px) */}
                <button
                  type="button"
                  className="mobile-nav-toggle"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open Mobile Navigation Menu"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="4" y1="7" x2="20" y2="7" />
                    <line x1="4" y1="12" x2="20" y2="12" />
                    <line x1="4" y1="17" x2="20" y2="17" />
                  </svg>
                </button>
              </div>
            </header>

            {welcomeMsg && <div className="welcome-back">{welcomeMsg}</div>}
            
            <main className="u-2475f28" id="main-content">
              {children}
            </main>

            {/* Footer inside viewport card */}
            <footer className="main-site-footer">
              <div className="footer-brand-tagline">
                <span className="footer-brand-name">EduVault</span>
              </div>

              <div className="footer-links-group">
                <Link to="/library" className="footer-link">Library</Link>
                <Link to="/videos" className="footer-link">Videos</Link>
                <Link to="/categories" className="footer-link">Categories</Link>
                <Link to="/contribute" className="footer-link">Contribute</Link>
                <Link to="/about" className="footer-link">About</Link>
                <Link to="/privacy" className="footer-link">Privacy</Link>
                <Link to="/terms" className="footer-link">Terms</Link>
                <Link to="/disclaimer" className="footer-link">Disclaimer</Link>
                <Link to="/copyright" className="footer-link">Copyright</Link>
                <Link to="/contact" className="footer-link">Contact</Link>
                <Link
                  to="/admin"
                  className="footer-admin-btn"
                  title="EduVault Admin Console"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 21.2s7.5-3.7 7.5-9.4V5.4L12 2.6 4.5 5.4v6.4c0 5.7 7.5 9.4 7.5 9.4z" fill="currentColor" fillOpacity="0.18" />
                    <path d="m8.8 12.1 2.2 2.2 4.3-4.4" />
                  </svg>
                  <span>Admin</span>
                </Link>
              </div>
            </footer>
          </div>

          {/* Mobile Bottom Navigation Bar (< 768px) */}
          <div className="mobile-bottom-nav">
            <NavLink to="/" end className={`bottom-nav-item ${pathname === '/' ? 'active' : ''}`}>
              <span className="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4.5 10.6 12 4.4l7.5 6.2V19a1.4 1.4 0 0 1-1.4 1.4h-4.2v-5.6H10.1v5.6H5.9A1.4 1.4 0 0 1 4.5 19z" />
                </svg>
              </span>
              <span>Home</span>
            </NavLink>
            <NavLink to="/library" className={`bottom-nav-item ${pathname === '/library' ? 'active' : ''}`}>
              <span className="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 6.6c-1.7-1.2-4-1.8-6.8-1.8v12.8c2.8 0 5.1.6 6.8 1.8 1.7-1.2 4-1.8 6.8-1.8V4.8c-2.8 0-5.1.6-6.8 1.8z" />
                  <path d="M12 6.6v12.8" />
                </svg>
              </span>
              <span>Library</span>
            </NavLink>
            <NavLink to="/videos" className={`bottom-nav-item ${pathname.startsWith('/video') ? 'active' : ''}`}>
              <span className="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="8.2" />
                  <path d="M10.4 9.1v5.8L15.6 12z" />
                </svg>
              </span>
              <span>Videos</span>
            </NavLink>
            <NavLink to="/categories" className={`bottom-nav-item ${pathname.startsWith('/category') || pathname === '/categories' ? 'active' : ''}`}>
              <span className="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="4.2" y="4.2" width="6.2" height="6.2" rx="1.5" />
                  <rect x="13.6" y="4.2" width="6.2" height="6.2" rx="1.5" />
                  <rect x="13.6" y="13.6" width="6.2" height="6.2" rx="1.5" />
                  <rect x="4.2" y="13.6" width="6.2" height="6.2" rx="1.5" />
                </svg>
              </span>
              <span>Categories</span>
            </NavLink>
            <NavLink to="/my-library" className={`bottom-nav-item ${pathname === '/my-library' ? 'active' : ''}`}>
              <span className="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7 4.5h10A1.5 1.5 0 0 1 18.5 6v14.2l-6.5-3.8-6.5 3.8V6A1.5 1.5 0 0 1 7 4.5z" />
                </svg>
              </span>
              <span>Saved</span>
            </NavLink>
            <NavLink to={isLoggedIn ? "/profile" : "/login"} className={`bottom-nav-item ${pathname === '/profile' || pathname === '/login' ? 'active' : ''}`}>
              <span className="nav-icon">
                {authBusy ? (
                  <div className="nav-skeleton-spinner u-e68a8ee" />
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="8.1" r="3.2" />
                    <path d="M5.8 19.1c.9-3 3.2-4.6 6.2-4.6s5.3 1.6 6.2 4.6" />
                  </svg>
                )}
              </span>
              <span>{authBusy ? 'Checking…' : (isLoggedIn ? 'Profile' : 'Log In')}</span>
            </NavLink>
          </div>
        </div>
      )}

      {/* ─── 4. MOBILE NAVIGATION DRAWER (Slide-out menu for mobile & tablet) ─── */}
      {drawerOpen && (
        <>
          <div className="mobile-drawer-overlay" onClick={closeDrawer} />
          <aside ref={drawerRef} className="mobile-drawer" role="dialog" aria-modal="true" aria-label="Mobile Navigation Menu">
            <div className="mobile-drawer-header">
              <Link className="logo" to="/" onClick={closeDrawer} aria-label="EduVault Home">
                <BrandLogo />
              </Link>
              <button className="u-b8dd398"
                type="button"
                onClick={closeDrawer}
                aria-label="Close Mobile Navigation Menu"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="mobile-drawer-nav" role="navigation">
              <NavLink to="/" onClick={closeDrawer}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
                <span>Home</span>
              </NavLink>
              <NavLink to="/library" onClick={closeDrawer}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  <line x1="9" y1="7" x2="15" y2="7" />
                  <line x1="9" y1="11" x2="13" y2="11" />
                </svg>
                <span>Library</span>
              </NavLink>
              <NavLink to="/videos" onClick={closeDrawer}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="20" height="18" rx="4" />
                  <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none" />
                </svg>
                <span>Videos</span>
              </NavLink>
              <NavLink to="/categories" onClick={closeDrawer}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                </svg>
                <span>Categories</span>
              </NavLink>
              <NavLink to="/my-library" onClick={closeDrawer}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
                <span>My Library</span>
              </NavLink>

              <button className="u-d0e179a"
                type="button"
                onClick={() => {
                  closeDrawer();
                  setSearchModalOpen(true);
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span>Search Books &amp; Videos</span>
              </button>
              <button className="u-330f830"
                type="button"
                onClick={toggleTheme}
                aria-label={themeMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {themeMode === 'dark' ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="5" />
                    <line x1="12" y1="1" x2="12" y2="3" />
                    <line x1="12" y1="21" x2="12" y2="23" />
                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                    <line x1="1" y1="12" x2="3" y2="12" />
                    <line x1="21" y1="12" x2="23" y2="12" />
                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                )}
                <span>{themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
              </button>

              {authBusy ? (
                <div className="u-3e64b04">
                  <div className="nav-skeleton-spinner u-a1c8eab" />
                  <span className="u-1ad7545">Verifying session…</span>
                </div>
              ) : isLoggedIn && user ? (
                <>
                  <NavLink className="u-b87ca32" to="/profile" onClick={closeDrawer}>
                    {user.avatar && typeof user.avatar === 'string' && user.avatar.startsWith('http') ? (
                      <AvatarImage
                        src={user.avatar}
                        alt={user.name}
                        size={22}
                        className="user-avatar-img"
                      />
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    )}
                    <span>Account &amp; Profile ({user.name})</span>
                  </NavLink>
                  <button className="u-26e82ee"
                    onClick={() => {
                      logout();
                      closeDrawer();
                    }}
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <div className="u-314c528">
                  <Link
                    className="drawer-auth-btn primary"
                    to="/login"
                    onClick={closeDrawer}
                  >
                    Sign In
                  </Link>
                  <Link
                    className="drawer-auth-btn secondary"
                    to="/register"
                    onClick={closeDrawer}
                  >
                    Create Account
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </>
      )}

      {/* ─── 5. GLOBAL SPOTLIGHT SEARCH MODAL OVERLAY ─── */}
      {searchModalOpen && (
        <div
          className="global-search-modal-overlay"
          onClick={() => setSearchModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Search EduVault resources"
        >
          <div
            ref={searchModalRef}
            className="global-search-modal-card"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleModalKeyDown}
          >
            <div className="global-search-modal-header">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                id="global-search"
                name="global-search"
                type="search"
                className="global-search-modal-input"
                placeholder="Search textbooks, NCERT classes, video courses..."
                aria-label="Search textbooks, NCERT classes, video courses"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-input-clear-btn"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear Search Input"
                  title="Clear text"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}
              <button
                type="button"
                className="global-search-modal-close"
                onClick={() => setSearchModalOpen(false)}
                aria-label="Close Modal"
                title="Close (Esc)"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Filter Category Tabs */}
            <div className="global-search-tabs" role="tablist" aria-label="Search category filter">
              <button
                type="button"
                role="tab"
                aria-selected={searchTab === 'all'}
                className={`global-search-tab-btn ${searchTab === 'all' ? 'active' : ''}`}
                onClick={() => setSearchTab('all')}
              >
                All
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={searchTab === 'books'}
                className={`global-search-tab-btn ${searchTab === 'books' ? 'active' : ''} u-9152757`}
                onClick={() => setSearchTab('books')}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
                <span>Books</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={searchTab === 'videos'}
                className={`global-search-tab-btn ${searchTab === 'videos' ? 'active' : ''} u-9152757`}
                onClick={() => setSearchTab('videos')}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="4" width="20" height="16" rx="3" />
                  <polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none" />
                </svg>
                <span>Video Courses</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={searchTab === 'ncert'}
                className={`global-search-tab-btn ${searchTab === 'ncert' ? 'active' : ''} u-9152757`}
                onClick={() => setSearchTab('ncert')}
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
                <span>NCERT</span>
              </button>
            </div>

            <div className="global-search-modal-body">
              {!searchQuery && (
                <div>
                  {recentSearches.length > 0 && (
                    <div className="u-87c136d">
                      <div className="u-5c9f90e">
                        <span className="u-ef80ea0">
                          RECENT SEARCHES
                        </span>
                        <button className="u-ccd253b"
                          type="button"
                          onClick={clearRecentSearches}
                        >
                          Clear History
                        </button>
                      </div>
                      <div className="global-search-chip-group u-da12f28">
                        {recentSearches.map((term) => (
                          <button
                            key={term}
                            type="button"
                            className="global-search-chip u-f2f12e0"
                            onClick={() => setSearchQuery(term)}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <circle cx="12" cy="12" r="10" />
                              <polyline points="12 6 12 12 16 14" />
                            </svg>
                            <span>{term}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="u-7293358">
                    POPULAR TRENDING SEARCHES
                  </div>
                  <div className="global-search-chip-group">
                    {['Class 12 Physics', 'Chemistry NCERT', 'Mathematics', 'Biology', 'Python Programming', 'CodeWithHarry', 'Class 10 Science'].map((term) => (
                      <button
                        key={term}
                        type="button"
                        className="global-search-chip u-f2f12e0"
                        onClick={() => setSearchQuery(term)}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                          <polyline points="16 7 22 7 22 13" />
                        </svg>
                        <span>{term}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchQuery && searchResults.length === 0 && (
                <div className="u-5f1c38a">
                  <div className="u-01ea2c6">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                  </div>
                  <div className="u-a18b13b">
                    {searchIndexStatus === 'loading' || searchIndexStatus === 'idle'
                      ? 'Loading catalog…'
                      : searchIndexStatus === 'error'
                        ? 'Search is unavailable right now'
                        : 'No matching resources found'}
                  </div>
                  <small className="u-53caf1f">
                    {searchIndexStatus === 'error'
                      ? 'Check your connection and try again.'
                      : 'Try searching for “Physics”, “Class 12”, “NCERT”, or “Python”'}
                  </small>
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="u-28e216c">
                  <div className="u-748985e">
                    SEARCH RESULTS ({searchResults.length})
                  </div>
                  {searchResults.map((item, idx) => (
                    <Link
                      key={item.type + '-' + item.id}
                      to={item.url}
                      className={`global-search-result-item ${activeIndex === idx ? 'active' : ''}`}
                      onClick={() => {
                        saveRecentSearch(searchQuery);
                        setSearchModalOpen(false);
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                    >
                      <span
                        className={`global-search-result-badge u-bfe2093 ${(item.iconType === 'video') ? 'u-9922351' : 'u-9c01ada'}`}
                        aria-hidden="true"
                      >
                        {item.iconType === 'video' ? (
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="2" y="4" width="20" height="16" rx="3" />
                            <polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none" />
                          </svg>
                        ) : item.iconType === 'ncert' ? (
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                            <path d="M6 12v5c3 3 9 3 12 0v-5" />
                          </svg>
                        ) : (
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                          </svg>
                        )}
                      </span>
                      <div className="u-59eddc6">
                        <div className="u-015a5e7">
                          <span className="u-9753314">
                            {item.title}
                          </span>
                          <span className="u-a689bdf">
                            {item.badge}
                          </span>
                        </div>
                        <div className="u-e56cf72">
                          {item.meta}
                        </div>
                      </div>
                      <span className="u-41fb91e">
                        {activeIndex === idx ? '↵ Select' : '→'}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Keyboard Shortcuts Footer Bar */}
            <div className="search-modal-footer-hints">
              <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
              <span><kbd>↵</kbd> Select</span>
              <span><kbd>Esc</kbd> Exit</span>
            </div>
          </div>
        </div>
      )}

      {/* ─── 6. GLOBAL AUTHENTICATION GATE PROMPT MODAL ─── */}
      {authPrompt && (
        <div className="auth-gate-modal-overlay" onClick={() => setAuthPrompt(null)}>
          <div
            ref={authModalRef}
            className="auth-gate-modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-gate-title"
          >
            <button
              type="button"
              className="auth-gate-modal-close"
              onClick={() => setAuthPrompt(null)}
              aria-label="Close dialog"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            <div className="auth-gate-icon-circle">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>

            <span className="auth-gate-feature-pill u-9152757">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <span>{authPrompt.feature || 'Account Feature'}</span>
            </span>

            <h3 id="auth-gate-title" className="auth-gate-title">
              {authPrompt.title || 'Sign In Required'}
            </h3>

            <p className="auth-gate-message">
              {authPrompt.message || 'Please sign in or create an account to access this feature and sync across all your devices.'}
            </p>

            <div className="auth-gate-actions">
              <Link
                to="/login"
                state={{ from: authPrompt.from || pathname, notice: authPrompt.message }}
                className="auth-gate-btn-primary"
                onClick={() => setAuthPrompt(null)}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                state={{ from: authPrompt.from || pathname }}
                className="auth-gate-btn-secondary"
                onClick={() => setAuthPrompt(null)}
              >
                Create Free Account
              </Link>
            </div>

            <button
              type="button"
              className="auth-gate-btn-dismiss"
              onClick={() => setAuthPrompt(null)}
            >
              Continue Browsing as Guest
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default Shell;
