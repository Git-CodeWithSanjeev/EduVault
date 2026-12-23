'use client';

import React from 'react';
import { Link } from '../utils/routerCompat';
import { hasAccessiblePdf, isExternalOnlyArchive } from '../data/openItems';
import { BookCover } from './BookCover';
import { useAuth } from '../context/AuthContext';
import { triggerAuthPrompt } from '../utils/authPrompt';

export function BookCard({ item, isSaved, onSaveToggle, style }) {
  const { isLoggedIn } = useAuth();
  const sourceName = item.author || item.source || 'NCERT';
  const levelText = item.level || (item.classNum ? `Class ${item.classNum}` : (item.grade ? `Class ${item.grade}` : (item.tier || 'NCERT')));
  const canReadPdf = hasAccessiblePdf(item);
  const isArchiveOnly = isExternalOnlyArchive(item);

  return (
    <article
      className="book-card-item"
      style={{
        ...style,
        position: 'relative',
      }}
    >
      {/* 3:4 Subject-Coded Book Cover */}
      <div style={{ position: 'relative' }}>
        <Link to={canReadPdf ? '/read/' + item.id : '/resource/' + item.id} style={{ display: 'block', textDecoration: 'none' }}>
          <BookCover item={item} />
        </Link>
        {onSaveToggle && (
          <button
            type="button"
            className={`card-bookmark-btn book-card-bookmark-btn ${isSaved ? 'saved' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!isLoggedIn) {
                triggerAuthPrompt({
                  feature: 'Save to My Library',
                  title: 'Sign In to Save Books',
                  message: 'Please sign in or create an account to save books to your personal library and access them across all your devices.',
                  from: window.location.pathname,
                });
                return;
              }
              onSaveToggle(item.id);
            }}
            title={isSaved ? 'In My Library (Click to remove)' : 'Save to My Library'}
            aria-label={isSaved ? 'Remove from My Library' : 'Save to My Library'}
            aria-pressed={Boolean(isSaved)}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill={isSaved ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </button>
        )}
      </div>

      {/* Card Info */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, paddingTop: '10px' }}>
        {/* Title */}
        <h3 className="book-card-title" title={item.title}>
          <Link to={'/resource/' + item.id} style={{ color: 'inherit', textDecoration: 'none' }}>
            {item.title}
          </Link>
        </h3>

        {/* Source & Subject Metadata Row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '12px', minWidth: 0 }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
          <span
            className="book-card-meta"
            title={`${sourceName}${item.subject ? ` · ${item.subject}` : ''}${levelText ? ` · ${levelText}` : ''}`}
          >
            {sourceName}{item.subject ? ` · ${item.subject}` : ''}
          </span>
        </div>

        {/* Action Buttons */}
        <div
          className="book-card-actions"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px',
            marginTop: 'auto',
          }}
        >
          {canReadPdf ? (
            <Link to={'/read/' + item.id} className="book-card-btn-read">
              Read PDF
            </Link>
          ) : (
            <Link to={'/go/' + item.id} className="book-card-btn-read">
              {isArchiveOnly ? 'Open Archive' : 'Open Site'}
            </Link>
          )}
          <Link to={'/resource/' + item.id} className="book-card-btn-details">
            Details
          </Link>
        </div>
      </div>
    </article>
  );
}

export default BookCard;
