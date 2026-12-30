# REDSTAR — Record. Transcribe. Learn.

Redstar is a full-stack lecture recording, audio transcription, and study hub built with React, Vite, Tailwind CSS, Express, Node.js, and PostgreSQL.

## Project Structure

```
├── src/                  # React frontend (Landing, Pricing, Auth, Dashboard)
│   ├── components/       # Redstar logo, wave graphics, SVG illustrations, audio player
│   ├── pages/            # Landing, Pricing, Auth, and Dashboard views
│   ├── lib/              # API client and shared types
│   ├── App.tsx
│   └── main.tsx
├── server/               # Express backend modules
│   ├── auth.ts           # scrypt password hashing & HMAC-SHA256 bearer tokens
│   ├── config.ts         # Plan limits & environment configuration
│   ├── db.ts             # PostgreSQL pool (production) with local JSON store fallback
│   ├── audio.ts          # Safe audio upload storage & WAV sample generator
│   ├── transcribe.ts     # Server-side Gemini audio transcription
│   └── routes.ts         # REST API routes
├── database/
│   ├── schema.sql        # PostgreSQL schema (users, recordings, transcripts, subscriptions)
│   └── migrate.ts        # Database migration script
├── server.ts             # Express entry point (mounts Vite middleware in dev, serves dist in prod)
├── render.yaml           # Render Blueprint (API Web Service + Static Site + PostgreSQL)
└── .env.example          # Environment variable template
```

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in `GEMINI_API_KEY` (and optionally `DATABASE_URL`).
3. If using PostgreSQL, run the schema migration:
   ```bash
   npm run db:migrate
   ```
4. Start the full-stack development server:
   ```bash
   npm run dev
   ```
   The app runs on `http://localhost:3000`. When `DATABASE_URL` is unset locally, the backend uses a structured local JSON store in `data/` so you can test immediately.

## Deploying on Render (via GitHub)

1. Push this repository to GitHub.
2. In Render, click **New → Blueprint** and select your repository. Render reads `render.yaml` and creates:
   - **`redstar-db`**: Render PostgreSQL database.
   - **`redstar-api`**: Render Web Service running the Express backend, migrations, and API.
   - **`redstar-frontend`**: Render Static Site serving the compiled React build.
3. Configure environment variables:
   - On **`redstar-api`**:
     - `GEMINI_API_KEY`: Your Gemini API key for lecture transcription.
     - `ALLOWED_ORIGINS`: Your static site URL (e.g. `https://redstar-frontend.onrender.com`).
     - `APP_URL`: Your API URL (e.g. `https://redstar-api.onrender.com`).
   - On **`redstar-frontend`**:
     - `VITE_API_URL`: Your API URL (e.g. `https://redstar-api.onrender.com`).
4. Note: `SESSION_SECRET` and `DATABASE_URL` are automatically wired by `render.yaml`.
5. Redeploy if you updated any `VITE_*` variables so Vite bakes `VITE_API_URL` into the static build.

### Single-Service Option

Because `server.ts` serves both `/api/*` and the compiled `dist/` frontend in production, you can alternatively deploy just **`redstar-api`** + **`redstar-db`** as a single origin with `VITE_API_URL` left empty.

## Environment Variables

| Variable | Description |
| --- | --- |
| `GEMINI_API_KEY` | Server-side key for audio transcription |
| `DATABASE_URL` | PostgreSQL connection string (Render injects automatically) |
| `DATABASE_SSL` | Set to `true` for Render PostgreSQL SSL connections |
| `SESSION_SECRET` | Random secret used to sign bearer session tokens |
| `ALLOWED_ORIGINS` | Comma-separated origins allowed for CORS |
| `APP_URL` | Base URL of the deployed backend |
| `VITE_API_URL` | Optional API origin when frontend and backend run on separate domains |
