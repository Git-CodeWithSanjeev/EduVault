const STOP_WORDS = new Set([
  'class', 'chapter', 'full', 'shot', 'boards', 'board', 'ncert', 'complete', 'lesson',
  'video', 'explanation', 'exercise', 'worksheet', 'the', 'and', 'for', 'with', 'from',
  'part', 'book', 'cbse', 'theory', 'pyqs', 'introduction', 'overview', 'syllabus',
  'one', 'shot', 'best', 'study', 'notes', 'revision', 'important', 'questions',
]);

const NUMBER_WORDS = {
  one: '1', two: '2', three: '3', four: '4', five: '5',
  six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  twenty: '20', thirty: '30', forty: '40', fifty: '50',
};

function stem(token) {
  if (token.length > 4 && token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1);
  return token;
}

export function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty)\b/g, (word) => NUMBER_WORDS[word] || word)
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(value) {
  return normalizeText(value)
    .split(' ')
    .filter((token) => token && !STOP_WORDS.has(token) && (token.length > 2 || /^\d+$/.test(token)))
    .map(stem);
}

function chapterLabel(name) {
  return String(name || '').replace(/^\d+\.\s*/, '').trim();
}

function isSkippableChapter(chapter) {
  const id = String(chapter?.id || '').toLowerCase();
  const name = String(chapter?.name || '');
  return id === 'ps' || id === 'an' || /prelims|answers?\s*&\s*solutions/i.test(name);
}

export function scoreChapter(lessonTitle, chapterName) {
  const lesson = normalizeText(lessonTitle);
  const label = chapterLabel(chapterName);
  const labelNorm = normalizeText(label);
  if (!lesson || !labelNorm) return 0;

  let score = 0;
  if (labelNorm.length >= 6 && lesson.includes(labelNorm)) score += 14;
  const compactLesson = lesson.replace(/\s+/g, '');
  const compactLabel = labelNorm.replace(/\s+/g, '');
  if (compactLabel.length >= 4 && /[\u0900-\u097f]/.test(compactLabel) && compactLesson.includes(compactLabel)) score += 14;

  const parenthetical = [...label.matchAll(/\(([^)]+)\)/g)].map((match) => normalizeText(match[1]));
  for (const phrase of parenthetical) {
    if (phrase.length >= 4 && lesson.includes(phrase)) score += 9;
  }

  const lessonTokens = new Set(tokens(lessonTitle));
  const chapterTokens = tokens(label);
  if (chapterTokens.length === 0) return score;

  let hits = 0;
  for (const token of chapterTokens) {
    if (lessonTokens.has(token)) hits += 1;
  }
  score += (hits / chapterTokens.length) * 7;

  for (const token of chapterTokens) {
    if (token.length >= 6 && lessonTokens.has(token)) score += 2;
  }

  score += aliasScore(lesson, labelNorm);
  return score;
}

const TOPIC_ALIASES = [
  { lesson: /\b(about myself|my body|myself)\b/, chapter: /\b(about me|my body|myself)\b/ },
  { lesson: /\b(shapes?|what is long|what is round)\b/, chapter: /\bshapes?\b/ },
  { lesson: /\bnumbers? (from )?1 to 9\b/, chapter: /\bnumbers? 1 to 9\b/ },
  { lesson: /\bnumbers? (from )?10 to 20\b|\bten to twenty\b/, chapter: /\bnumbers? 10 to 20\b/ },
  { lesson: /\baddition\b|\badd our points\b/, chapter: /\baddition\b/ },
  { lesson: /\bsubtraction\b/, chapter: /\bsubtraction\b/ },
  { lesson: /\bmeasurement\b|\bjugs and mugs\b/, chapter: /\bmeasurement\b/ },
  { lesson: /\btime\b|\bmy funday\b/, chapter: /\btime\b/ },
  { lesson: /\bmoney\b|\bhow much can you carry\b/, chapter: /\bmoney\b|\bcarry\b/ },
  { lesson: /\bdata handling\b/, chapter: /\bdata handling\b/ },
  { lesson: /\bpatterns?\b/, chapter: /\bpatterns?\b/ },
  { lesson: /\bcounting in groups\b|\btens and ones\b/, chapter: /\bcounting\b|\btens\b/ },
];

function aliasScore(lesson, chapter) {
  let score = 0;
  for (const alias of TOPIC_ALIASES) {
    if (alias.lesson.test(lesson) && alias.chapter.test(chapter)) score += 8;
  }
  return score;
}

function bookHintScore(lessonTitle, book) {
  const lesson = normalizeText(lessonTitle);
  const title = normalizeText(book?.title || '');
  const shortTitle = title.split(' class ')[0];
  let score = 0;
  if (shortTitle.length >= 5 && lesson.includes(shortTitle)) score += 4;
  if (/\bcivics\b/.test(lesson) && /political|civics|democratic/i.test(book?.title || '')) score += 5;
  if (/\bhistory\b/.test(lesson) && /history|pasts|contemporary world/i.test(book?.title || '')) score += 5;
  if (/\bgeography\b/.test(lesson) && /geography|habitat|earth|india/i.test(book?.title || '')) score += 5;
  if (/\beconomics\b/.test(lesson) && /economic/i.test(book?.title || '')) score += 5;
  if (/\bhornbill\b/.test(lesson) && /hornbill/i.test(book?.title || '')) score += 6;
  if (/\bflamingo\b/.test(lesson) && /flamingo/i.test(book?.title || '')) score += 6;
  if (/\bmarigold\b/.test(lesson) && /marigold/i.test(book?.title || '')) score += 6;
  if (/\bmridang\b/.test(lesson) && /mridang/i.test(book?.title || '')) score += 6;
  return score;
}

export function matchLessonToTextbooks(lessonTitle, books) {
  const list = Array.isArray(books) ? books : [];
  let bestChapter = null;

  for (const book of list) {
    const hint = bookHintScore(lessonTitle, book);
    for (const chapter of book.chapters || []) {
      if (isSkippableChapter(chapter)) continue;
      const score = scoreChapter(lessonTitle, chapter.name) + hint;
      if (!bestChapter || score > bestChapter.score) {
        bestChapter = { book, chapter, score };
      }
    }
  }

  if (bestChapter && bestChapter.score >= 8) return bestChapter;

  const hintedBook = list
    .map((book) => ({ book, score: bookHintScore(lessonTitle, book) }))
    .sort((a, b) => b.score - a.score)[0];

  if (hintedBook && hintedBook.score >= 5) {
    return { book: hintedBook.book, chapter: null, score: hintedBook.score };
  }

  if (list.length === 1) return { book: list[0], chapter: null, score: 0 };
  return list[0] ? { book: list[0], chapter: null, score: 0 } : null;
}
