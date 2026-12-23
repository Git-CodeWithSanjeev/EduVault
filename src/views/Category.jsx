'use client';

import '../styles/library.css';
import '../styles/mobile.css';
import React from 'react';
import { Link } from '../utils/router';
import { Cards } from '../components/ResourceGrid';
import { VideoCard } from '../components/VideoCard';

export function CategoryView({ title, categoryResources = [], categoryVideos = [], saved = [], toggle = () => {} }) {

  const totalCount = categoryResources.length + categoryVideos.length;

  return (
    <section className="page">
      <Link to="/categories" className="back">
        ← Back to categories
      </Link>

      <div
        className="lib-hero lib-hero-category">
        <p className="eyebrow">CATEGORY ARCHIVE</p>
        <h1 className="lib-hero-title u-fdf33f2">{title}</h1>
        <p className="lib-hero-sub lib-hero-sub-category">
          Showing <strong>{totalCount}</strong> verified open learning resources in {title}. All external links open safely via EduVault&apos;s gateway.
        </p>
        <div className="u-c21c70e">
          <span className="home-bento-track-badge">
            {categoryResources.length} Book{categoryResources.length === 1 ? '' : 's'}
          </span>
          <span className="home-bento-track-badge">
            {categoryVideos.length} Video Course{categoryVideos.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {categoryResources.length > 0 && (
        <div className="u-56f4356">
          <h2 className="u-0211c40">
            Textbooks &amp; Open Resources ({categoryResources.length})
          </h2>
          <Cards list={categoryResources} saved={saved} toggle={toggle} groupBySubject />
        </div>
      )}

      {categoryVideos.length > 0 && (
        <div className="u-d34d921">
          <h2 className="u-0211c40">
            Video Courses &amp; Masterclasses ({categoryVideos.length})
          </h2>
          <div className="video-gallery-grid u-ce9aae1">
            {categoryVideos.map((vid, idx) => (
              <VideoCard key={(vid.id || vid.videoId || 'vid') + '-' + idx} video={vid} />
            ))}
          </div>
        </div>
      )}

      {totalCount === 0 && (
        <div className="empty u-7a1770b">
          <div className="cat-bento-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </div>
          <p className="u-1169661">No specific resources cataloged in this exact view yet.</p>
          <Link className="hero-cta-primary" to="/library">
            Explore complete library →
          </Link>
        </div>
      )}
    </section>
  );
}
