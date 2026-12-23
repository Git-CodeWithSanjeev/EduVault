import React from 'react';
import NextLink from 'next/link';

function Link({ to, ...props }) {
  return <NextLink href={to} {...props} />;
}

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

export function Categories({ categories = [] }) {
  return (
    <section className="page">
      <p className="eyebrow">EDUCATION TAXONOMY</p>
      <h1 className="u-2ad5e89">Browse every learning path</h1>
      <p className="intro u-7fc16fa">
        Explore curated open textbooks, NCERT school books, and structured video courses organized by discipline.
      </p>
      <div className="tree tree-wide">
        {categories.map(({ name: x, slug, books: bookCount, videos: videoCount }) => {
          const totalCount = bookCount + videoCount;

          return (
            <Link key={x} to={'/category/' + slug} className="cat-bento-card">
              <div className="u-3cdf4c1">
                <span className="cat-bento-icon">
                  <CategoryIcon name={x} />
                </span>
                <div className="u-3922d32">
                  <div className="u-a7b1b07">
                    {x}
                  </div>
                  <div className="u-8a700a7">
                    {totalCount > 0
                      ? `${bookCount} book${bookCount === 1 ? '' : 's'} · ${videoCount} course${videoCount === 1 ? '' : 's'}`
                      : 'Coming Soon'}
                  </div>
                </div>
              </div>
              <span className={`u-276440e ${(totalCount > 0) ? 'u-9922351' : 'u-eedabfc'}`}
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
