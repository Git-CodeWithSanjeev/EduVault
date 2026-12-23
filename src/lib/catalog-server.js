import 'server-only';
import { items, cats, getCategorySlug, getResourcesForCategory } from '@/data/catalog';
import { ncertBooks } from '@/data/ncert-books';
import { STORED_NCERT_CODES } from '@/data/stored-ncert-codes';
import { educationalGalleryData } from '@/data/video-playlists';
import { educationalVideos } from '@/data/videos';
import { hasAccessiblePdf, videoMatchesCategory } from '@/lib/catalog';

const BOOK_FIELDS = [
  'id', 'code', 'title', 'source', 'subject', 'level', 'classLevel', 'type', 'license',
  'medium', 'url', 'category', 'pdfUrl', 'coverUrl', 'authors', 'author', 'firstPublishYear',
];

const VIDEO_FIELDS = [
  'id', 'tier', 'classNum', 'gradeLevel', 'level', 'subject', 'playlistId', 'videoId',
  'title', 'channel', 'focusArea', 'category', 'duration', 'videoCount', 'thumbnail',
];

function pick(obj, fields) {
  const out = {};
  for (const key of fields) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') out[key] = obj[key];
  }
  return out;
}

export function slimBook(book) {
  const slim = pick(book, BOOK_FIELDS);
  slim.canRead = hasAccessiblePdf(book);
  if (book.description) slim.description = String(book.description).slice(0, 180);
  if (Array.isArray(book.chapters)) slim.chapterCount = book.chapters.length;
  if (Array.isArray(book.authors)) slim.authors = book.authors.join(', ');
  return slim;
}

export function slimVideo(video) {
  const slim = pick(video, VIDEO_FIELDS);
  const description = video.whyHighQuality || video.description || '';
  if (description) slim.whyHighQuality = String(description).slice(0, 180);
  const lessons = Array.isArray(video.lessons) ? video.lessons.length : 0;
  slim.videoCount = Number(video.videoCount) || lessons || undefined;
  if (!slim.videoCount) delete slim.videoCount;
  return slim;
}

let booksCache = null;
let videosCache = null;

export function getSlimBooks() {
  if (!booksCache) booksCache = items.map(slimBook);
  return booksCache;
}

let cardBooksCache = null;
export function getCardBooks() {
  if (!cardBooksCache) {
    cardBooksCache = getSlimBooks().map(({ description, url, pdfUrl, license, authors, ...rest }) => rest);
  }
  return cardBooksCache;
}

export function getSlimVideos() {
  if (!videosCache) {
    const seen = new Set();
    const list = [];
    for (const v of [...educationalGalleryData, ...educationalVideos]) {
      const key = v.id || v.videoId || v.playlistId;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push(slimVideo(v));
    }
    videosCache = list;
  }
  return videosCache;
}

export function findBook(id) {
  if (!id) return null;
  const normalized = String(id).trim().replace(/\s+/g, '-');
  return items.find((b) => b.id === id || b.id === normalized) || null;
}

export function findGalleryVideo(id) {
  if (!id) return null;
  return (
    educationalGalleryData.find((v) => v.id === id || v.videoId === id || v.playlistId === id) ||
    educationalVideos.find((v) => v.id === id || v.videoId === id || v.playlistId === id) ||
    null
  );
}

export function getCatalogStats() {
  return {
    books: items.length,
    ncertTextbooks: ncertBooks.length,
    storedNcertTextbooks: STORED_NCERT_CODES.length,
    videos: getSlimVideos().length,
    playlists: educationalGalleryData.length,
  };
}

export function getCategorySummaries() {
  const videos = getSlimVideos();
  return cats.map((name) => {
    const slug = getCategorySlug(name);
    return {
      name,
      slug,
      books: getResourcesForCategory(slug).length,
      videos: videos.filter((v) => videoMatchesCategory(v, slug)).length,
    };
  });
}

export function getSearchIndex() {
  const books = getSlimBooks().map((b) => ({
    type: b.source === 'NCERT' ? 'ncert' : 'book',
    id: b.id,
    title: b.title,
    meta: `${b.subject || 'Textbook'} · ${b.level || (b.classLevel ? `Class ${b.classLevel}` : 'Open Resource')}${b.source ? ` · ${b.source}` : ''}`,
    url: b.canRead ? `/read/${b.id}` : `/resource/${b.id}`,
    iconType: b.source === 'NCERT' ? 'ncert' : 'book',
    badge: b.source === 'NCERT' ? 'NCERT' : (b.source || 'Book'),
    searchText: [b.title, b.subject, b.author, b.authors, b.level, b.source, b.category, b.medium, b.description].filter(Boolean).join(' '),
  }));
  const videos = getSlimVideos().map((v) => ({
    type: 'video',
    id: v.id || v.videoId,
    title: v.title,
    meta: `Video Course · ${v.channel || 'EduVault'} · ${v.category || v.subject || 'Educational'}`,
    url: `/video/${v.id || v.videoId}`,
    iconType: 'video',
    badge: 'Video',
    searchText: [v.title, v.channel, v.category, v.subject, v.tier, v.whyHighQuality].filter(Boolean).join(' '),
  }));
  return [...books, ...videos];
}

export { cats };
