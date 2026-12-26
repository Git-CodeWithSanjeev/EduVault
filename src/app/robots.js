import { absoluteUrl } from '@/lib/seo';

const PRIVATE_PATHS = [
  '/api/',
  '/api/pdf',
  '/pdf/proxy',
  '/admin',
  '/profile',
  '/my-library',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/auth/',
  '/outbound/',
];

export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: PRIVATE_PATHS,
      },
      {
        userAgent: ['Googlebot', 'GoogleOther', 'Google-InspectionTool', 'Bingbot'],
        allow: '/',
        disallow: PRIVATE_PATHS,
      },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
