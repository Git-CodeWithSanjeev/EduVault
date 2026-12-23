import '@/styles/globals.css';
import { Suspense } from 'react';
import { Quicksand } from 'next/font/google';
import { Providers } from './providers';
import { Shell } from '@/components/Shell';

const quicksand = Quicksand({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-sans',
});

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://edvault-psi.vercel.app'),
  title: {
    default: 'EduVault — Free Books & Study Material',
    template: '%s · EduVault',
  },
  description: '386+ verified free textbooks, NCERT, OpenStax, and video lectures.',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-48x48.png', type: 'image/png', sizes: '48x48' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'EduVault — Free Books & Study Material',
    description: '386+ verified free textbooks, NCERT, OpenStax, and video lectures.',
    images: ['/og-image.png'],
    type: 'website',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={quicksand.variable} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('eduvault-theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}}catch(e){}})();`,
          }}
        />
      </head>
      <body className={quicksand.className}>
        <Providers>
          <Suspense fallback={<div className="route-loading" role="status">Loading EduVault…</div>}>
            <Shell>
              {children}
            </Shell>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
