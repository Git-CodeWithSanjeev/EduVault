'use client';

import React from 'react';
import { Link } from '../utils/router';
import { hasAccessiblePdf, isExternalOnlyArchive, displayBookTitle } from '../lib/catalog';
import { BookCover } from './BookCover';
import { useAuth } from '../context/AuthContext';
import { triggerAuthPrompt } from '../utils/auth-prompt';

function safeExternalBookUrl(item) {
  const candidates = [item?.readUrl, item?.url].filter(Boolean);
  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate);
      const host = parsed.hostname.toLowerCase();
      if (parsed.protocol === 'https:' && (host === 'openlibrary.org' || host.endsWith('.openlibrary.org') || host === 'archive.org' || host.endsWith('.archive.org'))) {
        return parsed.toString();
      }
    } catch {}
  }
  return '';
}

export const BookCard = React.memo(function BookCard({ item, isSaved, onSaveToggle, className }) {
  const { isLoggedIn } = useAuth();
  const sourceName = item.author || item.source || 'NCERT';
  const title = displayBookTitle(item);
  const levelText = item.level || (item.classNum ? `Class ${item.classNum}` : (item.grade ? `Class ${item.grade}` : (item.tier || 'NCERT')));
  const canReadPdf = hasAccessiblePdf(item);
  const isArchiveOnly = isExternalOnlyArchive(item);
  const liveExternalUrl = item.liveExternal ? safeExternalBookUrl(item) : '';

  return (
    <article
      className={className ? `book-card-item u-d461c96 ${className}` : 'book-card-item u-d461c96'}
    >
      {/* 3:4 Subject-Coded Book Cover */}
      <div className="u-d461c96">
        {liveExternalUrl ? (
          <a className="u-b988596" href={liveExternalUrl} target="_blank" rel="noopener noreferrer">
            <BookCover item={item} />
          </a>
        ) : (
          <Link className="u-b988596" to={canReadPdf ? '/read/' + item.id : '/resource/' + item.id}>
            <BookCover item={item} />
          </Link>
        )}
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
      <div className="u-877191e">
        {/* Title */}
        <h3 className="book-card-title" title={title}>
          {liveExternalUrl ? (
            <a className="u-7bb4174" href={liveExternalUrl} target="_blank" rel="noopener noreferrer">
              {title}
            </a>
          ) : (
            <Link className="u-7bb4174" to={'/resource/' + item.id}>
              {title}
            </Link>
          )}
        </h3>

        {/* Source & Subject Metadata Row */}
        <div className="u-8583c4e book-card-source">
          <span className="book-card-source-icon" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v17H7.5A2.5 2.5 0 0 0 5 21.5z" fill="currentColor" fillOpacity="0.18" />
              <path d="M5 21.5V4.5" />
              <path d="M5 21.5A2.5 2.5 0 0 1 7.5 19H19" />
            </svg>
          </span>
          <span
            className="book-card-meta"
            title={`${sourceName}${item.subject ? ` · ${item.subject}` : ''}${levelText ? ` · ${levelText}` : ''}`}
          >
            {sourceName}{item.subject ? ` · ${item.subject}` : ''}
          </span>
        </div>

        {/* Action Buttons */}
        <div
          className="book-card-actions book-card-actions-grid">
          {liveExternalUrl ? (
            <a href={liveExternalUrl} target="_blank" rel="noopener noreferrer" className="book-card-btn-read">
              Open Site
            </a>
          ) : canReadPdf ? (
            <Link to={'/read/' + item.id} className="book-card-btn-read">
              Read PDF
            </Link>
          ) : (
            <Link to={'/outbound/' + item.id} className="book-card-btn-read">
              {isArchiveOnly ? 'Open Archive' : 'Open Site'}
            </Link>
          )}
          {liveExternalUrl ? (
            <a href={item.url || liveExternalUrl} target="_blank" rel="noopener noreferrer" className="book-card-btn-details">
              Details
            </a>
          ) : (
            <Link to={'/resource/' + item.id} className="book-card-btn-details">
              Details
            </Link>
          )}
        </div>
      </div>
    </article>
  );
});

export default BookCard;
