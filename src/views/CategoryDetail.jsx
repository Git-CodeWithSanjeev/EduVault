'use client';

import React, { useMemo } from 'react';
import { useParams, Link } from '../utils/routerCompat';
import { cats, getCategorySlug, getResourcesForCategory } from '../data/openItems';
import { Cards } from '../components/ResourceGrid';
import { VideoCard } from '../components/VideoCard';
import { educationalGalleryData } from '../data/educationalGalleryData';

export function CategoryView({ saved = [], toggle = () => {} }) {
  const { slug } = useParams();
  const matchedCat = cats.find((c) => getCategorySlug(c) === slug);
  const title = matchedCat || slug.split('-').map((x) => x[0].toUpperCase() + x.slice(1)).join(' ');

  const categoryResources = useMemo(() => getResourcesForCategory(slug), [slug]);
  const categoryVideos = useMemo(() => {
    return educationalGalleryData.filter((v) => {
      const tSlug = v.tier ? getCategorySlug(v.tier) : '';
      const cSlug = v.category ? getCategorySlug(v.category) : '';
      const sSlug = v.subject ? getCategorySlug(v.subject) : '';
      return tSlug === slug || cSlug === slug || sSlug === slug;
    });
  }, [slug]);

  const totalCount = categoryResources.length + categoryVideos.length;

  return (
    <section className="page">
      <Link to="/categories" className="back">
        ← Back to categories
      </Link>

      <div
        className="lib-hero"
        style={{ textAlign: 'left', marginTop: '4px', marginBottom: '28px' }}
      >
        <p className="eyebrow">CATEGORY ARCHIVE</p>
        <h1 className="lib-hero-title" style={{ marginBottom: '8px' }}>{title}</h1>
        <p className="lib-hero-sub" style={{ marginBottom: '14px', maxWidth: '640px' }}>
          Showing <strong>{totalCount}</strong> verified open learning resources in {title}. All external links open safely via EduVault&apos;s gateway.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <span className="home-bento-track-badge">
            {categoryResources.length} Book{categoryResources.length === 1 ? '' : 's'}
          </span>
          <span className="home-bento-track-badge">
            {categoryVideos.length} Video Course{categoryVideos.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {categoryResources.length > 0 && (
        <div style={{ marginTop: '12px' }}>
          <h2 style={{ fontSize: '19px', fontWeight: 800, marginBottom: '16px', color: 'var(--ink)' }}>
            Textbooks &amp; Open Resources ({categoryResources.length})
          </h2>
          <Cards list={categoryResources} saved={saved} toggle={toggle} />
        </div>
      )}

      {categoryVideos.length > 0 && (
        <div style={{ marginTop: '36px' }}>
          <h2 style={{ fontSize: '19px', fontWeight: 800, marginBottom: '16px', color: 'var(--ink)' }}>
            Video Courses &amp; Masterclasses ({categoryVideos.length})
          </h2>
          <div className="video-gallery-grid" style={{ '--desktop-cols': 3 }}>
            {categoryVideos.map((vid, idx) => (
              <VideoCard key={(vid.id || vid.videoId || 'vid') + '-' + idx} video={vid} />
            ))}
          </div>
        </div>
      )}

      {totalCount === 0 && (
        <div className="empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <div className="cat-bento-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </div>
          <p style={{ margin: 0 }}>No specific resources cataloged in this exact view yet.</p>
          <Link className="hero-cta-primary" to="/library">
            Explore complete library →
          </Link>
        </div>
      )}
    </section>
  );
}
