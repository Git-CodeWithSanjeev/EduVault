import '@/style.css';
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
  title: 'EduVault — Free Books & Study Material',
  description: '386+ verified free textbooks, NCERT, OpenStax, and video lectures.',
  icons: {
    icon: '/favicon.ico',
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
        <link rel="preconnect" href="https://accounts.google.com" />
        <link rel="dns-prefetch" href="https://accounts.google.com" />
        <link rel="preconnect" href="https://www.googleapis.com" />
      </head>
      <body className={quicksand.className}>
        <Providers>
          <Suspense fallback={null}>
            <Shell>
              {children}
            </Shell>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
