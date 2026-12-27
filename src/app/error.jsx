'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function Error({ error, retry, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="route-error" role="alert">
      <h1>This page could not be loaded</h1>
      <p>Something went wrong while opening this part of EduVault. You can try again or go back to the home page.</p>
      <div className="route-error-actions">
        <button type="button" onClick={() => (retry ?? reset)?.()}>Try again</button>
        <Link href="/">Go home</Link>
      </div>
    </section>
  );
}
