import Link from 'next/link';

export const metadata = {
  title: 'Page not found',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <section className="route-error">
      <h1>We could not find that page</h1>
      <p>The textbook or page you opened may have moved. Browse the library to find another resource.</p>
      <div className="route-error-actions">
        <Link href="/library">Browse library</Link>
        <Link href="/">Go home</Link>
      </div>
    </section>
  );
}
