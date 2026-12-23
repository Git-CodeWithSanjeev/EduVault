'use client';

import React from 'react';
import { useParams, Link, useNavigate } from '../utils/routerCompat';
import { items, hasAccessiblePdf, isExternalOnlyArchive } from '../data/openItems';
import { ExternalLink } from '../components/ResourceGrid';
import { BookCover } from '../components/BookCover';
import { useAuth } from '../context/AuthContext';
import { triggerAuthPrompt } from '../utils/authPrompt';

export function Detail({ saved = [], toggle = () => {} }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const b = items.find((x) => x.id === id);
  const isSaved = Array.isArray(saved) && b && saved.includes(b.id);
  const canReadPdf = hasAccessiblePdf(b);
  const isArchiveOnly = isExternalOnlyArchive(b);

  const handleToggleSaved = () => {
    if (!b || !toggle) return;
    if (!isLoggedIn) {
      triggerAuthPrompt({
        feature: 'Save to My Library',
        title: 'Sign In to Save Books',
        message: 'Please sign in or create an account to save books to your personal library and access them across all your devices.',
        from: `/resource/${b.id}`,
      });
      return;
    }
    toggle(b.id);
  };

  const handleBack = (e) => {
    e.preventDefault();
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/library');
    }
  };

  if (!b) {
    return (
      <section className="page empty">
        Resource not found. <Link to="/library">Back to library</Link>
      </section>
    );
  }

  return (
    <section className="page detail-page">
      <a href="/library" onClick={handleBack} className="back">
        ← Back to previous page
      </a>

      <div className="detail-hero-grid">
        <div className="detail-cover-preview">
          <BookCover item={b} />
        </div>
        <div>
          <p className="eyebrow">
            {b.source} · {b.license}
          </p>
          <h1>{b.title}</h1>
          <p className="intro">{b.description}</p>
        </div>
      </div>
      <dl>
        <dt>Type</dt>
        <dd>{b.type}</dd>
        <dt>Subject</dt>
        <dd>{b.subject}</dd>
        <dt>Level</dt>
        <dd>{b.level}</dd>
        {b.authors && (
          <>
            <dt>Author(s)</dt>
            <dd>{b.authors}</dd>
          </>
        )}
        {b.firstPublishYear && (
          <>
            <dt>First Published</dt>
            <dd>{b.firstPublishYear}</dd>
          </>
        )}
        {b.medium && (
          <>
            <dt>Medium</dt>
            <dd>{b.medium}</dd>
          </>
        )}
        <dt>Hosting</dt>
        <dd>{b.source === 'Open Library' ? 'Internet Archive & Open Library' : 'Official external source'}</dd>
      </dl>
      <div className="detail-actions">
        {canReadPdf ? (
          <Link className="detail-button detail-primary-cta" to={'/read/' + b.id} style={{ gap: '8px' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
            <span>Read PDF on EduVault</span>
          </Link>
        ) : (
          <ExternalLink item={b} className="detail-button detail-primary-cta">
            {isArchiveOnly ? 'Read on Open Library ↗' : 'Open Official Resource ↗'}
          </ExternalLink>
        )}
        <button
          type="button"
          className={`detail-button-secondary ${isSaved ? 'saved-active' : ''}`}
          onClick={handleToggleSaved}
          aria-pressed={Boolean(isSaved)}
          style={{
            gap: '7px',
            ...(isSaved ? { background: 'var(--p)', color: 'var(--on-primary)', border: '1px solid var(--p)', fontWeight: 700 } : {}),
          }}
        >
          {isSaved ? (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          )}
          <span>{isSaved ? 'In My Library' : 'Save to my library'}</span>
        </button>
        {canReadPdf && (
          <ExternalLink item={b} className="detail-button-secondary">
            {b.source === 'NCERT' ? 'Download from NCERT ↗' : (b.source === 'Open Library' ? 'Open on Open Library ↗' : 'Read at official source ↗')}
          </ExternalLink>
        )}
        {b.catalog && (
          <Link to="/go/ncert-catalog" className="detail-button-ghost">
            Browse NCERT catalog →
          </Link>
        )}
      </div>
    </section>
  );
}
