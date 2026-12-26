export const SITE_NAME = 'EduVault';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://edvault-psi.vercel.app').replace(/\/$/, '');
export const DEFAULT_DESCRIPTION =
  'Free NCERT textbooks for Classes 1-12, OpenStax books, and structured video courses. Read and download study material on EduVault.';

export function absoluteUrl(path = '/') {
  if (!path) return SITE_URL;
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function pageMeta({
  title,
  description = DEFAULT_DESCRIPTION,
  path = '/',
  image,
  noIndex = false,
  absoluteTitle = false,
} = {}) {
  const fullTitle = absoluteTitle || String(title).includes(SITE_NAME) ? title : `${title} · ${SITE_NAME}`;
  const ogImage = image || '/og-image.png';

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: noIndex
      ? { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } }
      : { index: true, follow: true },
    openGraph: {
      title: fullTitle,
      description,
      url: absoluteUrl(path),
      siteName: SITE_NAME,
      locale: 'en_IN',
      type: 'website',
      images: [{ url: ogImage }],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [ogImage],
    },
  };
}

export function websiteJsonLd(stats = {}) {
  const books = stats.books || 0;
  const ncert = stats.ncertTextbooks || 0;
  const videos = stats.videos || 0;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: SITE_URL,
        description: DEFAULT_DESCRIPTION,
        inLanguage: 'en',
        publisher: { '@id': `${SITE_URL}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${SITE_URL}/library?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: absoluteUrl('/logo.webp'),
      },
      {
        '@type': 'CollectionPage',
        '@id': `${SITE_URL}/#library`,
        name: 'EduVault free textbook and video library',
        url: SITE_URL,
        description: `${ncert} NCERT textbooks, ${books} catalog books, and ${videos} video courses.`,
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
    ],
  };
}

export function bookJsonLd(book, path) {
  if (!book) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: book.title,
    description: book.description || `Read ${book.title} for free on EduVault.`,
    url: absoluteUrl(path),
    image: book.coverUrl || absoluteUrl('/og-image.png'),
    inLanguage: book.medium || 'en',
    author: book.author || book.authors || book.source || SITE_NAME,
    publisher: book.source || SITE_NAME,
    educationalLevel: book.level || undefined,
    genre: book.subject || undefined,
    isAccessibleForFree: true,
  };
}

export function courseJsonLd(course, path) {
  if (!course) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.title,
    description: course.whyHighQuality || course.description || `Watch ${course.title} on EduVault.`,
    url: absoluteUrl(path),
    image: course.thumbnail || absoluteUrl('/og-image.png'),
    provider: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
    },
    isAccessibleForFree: true,
  };
}

export function collectionJsonLd({ name, description, path }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url: absoluteUrl(path),
    isPartOf: { '@id': `${SITE_URL}/#website` },
  };
}

export function breadcrumbJsonLd(items = []) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function bookSeoTitle(book, { read = false } = {}) {
  if (!book) return read ? 'Textbook Not Found' : 'Resource Not Found';
  const parts = [book.source, book.level, book.subject].filter(Boolean);
  const label = parts.length >= 2 ? parts.join(' ') : (book.title || parts.join(' ') || 'Textbook');
  const named = book.title && parts.length < 2 && !label.toLowerCase().includes(String(book.title).toLowerCase())
    ? `${label}: ${book.title}`
    : label;
  return read ? `Read ${named} online free` : `${named} PDF free`;
}

export function bookSeoDescription(book, { read = false } = {}) {
  if (!book) return DEFAULT_DESCRIPTION;
  const chapters = Array.isArray(book.chapters) ? book.chapters.length : book.chapterCount;
  const medium = book.medium ? ` ${book.medium} medium.` : '';
  const chapterText = chapters ? ` ${chapters} chapters.` : '';
  if (book.source === 'NCERT') {
    return read
      ? `Read the official NCERT ${book.level || ''} ${book.subject || ''} textbook online free on EduVault.${medium}${chapterText}`.replace(/\s+/g, ' ').trim()
      : `Download and read the official NCERT ${book.level || ''} ${book.subject || ''} textbook PDF free on EduVault.${medium}${chapterText}`.replace(/\s+/g, ' ').trim();
  }
  return book.description || `${read ? 'Read' : 'Open'} ${book.title} for free on EduVault.`;
}

export function googleVerification() {
  const token = process.env.GOOGLE_SITE_VERIFICATION || process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
  return token ? { google: token } : undefined;
}
