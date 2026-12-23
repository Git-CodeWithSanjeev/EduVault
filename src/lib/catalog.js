/**
 * Lightweight catalog helpers that are safe to import from client components.
 * This module must never import the raw catalog data.
 */

export const cats = [
  'Board Books',
  'Undergraduate (UG)',
  'Postgraduate (PG)',
  'Diploma & Polytechnic',
  'Competitive Exams',
  'Professional Courses',
  'Engineering',
  'Medical',
  'Law',
  'Commerce & Management',
  'Computer Science & IT',
  'Arts & Humanities',
  'Science',
  'Education',
  'Agriculture',
  'Skill Development',
  'Language Learning',
  'Research & Journals',
  'Open Educational Resources',
  'Question Banks',
  'Previous Year Papers',
  'Notes',
  'Handwritten Notes',
  'Lab Manuals',
  'Projects',
  'Assignments',
  'Syllabus',
];

export function isExternalOnlyArchive(item) {
  if (!item) return false;
  return item.source === 'Open Library' && Boolean(item.pdfUrl && item.pdfUrl.includes('archive.org/download/'));
}

export function hasAccessiblePdf(item) {
  if (!item) return false;
  if (typeof item.canRead === 'boolean') return item.canRead;
  if (isExternalOnlyArchive(item)) return false;
  if (item.source === 'NCERT' && (item.chapters?.length || item.chapterCount || item.code || (item.url && item.url.includes('dd.zip')))) return true;
  if (item.source === 'OpenStax' && item.pdfUrl && item.pdfUrl.endsWith('.pdf')) return true;
  if (item.source === 'Open Library' && item.pdfUrl && item.pdfUrl.endsWith('.pdf')) return true;
  if (item.pdfUrl && item.pdfUrl.toLowerCase().includes('.pdf')) return true;
  return false;
}

export function getCategorySlug(categoryName) {
  return String(categoryName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-$/, '');
}

export function matchesCategory(item, categorySlugOrName) {
  const targetSlug = getCategorySlug(categorySlugOrName);
  if (item.category && getCategorySlug(item.category) === targetSlug) {
    return true;
  }

  switch (targetSlug) {
    case 'board-books':
      return item.source === 'NCERT' || (item.level && item.level.startsWith('Class'));
    case 'undergraduate-ug':
      return item.level === 'Undergraduate' || item.level === 'All levels' || item.category === 'Undergraduate (UG)';
    case 'postgraduate-pg':
      return item.level === 'Postgraduate' || item.level === 'All levels' || item.category === 'Postgraduate (PG)';
    case 'engineering':
      return item.subject === 'Engineering' || item.category === 'Engineering' || item.subject === 'Physics' || item.subject === 'Computer Science';
    case 'medical':
      return item.subject === 'Medical' || item.subject === 'Biology' || item.category === 'Medical';
    case 'law':
      return item.subject === 'Law' || item.category === 'Law';
    case 'commerce-management':
      return item.subject === 'Commerce' || item.subject === 'Accountancy' || item.subject === 'Business Studies' || item.category === 'Commerce & Management';
    case 'computer-science-it':
      return item.subject === 'Computer Science' || item.subject === 'Informatics Practices' || item.category === 'Computer Science & IT';
    case 'arts-humanities':
      return ['History', 'Geography', 'Political Science', 'Economics', 'Sociology', 'Psychology'].includes(item.subject) || item.category === 'Arts & Humanities';
    case 'science':
      return ['Science', 'Physics', 'Chemistry', 'Biology', 'Mathematics', 'Astronomy', 'Environmental Science'].includes(item.subject) || item.category === 'Science';
    case 'competitive-exams':
      return item.type === 'Exam Archive' || item.category === 'Competitive Exams' || item.type === 'Question Bank';
    case 'lab-manuals':
      return item.type === 'Lab Manual' || item.category === 'Lab Manuals';
    case 'question-banks':
    case 'previous-year-papers':
      return item.type === 'Question Bank' || item.type === 'Exam Archive' || item.category === 'Question Banks' || item.category === 'Previous Year Papers';
    case 'notes':
    case 'handwritten-notes':
      return item.type === 'Notes' || item.category === 'Notes' || item.category === 'Handwritten Notes';
    case 'projects':
    case 'assignments':
      return item.type === 'Project Repository' || item.category === 'Projects' || item.category === 'Assignments';
    default: {
      const normTitle = targetSlug.replace(/-/g, ' ');
      const itemStr = `${item.title} ${item.description} ${item.subject || ''} ${item.type || ''} ${item.category || ''}`.toLowerCase();
      return normTitle.split(' ').some((word) => word.length > 3 && itemStr.includes(word));
    }
  }
}

export function getResourcesForCategory(categorySlugOrName, list = []) {
  return list.filter((item) => matchesCategory(item, categorySlugOrName));
}

export function videoMatchesCategory(v, slug) {
  const tSlug = v.tier ? getCategorySlug(v.tier) : '';
  const cSlug = v.category ? getCategorySlug(v.category) : '';
  const sSlug = v.subject ? getCategorySlug(v.subject) : '';
  return tSlug === slug || cSlug === slug || sSlug === slug;
}

export function getVideoId(vid) {
  if (!vid) return 'tVzUXW6siu0';
  if (vid.videoId && vid.videoId.length === 11 && /^[a-zA-Z0-9_-]{11}$/.test(vid.videoId)) return vid.videoId;
  if (vid.id && !vid.id.startsWith('PL') && vid.id.length === 11 && /^[a-zA-Z0-9_-]{11}$/.test(vid.id)) return vid.id;
  return 'tVzUXW6siu0';
}

/** Strip a trailing "— Class 12" so the class is not repeated next to the class badge. */
export function displayBookTitle(item) {
  const title = String(item?.title || '');
  const level = item?.level || '';
  if (!level) return title;
  const suffix = new RegExp(`\\s+[—–-]\\s+${level.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i');
  return title.replace(suffix, '') || title;
}

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function editDistanceWithinOne(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/**
 * Build a reusable search index once per catalog.
 * Each entry keeps a precomputed lowercase haystack.
 */
export function buildSearchIndex(entries) {
  return entries.map((entry) => ({
    ...entry,
    _title: normalize(entry.title),
    _text: normalize(entry.searchText || ''),
    _tokens: normalize(entry.searchText || '').split(' ').filter(Boolean),
  }));
}

/** Rank indexed entries against a query. Returns scored matches, best first. */
export function rankSearch(index, query, limit = 20) {
  const q = normalize(query);
  if (!q) return [];
  const terms = q.split(' ').filter(Boolean);
  const scored = [];

  for (const entry of index) {
    let score = 0;
    if (entry._title === q) score = 100;
    else if (entry._title.startsWith(q)) score = 80;
    else if (entry._title.includes(q)) score = 60;

    if (!score) {
      let matched = 0;
      for (const term of terms) {
        if (entry._title.includes(term)) {
          matched += 1;
          score += 20;
        } else if (entry._text.includes(term)) {
          matched += 1;
          score += 10;
        } else if (term.length >= 4 && entry._tokens.some((t) => t.length >= 3 && editDistanceWithinOne(term, t))) {
          matched += 1;
          score += 6;
        } else {
          break;
        }
      }
      if (matched !== terms.length) continue;
    }
    scored.push({ entry, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.entry);
}
