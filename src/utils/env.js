/**
 * Server-side / dynamic env helper. Do not use this for browser values:
 * Next.js only inlines static process.env.NEXT_PUBLIC_* property access.
 * VITE_ names remain as a server compatibility fallback.
 */
export function getEnv(key, fallback = '') {
  if (typeof process !== 'undefined' && process.env) {
    if (process.env[key] !== undefined) return process.env[key];
    if (process.env[`NEXT_PUBLIC_${key}`] !== undefined) return process.env[`NEXT_PUBLIC_${key}`];
    if (process.env[`VITE_${key}`] !== undefined) return process.env[`VITE_${key}`];
  }
  return fallback;
}

export const isDev =
  typeof process !== 'undefined' && process.env?.NODE_ENV
    ? process.env.NODE_ENV !== 'production'
    : true;
