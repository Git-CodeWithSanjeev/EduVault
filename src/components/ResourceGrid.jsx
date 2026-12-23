'use client';

import React from 'react';
import { Link, useNavigate } from '../utils/router';
import { useAuth } from '../context/AuthContext';
import { triggerAuthPrompt } from '../utils/auth-prompt';
import { BookCard } from './BookCard';

export function ExternalLink({ item, children, className }) {
  return (
    <Link to={'/outbound/' + item.id} className={className}>
      {children}
    </Link>
  );
}

export function Cards({ list = [], saved = [], toggle, initialCount = 16, pageSize = 16 }) {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [displayCount, setDisplayCount] = React.useState(initialCount);

  // Reset display count when the list changes (e.g. user changes class or subject filter)
  React.useEffect(() => {
    setDisplayCount(initialCount);
  }, [list, initialCount]);

  const handleSave = (id) => {
    if (!isLoggedIn) {
      triggerAuthPrompt({
        feature: 'Save to My Library',
        title: 'Sign In to Save Books',
        message: 'Please sign in or create an account to save books to your personal library and sync across all devices.',
        from: window.location.pathname,
      });
      return;
    }
    if (toggle) toggle(id);
  };

  const visibleList = list.slice(0, displayCount);
  const hasMore = displayCount < list.length;

  return (
    <div className="cards-paginated-container u-0466783">
      <div className="resource-grid">
        {visibleList.map((b) => (
          <BookCard
            key={b.id}
            item={b}
            isSaved={saved.includes(b.id)}
            onSaveToggle={handleSave}
          />
        ))}
      </div>

      {hasMore && (
        <div className="u-158e44b">
          <button
            type="button"
            onClick={() => setDisplayCount((prev) => prev + pageSize)}
            className="load-more-btn u-a686cd8">
            <span>Load More Books</span>
            <span className="u-d345294">
              (Showing {visibleList.length} of {list.length})
            </span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

export default Cards;
