'use client';

import React from 'react';
import { Link } from '../utils/routerCompat';
import { cats, getCategorySlug, getResourcesForCategory } from '../data/openItems';
import { educationalGalleryData } from '../data/educationalGalleryData';

function CategoryIcon({ name }) {
  const lower = (name || '').toLowerCase();
  if (lower.includes('science') && !lower.includes('computer') && !lower.includes('social')) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2" />
        <path d="M8.5 2h7" />
      </svg>
    );
  }
  if (lower.includes('computer') || lower.includes('it') || lower.includes('tech')) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    );
  }
  if (lower.includes('ug') || lower.includes('undergraduate') || lower.includes('college')) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    );
  }
  if (lower.includes('exam') || lower.includes('competitive')) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        <path d="M4 22h16" />
      </svg>
    );
  }
  if (lower.includes('commerce') || lower.includes('business') || lower.includes('econom')) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    );
  }
  if (lower.includes('arts') || lower.includes('humanities') || lower.includes('language')) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

export function Categories() {
  return (
    <section className="page">
      <p className="eyebrow">EDUCATION TAXONOMY</p>
      <h1 style={{ fontSize: 'clamp(24px, 3vw, 34px)', marginBottom: '8px' }}>Browse every learning path</h1>
      <p className="intro" style={{ maxWidth: '620px' }}>
        Explore curated open textbooks, NCERT school books, and structured video courses organized by discipline.
      </p>
      <div className="tree" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))' }}>
        {cats.map((x) => {
          const slug = getCategorySlug(x);
          const bookCount = getResourcesForCategory(slug).length;
          const videoCount = educationalGalleryData.filter((v) => {
            const tSlug = v.tier ? getCategorySlug(v.tier) : '';
            const cSlug = v.category ? getCategorySlug(v.category) : '';
            const sSlug = v.subject ? getCategorySlug(v.subject) : '';
            return tSlug === slug || cSlug === slug || sSlug === slug;
          }).length;
          const totalCount = bookCount + videoCount;

          return (
            <Link key={x} to={'/category/' + slug} className="cat-bento-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                <span className="cat-bento-icon">
                  <CategoryIcon name={x} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '14.5px', color: 'var(--ink)', marginBottom: '3px' }}>
                    {x}
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--muted)' }}>
                    {totalCount > 0
                      ? `${bookCount} book${bookCount === 1 ? '' : 's'} · ${videoCount} course${videoCount === 1 ? '' : 's'}`
                      : 'Coming Soon'}
                  </div>
                </div>
              </div>
              <span
                style={{
                  padding: '4px 10px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  background: totalCount > 0 ? 'var(--badge-bg)' : 'var(--tonal)',
                  color: totalCount > 0 ? 'var(--badge-ink)' : 'var(--muted)',
                  flexShrink: 0,
                }}
              >
                {totalCount > 0 ? `${totalCount} →` : 'Soon'}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
