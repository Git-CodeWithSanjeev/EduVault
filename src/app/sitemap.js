import { getCategorySummaries, getSlimBooks, getSlimVideos } from '@/lib/catalog-server';
import { absoluteUrl } from '@/lib/seo';

const STATIC_PATHS = [
  { path: '/', priority: 1, changeFrequency: 'daily' },
  { path: '/library', priority: 0.9, changeFrequency: 'daily' },
  { path: '/videos', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/categories', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/about', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/contact', priority: 0.3, changeFrequency: 'monthly' },
  { path: '/contribute', priority: 0.3, changeFrequency: 'monthly' },
  { path: '/privacy', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/terms', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/disclaimer', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/copyright', priority: 0.2, changeFrequency: 'yearly' },
];

export default function sitemap() {
  const books = getSlimBooks();
  const videos = getSlimVideos();
  const categories = getCategorySummaries().filter((category) => category.books + category.videos > 0);

  return [
    ...STATIC_PATHS.map((entry) => ({
      url: absoluteUrl(entry.path),
      changeFrequency: entry.changeFrequency,
      priority: entry.priority,
    })),
    ...categories.map((category) => ({
      url: absoluteUrl(`/category/${category.slug}`),
      changeFrequency: 'weekly',
      priority: 0.7,
    })),
    ...books.map((book) => ({
      url: absoluteUrl(`/resource/${book.id}`),
      changeFrequency: 'weekly',
      priority: 0.8,
    })),
    ...books.filter((book) => book.canRead).map((book) => ({
      url: absoluteUrl(`/read/${book.id}`),
      changeFrequency: 'weekly',
      priority: 0.7,
    })),
    ...videos.map((video) => ({
      url: absoluteUrl(`/video/${video.id || video.videoId}`),
      changeFrequency: 'weekly',
      priority: 0.6,
    })),
  ];
}
