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

The database is the single source of truth at runtime; the running site never
falls back to `seed-data.json` or hardcoded content when a query fails or a row
is missing. `seed-data.json` only bootstraps an empty database (and performs the
one-time Journey backfill for older databases).

`server/db.js` selects its target in this order:

1. `DB_PATH` - a local SQLite file (tests, offline development, maintenance).
2. `TURSO_DATABASE_URL` (with `TURSO_AUTH_TOKEN`) - hosted Turso/libSQL.
3. Default local file `server/data/portfolio.db`.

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

`npm run dev` and `npm start` load `.env` when it exists. To develop against the
local SQLite file while Turso credentials are present in `.env`, set `DB_PATH`
as well (`DB_PATH` takes precedence over Turso). Copy `.env.example` to `.env`
and fill in only what you need. Never commit `.env` or tokens.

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
- `server/db.js` connects to Turso when `TURSO_DATABASE_URL` is set; Vercel
  Functions do not need a writable disk.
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

Do not set `DB_PATH` in Vercel: the filesystem is ephemeral, and `DB_PATH` takes
precedence over Turso. Do not commit `.env`; configure secrets in Vercel.

## Node host with persistent storage

Use Node.js 22.12 or newer (Node 24 is recommended). From the repository root:

```sh
npm ci
npm run build
```

For a self-hosted Node deployment, either point `TURSO_DATABASE_URL` and
`TURSO_AUTH_TOKEN` at Turso, or set `PORT` and `DB_PATH` to a file on a
persistent volume. Transfer a consistent backup of the current database to that
path so existing content and all three resume formats are preserved:

```sh
npm run db:backup
npm start
```

`db:backup` prints the snapshot path. Copy that snapshot to the host's `DB_PATH`
before `npm start`; do not copy a live SQLite file while its WAL may contain
committed edits. `npm run seed` is only for a new empty site's bootstrap content;
it does not recreate the current resume database. Do not store the live database
in a temporary deployment directory.

## Container deployment

The included `Dockerfile` builds the frontend and runs the Express API in one
image. It excludes local environment files, databases, and backups. By default
the container reads the local SQLite file under `/data`; you can instead pass
`TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` to use Turso.

1. Run `npm run db:backup` and note the snapshot path printed by the command.
2. Create `deployment-data/` and copy that snapshot into it as `portfolio.db`.
3. Run `docker compose up --build -d`.
4. Open `http://localhost:3001/`.

The sample Compose configuration mounts `deployment-data/` into `/data`; make
that directory writable by the container's `node` user (UID 1000 on Linux).
For another host, build the same image, mount persistent storage at `/data`,
and route the public domain to the container's HTTP port. Configure HTTPS at
the host's reverse proxy. Optional avatar credentials remain server environment
variables; they are not frontend build values.

Back up the database before a release. For Turso, use Turso's own backup/dump
tooling; for local SQLite, `npm run db:backup`. To roll back application code,
run the previous image against the same persistent database or Turso target.
The engineering philosophy section adds a defaulted
`profile.engineering_philosophy` column on startup. Existing profile content
remains intact, and later starts preserve edits to the quote.

## Provider requirements

The app runs either as a single Node service with durable storage for SQLite or
as Vercel Functions backed by Turso (hosted libSQL). Any serverless provider
with an ephemeral filesystem needs a hosted database such as Turso; local
SQLite files cannot persist writes there. The Compose configuration validates
locally. The Node build, API, media delivery, and browser checks passed.
