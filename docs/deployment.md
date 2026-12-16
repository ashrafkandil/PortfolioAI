# Deployment

## One-site layout

The production build contains the entrance page, the portfolio app, and the
Journey page and media. One Node server serves the built frontend and its API
from the same origin:

- `/` — entrance page
- `/portfolio/` — existing database-driven portfolio and hash views
- `/journey/` — standalone Journey player and chapter cards
- `/api/*` — existing portfolio, resume, avatar, and contact endpoints

`public/journey/` is copied into `dist/journey/` by Vite. Express serves the
MP4 with byte-range requests, which allows browser seeking.

## Local development

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. The launcher starts both the API and Vite and
passes the selected API port to Vite's proxy. If either the requested API port
or Vite port is occupied, it chooses a free port for that service; all frontend
API requests still use the same origin. Set `PORT` or `VITE_PORT` when you need
specific starting ports. The Journey directory resolves to its own HTML page
in development and in the production build.

## Node host with persistent storage

Use Node.js 22.12 or newer (Node 24 is recommended), and attach persistent
storage for the SQLite database. From the repository root:

```sh
npm ci
npm run build
```

Set `PORT` to the host's assigned port and `DB_PATH` to a file on its persistent
volume. Transfer a consistent backup of the current database to that path so
the existing site content and all three resume formats are preserved:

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

The included `Dockerfile` builds the frontend and runs the existing Express API
in one image. It excludes local environment files, databases, and backups. The
database is mounted separately so rebuilds preserve it.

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

Back up the persistent database before a release. To roll back application
code, run the previous image against the same persistent database.
The engineering philosophy section adds a defaulted `profile.engineering_philosophy`
column on startup. Existing profile content remains intact, and later starts
preserve edits to the quote.

## Provider requirements

The repository is not tied to a hosting company. A provider can run the
complete app as one Node service as long as it supports Node.js and durable
storage for SQLite. Serverless providers with an ephemeral filesystem need a
durable database adapter before they can preserve the current live database
behavior. For example, Vercel Functions cannot keep writes in a local SQLite
file; using Vercel would require moving the data layer to a hosted database.

No hosting service or database has been provisioned by this repository change.
The Compose configuration validates locally. The container image has not been
built or run because the local Docker engine is stopped; verify it on the
chosen host. The Node build, API, media delivery, and browser checks passed.
