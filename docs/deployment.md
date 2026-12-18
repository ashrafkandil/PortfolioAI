# Deployment

## One-site layout

The production build contains the entrance page, the portfolio app, and the
Journey page and media. The same origin serves both the frontend and its API:

- `/` - entrance page
- `/portfolio/` - existing database-driven portfolio and hash views
- `/journey/` - standalone Journey player and chapter cards
- `/api/*` - portfolio, Journey, resume, avatar, and contact endpoints

`public/journey/` is copied into `dist/journey/` by Vite. The Node server and
Vercel both serve `/journey/` as its own HTML page (with byte-range media
delivery for seeking). The Journey opens directly on the cold-open studio with
sound enabled; its copy and chapters are loaded from the database on each open.

## Database

Turso is the only database used by deployed runtimes. `TURSO_DATABASE_URL` and
`TURSO_AUTH_TOKEN` are required in production and on Vercel; `DB_PATH` cannot
override them. Local development and tests may use SQLite through `DB_PATH`, or
Turso when both Turso settings are present. With neither configured, local
development uses `server/data/portfolio.db`.

Startup initializes and migrates the schema only. It does not seed profile or
Journey content, read `seed-data.json`, or backfill missing rows. The browser
loads portfolio and Journey content from database APIs with cache disabled.
`npm run seed` remains an explicit maintenance action for populating a local
database, not part of the site runtime.

Turso is the production database because Vercel Functions have an ephemeral
filesystem and cannot keep writes in a local SQLite file. Hosted Turso uses the
fetch-only `@libsql/client/web` client so Vercel Functions do not need the
native `libsql` binary, which Vercel's file tracer cannot bundle. Local
`file:` databases continue to use the Node client. Local tests set `DB_PATH` to
a temporary file, so they never touch the hosted database.

To copy an existing local SQLite database (including edits and all resume
tables) into an empty Turso database:

```sh
node --env-file=.env scripts/migrate-local-to-turso.mjs --source <snapshot.db>
```

The target schema is initialized by `server/db.js` first; the script then copies
parent-first, verifies row counts, skips legacy tables no longer in the schema,
and refuses to overwrite tables that already contain rows. Create the snapshot
with `npm run db:backup` (it uses `VACUUM INTO` while the local server runs, so
WAL changes are included).

## Local development

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. The launcher starts both the API and Vite and
passes the selected API port to Vite's proxy. If either the requested API port
or Vite port is occupied, it chooses a free port for that service; all frontend
API requests still use the same origin. Set `PORT` or `VITE_PORT` when you need
specific starting ports.

`npm run dev` and `npm start` load `.env` when it exists. To develop against
local SQLite, set `DB_PATH`; for a local production-style run, configure both
Turso values. Copy `.env.example` to `.env` and fill in only what you need.
Never commit `.env` or tokens.

## Vercel deployment

The repository is configured for a single Vercel project:

- `vercel.json` sets the Vite build (`npm run build` -> `dist`), routes
  `/api/:path*` to the Express serverless function at `api/index.js`, rewrites
  `/portfolio` and `/portfolio/` to the SPA shell, and redirects `/journey` to
  `/journey/` so its relative assets resolve.
- `api/index.js` exports the Express API built by `server/app.js` (no local
  listener and no static middleware; Vercel serves `dist/` from its CDN).
- `server/index.js` remains the local Node listener, adding `express.static` and
  the SPA fallback for self-hosted deployments.
- `server/db.js` requires Turso credentials in production; Vercel Functions do
  not need a writable disk.
- `server/fonts/` is included in the function bundle for the resume PDF
  templates via `functions["api/index.js"].includeFiles`.

Deploy steps:

1. Import the repository into Vercel (framework preset: Vite), or run
   `vercel link` and `vercel deploy` after `vercel login`.
2. In the Vercel project's Environment Variables, set for Production (and
   Preview if desired):
   - `TURSO_DATABASE_URL` - the database URL from `turso db show <name> --url`
   - `TURSO_AUTH_TOKEN` - a token from `turso db tokens create <name>`
   - `GEMINI_API_KEY` (optional) - enables AI avatar answers, voice questions,
     and translation; without it the avatar answers locally from database data.
3. Deploy. Check `/api/health`, `/api/site-data`, `/api/journey`,
   `/api/resumes`, and `/journey/` on the deployment URL.

Do not set `DB_PATH` in Vercel. The deployed runtime always uses Turso. Do not
commit `.env`; configure secrets in Vercel.

## Node host

Use Node.js 22.12 or newer (Node 24 is recommended). From the repository root:

```sh
npm ci
npm run build
```

For a self-hosted Node deployment, set `TURSO_DATABASE_URL` and
`TURSO_AUTH_TOKEN` along with `PORT`:

```sh
npm start
```

`npm start` enables production mode and uses the configured Turso database directly.
`npm run seed` is a
separate, explicit maintenance command and is not run by the website.

## Container deployment

The included `Dockerfile` builds the frontend and runs the Express API in one
image. Production containers require `TURSO_DATABASE_URL` and
`TURSO_AUTH_TOKEN`; the Compose file reads them from the environment.

1. Set both Turso variables in `.env` or the container environment.
2. Run `docker compose up --build -d`.
3. Open `http://localhost:3001/`.

For another host, pass the Turso credentials and route the public domain to the
container's HTTP port. Configure HTTPS at the host's reverse proxy. Optional
avatar credentials remain server environment variables; they are not frontend
build values.

Back up the database before a release using Turso's backup/dump tooling. To roll
back application code, run the previous image against the same Turso database.

## Provider requirements

The deployed app runs as a Node service or Vercel Functions backed by Turso
(hosted libSQL). SQLite remains available for local development and tests only.
