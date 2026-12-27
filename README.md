# EduVault

**EduVault** is a free, open educational library built with Next.js (`16.4.6`) that provides structured access to **318** textbooks and learning resources (including **238** official NCERT textbooks across Classes 1–12, **76** OpenStax college books, and Open Library resources) alongside **114** curated video courses across **27** categories.

Live deployment: [edvault-psi.vercel.app](https://edvault-psi.vercel.app)

---

## Features

- **Unified Resource Library (`/library`)**
  - Browse by **By Class** (`Class 1`–`Class 12` + medium & subject filters), **OpenStax College**, **Open Library**, and **By Category**, plus instant catalog search (`/api/catalog`, `Ctrl + K`).
- **Integrated PDF Reader (`/read/[id]`)**
  - Powered by `@embedpdf/viewer` (PDFium WebAssembly engine, loadable via Cloudflare R2 CDN or local `/vendor/embedpdf/`), with automatic fallback to the browser's native byte-range viewer for large PDFs.
  - Direct CORS-verified loading from **Cloudflare R2** (`227` mirrored NCERT books) and **OpenStax** (`assets.openstax.org`), falling back to a hardened `/api/pdf` proxy when needed.
  - Chapter progress & resume tracking saved locally and synced to Redis for signed-in users (`/api/pdf/progress`).
- **Curated Video Courses (`/videos` & `/video/[id]`)**
  - Organized across Classes 1–12, Undergraduate (UG), and Competitive tracks with privacy-enhanced YouTube embeds (`youtube-nocookie.com`), playlist navigation, speed controls, matching NCERT textbook recommendations, and progress tracking.
- **Authentication & Personal Study Vault (`/login`, `/register`, `/my-library`, `/profile`)**
  - Email + password authentication with 6-digit OTP verification (`/verify-email`) and OTP-based password recovery (`/reset-password`), plus **Google Sign-In** (Google Identity Services).
  - Student sessions stored in `HttpOnly`, `SameSite=Lax` cookies (`eduvault_session`) backed by HMAC-SHA256 tokens and `tokenVersion` invalidation.
- **Master Admin Console (`/admin`)**
  - Authenticated via `HttpOnly` admin cookies (`eduvault_admin_session`, scoped to `/api/admin`) with Redis-backed `jti` session revocation, 10-minute inactivity auto-lock, MongoDB/Redis/SMTP diagnostic tests, user management, and signup analytics.

---

## Tech Stack

- **Framework:** Next.js `16.4.6` (App Router + Pages `/api/pdf` streaming route), React `19.2.8`
- **Database:** MongoDB Atlas via Mongoose (`9.13.6`) with serverless connection pooling
- **Cache, OTP & Rate Limiting:** Redis (`ioredis`) with Upstash HTTP REST fallback (`UPSTASH_REDIS_REST_*`)
- **Storage / CDN:** Cloudflare R2 (`@aws-sdk/client-s3`) for NCERT chapter PDFs and EmbedPDF static assets
- **PDF Engine:** `@embedpdf/viewer` (`3.9.0`)
- **Email:** Nodemailer (`11.4.0`) over SMTP
- **Auth:** Google Identity Services (`oauth2` / `tokeninfo` / `userinfo`), `bcryptjs`, HMAC-SHA256 signed `HttpOnly` session cookies

---

## Security & Architecture Highlights

- **Fail-Closed Auth & Rate Limits:** Signup OTPs, password resets, login attempts, failed-login lockouts, OTP attempt lockouts, and API rate limiting rely on Redis and fail closed (`503`) if Redis is unavailable.
- **Cookie-First Sessions & CSRF Checks:** Both student and admin sessions use `HttpOnly` cookies (never stored in browser `localStorage`/`sessionStorage`) with same-origin enforcement on state-changing requests.
- **Hardened `/api/pdf` Proxy:** Enforces HTTPS-only allowlisted document hosts (configured Cloudflare R2 bucket, `ncert.nic.in`, `openstax.org`, `archive.org`), DNS resolution checks blocking private/link-local IP ranges, strict `Range` parsing, `Vary: Range`, and `512 MB` max stream guards.
- **Security Headers:** Enforcing `Content-Security-Policy` (without `'unsafe-eval'` in production), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`.
- **Environment Isolation:** Host secrets are read from environment variables only and cannot be inspected or modified over HTTP (`src/lib/env-manager.js`). Never commit `.env`.

---

## Local Development Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

Key environment variables (see [`.env.example`](.env.example)):

| Variable | Purpose |
|---|---|
| `SESSION_SECRET` | Random secret (`32+` characters) for signing session tokens |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Master credentials for `/admin` |
| `MONGODB_URI` | MongoDB Atlas connection string (`/eduvault?...`) |
| `REDIS_URL` | Redis TLS URL (`rediss://...`) — and/or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `EMAIL_FROM` / `CONTACT_TO` | SMTP configuration for signup OTPs, password resets, and `/contribute` reports |
| `GOOGLE_CLIENT_ID` / `NEXT_PUBLIC_GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth Client ID for Sign-In |
| `YOUTUBE_API_KEY` | Optional server-side YouTube Data API v3 key (RSS fallback works without it) |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET_NAME` / `NEXT_PUBLIC_R2_PUBLIC_URL` | Cloudflare R2 storage & public CDN URL |
| `NEXT_PUBLIC_SITE_URL` | Canonical public URL (e.g. `http://localhost:3000` or production domain) |

### 3. Run Locally
```bash
npm run dev
```
> `predev` and `prebuild` automatically copy `@embedpdf/viewer` assets into `public/vendor/embedpdf/`.

### 4. Production Build & Smoke Tests
```bash
npm run build
npm start
# In another terminal:
npm run smoke
```
*(Set `SMOKE_PORT=<port>` if running on a custom port, or `SMOKE_REQUIRE_REDIS=0` if testing locally without Redis.)*

---

## Content & Attribution

EduVault indexes official and open-license educational material (NCERT official textbooks, OpenStax CC-licensed textbooks, Open Library collections, and public educational YouTube playlists). Original publisher copyrights and licenses belong to their respective owners. See `/about`, `/privacy`, `/terms`, `/disclaimer`, and `/copyright` on the site for full notices.
