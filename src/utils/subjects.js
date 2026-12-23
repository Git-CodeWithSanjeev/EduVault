/**
 * Subject & Category Classification Helpers & Constants
 */

export const NCERT_CLASSES = [
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6',
  'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12',
];

export const SUBJECT_ICONS = {
  Physics: '⚛️', Chemistry: '🧪', Mathematics: '📐', Maths: '📐', Biology: '🧬',
  English: '📖', Hindi: '📜', History: '🏛️', Geography: '🌍',
  Economics: '📊', 'Political Science': '🗳️', Sociology: '👥',
  Psychology: '🧠', 'Computer Science': '💻', 'Informatics Practices': '🖥️', 'Computer Science / IP': '💻',
  Accountancy: '🧾', 'Business Studies': '💼', Sanskrit: '🕉️',
  'Physical Education': '🏃', PE: '🏃', 'Fine Arts': '🎨', Music: '🎵',
  Science: '🔬', 'Social Science': '🌐', 'Environmental Science': '🌿',
  'Environmental Studies (EVS)': '🌱', EVS: '🌱',
  'Home Science': '🏠', Urdu: '✒️', Philosophy: '🤔', 'Literature & Classics': '📜',
  'Finance & Commerce': '💹', Medical: '🩺', Astronomy: '🌌', Law: '⚖️',
};

/** Get icon for a given subject */
export function subjectIcon(subject) {
  return SUBJECT_ICONS[subject] || '📚';
}

/** Determine CSS color class for book covers based on subject/category/title */
export function getSubjectColorClass(subject, category, title) {
  const s = ((subject || '') + ' ' + (category || '') + ' ' + (title || '')).toLowerCase();

  if (s.includes('physic')) return 'c-physics';
  if (s.includes('chem')) return 'c-chemistry';
  if (s.includes('bio') || s.includes('medic')) return 'c-biology';
  if (s.includes('math') || s.includes('stat') || s.includes('algebra')) return 'c-math';
  if (s.includes('computer') || s.includes('python') || s.includes('code') || s.includes('tech') || s.includes('engg') || s.includes('engineering')) return 'c-tech';
  if (s.includes('history') || s.includes('geography') || s.includes('polity') || s.includes('social') || s.includes('humanities')) return 'c-history';
  if (s.includes('law') || s.includes('const')) return 'c-law';
  if (s.includes('commerce') || s.includes('business') || s.includes('account') || s.includes('mgmt') || s.includes('econom')) return 'c-commerce';
  if (s.includes('hindi') || s.includes('sanskrit')) return 'c-hindi';
  if (s.includes('english')) return 'c-english';
  return 'c-general';
}

const SUBJECT_ORDER = [
  'English',
  'Hindi',
  'Sanskrit',
  'Urdu',
  'Mathematics',
  'Science',
  'Physics',
  'Chemistry',
  'Biology',
  'Environmental Studies',
  'Social Science',
  'History',
  'Geography',
  'Political Science',
  'Economics',
  'Accountancy',
  'Business Studies',
  'Computer Science / IP',
  'Computer Science',
  'Informatics Practices',
  'Psychology',
  'Sociology',
  'Physical Education',
];

/** Normalize catalog subject labels so related books share one group. */
export function normalizeSubject(subject) {
  const value = String(subject || '').trim();
  if (!value) return 'General';
  if (/^maths?$/i.test(value) || /^mathematics$/i.test(value)) return 'Mathematics';
  if (value === 'EVS' || /^environmental studies/i.test(value)) return 'Environmental Studies';
  if (value === 'PE' || /^physical education$/i.test(value)) return 'Physical Education';
  return value;
}

function compareSubjects(a, b) {
  const ai = SUBJECT_ORDER.indexOf(a);
  const bi = SUBJECT_ORDER.indexOf(b);
  if (ai === -1 && bi === -1) return a.localeCompare(b);
  if (ai === -1) return 1;
  if (bi === -1) return -1;
  return ai - bi;
}

/** Group books into subject sections in a stable curriculum order. */
export function groupBooksBySubject(bookList = []) {
  const map = new Map();
  for (const book of bookList) {
    const subject = normalizeSubject(book.subject || book.category);
    if (!map.has(subject)) map.set(subject, []);
    map.get(subject).push(book);
  }
  return [...map.entries()]
    .sort((a, b) => compareSubjects(a[0], b[0]))
    .map(([subject, books]) => ({ subject, books }));
}

/** Unique normalized subjects for a book list, in curriculum order. */
export function listSubjects(bookList = []) {
  return groupBooksBySubject(bookList).map((group) => group.subject);
}

/** Group NCERT books by class level and subject */
export function groupByClass(bookList) {
  const map = {};
  for (const b of bookList) {
    const cls = b.level || 'Other';
    if (!map[cls]) map[cls] = {};
    const subj = b.subject || 'General';
    if (!map[cls][subj]) map[cls][subj] = [];
    map[cls][subj].push(b);
  }
  return map;
}
