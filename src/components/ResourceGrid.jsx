'use client';

import React from 'react';
import { Link } from '../utils/router';
import { useAuth } from '../context/AuthContext';
import { triggerAuthPrompt } from '../utils/auth-prompt';
import { BookCard } from './BookCard';
import { groupBooksBySubject, subjectIcon } from '../utils/subjects';

export function ExternalLink({ item, children, className }) {
  return (
    <Link to={'/outbound/' + item.id} className={className}>
      {children}
    </Link>
  );
}

export function Cards({ list = [], saved = [], toggle, initialCount = 16, pageSize = 16, groupBySubject = false }) {
  const { isLoggedIn } = useAuth();
  const [displayCount, setDisplayCount] = React.useState(initialCount);
  const sentinelRef = React.useRef(null);

  const groups = React.useMemo(() => {
    if (!groupBySubject) return [{ subject: null, books: list }];
    return groupBooksBySubject(list);
  }, [list, groupBySubject]);

  const orderedList = React.useMemo(
    () => groups.flatMap((group) => group.books),
    [groups]
  );

  React.useEffect(() => {
    setDisplayCount(initialCount);
  }, [list, initialCount]);

  const visibleCount = Math.min(displayCount, orderedList.length);
  const hasMore = visibleCount < orderedList.length;

  React.useEffect(() => {
    if (!hasMore) return undefined;
    const node = sentinelRef.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setDisplayCount((prev) => Math.min(prev + pageSize, orderedList.length));
        }
      },
      { root: null, rootMargin: '480px 0px', threshold: 0 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, orderedList.length, pageSize, visibleCount]);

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

  const visibleIds = new Set(orderedList.slice(0, visibleCount).map((book) => book.id));

  return (
    <div className="cards-paginated-container u-0466783">
      {groups.map((group) => {
        const visibleBooks = group.books.filter((book) => visibleIds.has(book.id));
        if (visibleBooks.length === 0) return null;

        return (
          <section
            key={group.subject || 'all-books'}
            className={group.subject ? 'lib-subject-section' : undefined}
            aria-label={group.subject ? `${group.subject} books` : undefined}
          >
            {group.subject && (
              <div className="lib-subject-heading">
                <span className="lib-subject-heading-title">
                  <span aria-hidden="true">{subjectIcon(group.subject)}</span>
                  <span>{group.subject}</span>
                </span>
                <span className="lib-count-badge">{group.books.length} book{group.books.length === 1 ? '' : 's'}</span>
              </div>
            )}
            <div className="resource-grid">
              {visibleBooks.map((b) => (
                <BookCard
                  key={b.id}
                  item={b}
                  isSaved={saved.includes(b.id)}
                  onSaveToggle={handleSave}
                />
              ))}
            </div>
          </section>
        );
      })}

      {hasMore && (
        <div
          ref={sentinelRef}
          className="lib-scroll-sentinel"
          aria-hidden="true"
        />
      )}
      <div className="sr-only" aria-live="polite">
        {hasMore
          ? `Showing ${visibleCount} of ${orderedList.length} books. Scroll to load more.`
          : `Showing all ${orderedList.length} books.`}
      </div>
    </div>
  );
}

export default Cards;
