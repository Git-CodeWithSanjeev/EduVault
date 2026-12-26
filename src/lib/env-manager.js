/**
 * Environment values are read from process.env only.
 * HTTP requests must never rewrite .env or host secrets.
 */

export function readEnvConfig() {
  return {};
}

export function updateEnvConfig() {
  throw new Error('Environment variables cannot be changed over HTTP.');
}
