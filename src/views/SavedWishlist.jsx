'use client';

import React, { useState } from 'react';
import { Link } from '../utils/routerCompat';
import { items } from '../data/openItems';
import { Cards } from '../components/ResourceGrid';
import { useVideoLearning } from '../hooks/useVideoLearning';
import { useAuth } from '../context/AuthContext';
import { VideoCard } from '../components/VideoCard';
import { educationalVideos } from '../data/educationalVideos';
import { educationalGalleryData } from '../data/educationalGalleryData';

export function SavedPage({ saved = [], toggle = () => {} }) {
  const { isLoggedIn } = useAuth();
  const { savedVideos, bookmarkedVideos } = useVideoLearning();
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'books', 'videos'

  // Filter saved books
  const savedBooksList = items.filter((x) => (Array.isArray(saved) ? saved : []).includes(x.id));

  // Combine saved & bookmarked video IDs
  const allSavedVideoIds = Array.from(new Set([...savedVideos, ...bookmarkedVideos]));
  const allVideos = [...educationalVideos, ...(educationalGalleryData || [])];

  const savedVideosList = allSavedVideoIds.map((id) => {
    const found = allVideos.find((v) => v.id === id || v.videoId === id || v.playlistId === id);
    if (found) return found;
    return {
      id: id,
      title: `Saved Video Course (${id})`,
      channel: 'Educational Channel',
      category: 'Saved Video',
    };
  });

  const totalCount = savedBooksList.length + savedVideosList.length;

  return (
    <section className="saved-library-page">
      {/* ── Page Header ── */}
      <div className="saved-header">
        <p className="eyebrow">MY PERSONAL LIBRARY</p>
        <h1 className="saved-title">Saved Textbooks &amp; Video Courses</h1>
        <p className="saved-subtitle">
          Your personal collection of bookmarked open textbooks, video courses, and study resources.
        </p>
      </div>

      {/* ── Case 1: Guest User with 0 saved items -> Inspiring Hero Card ── */}
      {!isLoggedIn && totalCount === 0 && (
        <div className="saved-guest-hero">
          <div className="saved-guest-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </div>
          <h3>Build Your Personal Study Vault</h3>
          <p>
            Sign in or create a free account to bookmark open textbooks, save video masterclasses, and pick up right where you left off on any device.
          </p>

          <div className="saved-guest-features">
            <span className="saved-feature-pill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
              <span>Save Any Textbook</span>
            </span>
            <span className="saved-feature-pill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="4" width="20" height="16" rx="3" />
                <polygon points="10 9 15 12 10 15 10 9" fill="var(--accent)" stroke="none" />
              </svg>
              <span>Track Video Playlists</span>
            </span>
            <span className="saved-feature-pill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
              </svg>
              <span>Sync Across All Devices</span>
            </span>
          </div>

          <div className="saved-guest-actions">
            <Link
              to="/login"
              state={{ from: '/saved', notice: 'Please sign in to access and manage your personal library.' }}
              className="auth-gate-btn-primary"
              style={{ width: 'auto', padding: '0 28px' }}
            >
              Sign In to My Library
            </Link>
            <Link
              to="/register"
              state={{ from: '/saved' }}
              className="auth-gate-btn-secondary"
              style={{ width: 'auto', padding: '0 24px' }}
            >
              Create Free Account
            </Link>
            <Link
              to="/library"
              style={{
                color: 'var(--accent)',
                fontSize: '13.5px',
                fontWeight: 700,
                textDecoration: 'none',
                padding: '10px 14px',
              }}
            >
              Explore Open Textbooks →
            </Link>
          </div>
        </div>
      )}

      {/* ── Case 2: Guest User with saved items -> Show Sync Notice ── */}
      {!isLoggedIn && totalCount > 0 && (
        <div
          style={{
            padding: '14px 18px',
            background: 'var(--success-bg)',
            border: '1px solid var(--success-border)',
            borderRadius: 'var(--radius-lg)',
            color: 'var(--success-ink)',
            fontSize: '13.5px',
            marginBottom: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
              <polyline points="17 21 17 13 7 13 7 21" />
              <polyline points="7 3 7 8 15 8" />
            </svg>
            <span>
              <strong>Local Library:</strong> You have <strong>{totalCount}</strong> item{totalCount === 1 ? '' : 's'} saved in this browser.
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Link
              to="/login"
              state={{ from: '/saved' }}
              style={{
                padding: '6px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--p)',
                color: 'var(--on-primary)',
                fontSize: '12.5px',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Sign In to Sync
            </Link>
            <Link
              to="/register"
              state={{ from: '/saved' }}
              style={{
                padding: '6px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--card)',
                color: 'var(--ink)',
                border: '1px solid var(--line)',
                fontSize: '12.5px',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Register
            </Link>
          </div>
        </div>
      )}

      {/* ── Case 3: Logged In with 0 Items -> Inspiring Empty State ── */}
      {isLoggedIn && totalCount === 0 && (
        <div className="saved-empty-card" style={{ padding: '48px 24px', margin: '20px 0 40px' }}>
          <div className="saved-empty-icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </div>
          <h4>Your personal library is empty</h4>
          <p>
            You haven&apos;t bookmarked any textbooks or video courses yet. Tap the bookmark icon on any book or video course to build your collection.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center' }}>
            <Link to="/library" className="saved-empty-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
              <span>Browse Open Textbooks</span>
            </Link>
            <Link
              to="/videos"
              className="saved-empty-btn"
              style={{ background: 'var(--tonal)', color: 'var(--ink)', border: '1px solid var(--line)' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="4" width="20" height="16" rx="3" />
                <polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none" />
              </svg>
              <span>Watch Video Courses</span>
            </Link>
          </div>
        </div>
      )}

      {/* ── Filter Tabs & Content (When items exist) ── */}
      {totalCount > 0 && (
        <>
          <div className="saved-tabs-row" role="tablist" aria-label="Filter saved items">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              className={`saved-tab-pill ${activeTab === 'all' ? 'active' : ''}`}
              onClick={() => setActiveTab('all')}
            >
              All Items ({totalCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'books'}
              className={`saved-tab-pill ${activeTab === 'books' ? 'active' : ''}`}
              onClick={() => setActiveTab('books')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              <span>Textbooks ({savedBooksList.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'videos'}
              className={`saved-tab-pill ${activeTab === 'videos' ? 'active' : ''}`}
              onClick={() => setActiveTab('videos')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="4" width="20" height="16" rx="3" />
                <polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none" />
              </svg>
              <span>Video Courses ({savedVideosList.length})</span>
            </button>
          </div>

          {/* Section: Textbooks */}
          {(activeTab === 'all' || activeTab === 'books') && (
            <div style={{ marginBottom: '40px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--ink)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </svg>
                  <span>Saved Textbooks &amp; Open Books</span>
                  <span className="home-bento-track-badge">
                    {savedBooksList.length}
                  </span>
                </h2>
                {savedBooksList.length > 0 && (
                  <Link to="/library" style={{ fontSize: '12.5px', color: 'var(--accent)', fontWeight: 700, textDecoration: 'none' }}>
                    Browse more books →
                  </Link>
                )}
              </div>

              {savedBooksList.length > 0 ? (
                <Cards list={savedBooksList} saved={saved} toggle={toggle} />
              ) : (
                <div className="saved-empty-card">
                  <div className="saved-empty-icon" style={{ width: '44px', height: '44px' }} aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                    </svg>
                  </div>
                  <h4>No saved textbooks yet</h4>
                  <p>Explore thousands of NCERT school books and OpenStax college textbooks.</p>
                  <Link to="/library" className="saved-empty-btn">
                    Browse Textbooks
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Section: Video Courses */}
          {(activeTab === 'all' || activeTab === 'videos') && (
            <div style={{ marginBottom: '40px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--ink)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="2" y="4" width="20" height="16" rx="3" />
                    <polygon points="10 9 15 12 10 15 10 9" fill="var(--accent)" stroke="none" />
                  </svg>
                  <span>Saved Video Courses</span>
                  <span className="home-bento-track-badge">
                    {savedVideosList.length}
                  </span>
                </h2>
                {savedVideosList.length > 0 && (
                  <Link to="/videos" style={{ fontSize: '12.5px', color: 'var(--accent)', fontWeight: 700, textDecoration: 'none' }}>
                    Browse video courses →
                  </Link>
                )}
              </div>

              {savedVideosList.length > 0 ? (
                <div className="video-gallery-grid" style={{ '--desktop-cols': 3 }}>
                  {savedVideosList.map((vid) => (
                    <VideoCard key={vid.id || vid.videoId} video={vid} />
                  ))}
                </div>
              ) : (
                <div className="saved-empty-card">
                  <div className="saved-empty-icon" style={{ width: '44px', height: '44px' }} aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="4" width="20" height="16" rx="3" />
                      <polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none" />
                    </svg>
                  </div>
                  <h4>No saved video courses yet</h4>
                  <p>Save free computer science, physics, chemistry, and mathematics video courses.</p>
                  <Link to="/videos" className="saved-empty-btn">
                    Explore Video Hub
                  </Link>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default SavedPage;
