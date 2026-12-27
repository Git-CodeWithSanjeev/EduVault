# EduVault

EduVault is a Next.js library for NCERT textbooks, OpenStax books, Open Library titles, and curated video courses.

## Local run

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env` and fill in the required values. At minimum, set `SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `MONGODB_URI`. Redis is required for signup/reset OTPs. SMTP is required to send verification, reset, and contribution emails.

## Stack

- Next.js App Router and React
- MongoDB for user accounts and saved library items
- Redis for OTPs, rate limits, and reading progress
- SMTP for transactional email
- Google OAuth for sign-in
- Cloudflare R2 for hosted NCERT PDFs, with `/api/pdf` as a fallback proxy
- Custom admin console at `/admin`

## Content hosting

EduVault indexes official and open-license learning resources. NCERT chapter PDFs may be stored on Cloudflare R2 and served from that bucket or through the PDF proxy. Publisher files remain the property of their respective owners.

## Notes

- Do not commit `.env`.
- Admin secrets are read from host environment variables and cannot be changed over HTTP.
- There is no Meilisearch, PostgreSQL, Auth.js, or background moderation pipeline in this codebase.

## MongoDB password rotation

A historical MongoDB URI was committed in git history. Rotate the Atlas database user password; do not rewrite git history or force-push.

1. In MongoDB Atlas, open Database Access and edit the EduVault database user.
2. Set a new password and save.
3. Update `MONGODB_URI` in the Vercel project environment variables with the new password.
4. Update local `.env` `MONGODB_URI` with the same new password.
5. Redeploy production, then confirm email login and registration still connect.

Until those environment values are updated, the app will fail to reach MongoDB.
