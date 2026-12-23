import { ncertBooks } from '@/data/ncert-books';

function classNumber(course) {
  const direct = Number(course?.classNum);
  if (Number.isInteger(direct) && direct >= 1 && direct <= 12) return direct;
  if (course?.classNum === 'UG' || course?.classNum === 'Exams') return null;
  const fromLevel = String(course?.level || course?.gradeLevel || '').match(/class\s*(\d{1,2})/i);
  if (!fromLevel) return null;
  const value = Number(fromLevel[1]);
  return value >= 1 && value <= 12 ? value : null;
}

function wantedSubjects(course, classNum) {
  const subject = String(course?.subject || '').trim();
  if (!subject) return [];

  if (subject === 'Science' && classNum <= 5) return ['Environmental Studies (EVS)', 'EVS'];
  if (subject === 'Science') return ['Science'];
  if (['Physics', 'Chemistry', 'Biology'].includes(subject) && classNum <= 10) return ['Science', subject];
  if (subject === 'English' || subject === 'English Core') return ['English'];
  if ((subject === 'Social Studies' || subject === 'Social Science') && classNum <= 5) {
    return ['Environmental Studies (EVS)', 'EVS', 'Social Science'];
  }
  if (subject === 'Social Studies' || subject === 'Social Science') return ['Social Science'];
  if (subject === 'Mathematics' || subject === 'Maths') return ['Mathematics', 'Maths'];
  if (subject.startsWith('Computer Science')) return ['Computer Science / IP'];
  if (subject === 'Information Technology' || subject.startsWith('Information Technology')) return [];
  return [subject];
}

function preferredMedium(course) {
  const subject = String(course?.subject || '');
  if (subject === 'Hindi') return 'Hindi';
  if (subject === 'Sanskrit') return 'Sanskrit';
  return 'English';
}

function isReadableChapter(chapter) {
  const id = String(chapter?.id || '').toLowerCase();
  return id && id !== 'ps' && id !== 'an';
}

function preferBook(a, b, course) {
  const subject = String(course?.subject || '');
  const aPython = /computer science with python/i.test(a.title || '');
  const bPython = /computer science with python/i.test(b.title || '');
  if (subject.startsWith('Computer Science') && aPython !== bPython) return aPython ? -1 : 1;
  const aChapters = Array.isArray(a.chapters) ? a.chapters.length : 0;
  const bChapters = Array.isArray(b.chapters) ? b.chapters.length : 0;
  return bChapters - aChapters;
}

export function getVideoTextbooks(course) {
  const classNum = classNumber(course);
  if (!classNum) return [];

  const subjects = wantedSubjects(course, classNum);
  if (subjects.length === 0) return [];

  const medium = preferredMedium(course);
  const seen = new Set();
  const books = ncertBooks
    .filter((book) => book.classLevel === classNum && subjects.includes(book.subject) && book.medium === medium)
    .sort((a, b) => preferBook(a, b, course));

  const selected = [];
  for (const book of books) {
    const key = `${book.title}|${book.medium}`;
    if (seen.has(key) || seen.has(book.id)) continue;
    seen.add(key);
    seen.add(book.id);
    selected.push({
      id: book.id,
      title: book.title,
      subject: book.subject,
      level: book.level,
      classLevel: book.classLevel,
      medium: book.medium,
      coverUrl: book.coverUrl || '',
      source: 'NCERT',
      chapters: (book.chapters || [])
        .filter(isReadableChapter)
        .map((chapter) => ({ id: chapter.id, name: chapter.name })),
    });
  }

  return selected;
}
