# PortfolioAI
Portfolio With AI

## Talking avatar

A voice-enabled assistant sits bottom-right on every view. It greets visitors,
answers questions about the portfolio (max two sentences), and narrates project
cards via their **Listen** button. Audio is opt-in: nothing is spoken until the
visitor presses **Play** (or **Listen**).

- **Frontend:** `src/components/Avatar/` (widget, WAV voice recorder, Web Speech TTS helpers, API client)
- **Backend:** `server/avatar.js` (`/api/avatar/config`, `/query`, `/translate`)
  and `server/avatar-knowledge.js` (answers grounded in the site data)

The AI is **Google Gemini** (same stack as CrazyCakesAI): it answers typed
questions, and for voice the browser records a short WAV clip that Gemini
transcribes and answers in one call — no browser speech-recognition service,
so the mic works in Chrome, Edge, Safari and Firefox. Replies are spoken with
the browser's built-in voices (`speechSynthesis`).

It works with zero configuration: answers come from the site data, in English,
with no API keys or network calls. Optional upgrades go in `.env` (see
`.env.example`):

| Setting | Enables |
|---|---|
| `GEMINI_API_KEY` (+ optional `GEMINI_MODEL`) | Google Gemini free tier: AI answers, voice transcription/answers, and translation |
| `LIBRETRANSLATE_URL` | Arabic and French via self-hosted LibreTranslate |

Voice questions (mic button) need `GEMINI_API_KEY`. If Gemini fails or is
rate-limited on a typed question, the server falls back to the local answers.

```bash
npm test   # Vitest: answer logic, API routes, widget behaviour
```

## Data and the database

The deployed site reads content from Turso on every API request, with no cached
content response or build-time content bundle. The browser refreshes portfolio
data every five seconds (and when a background tab becomes active again), so
committed database edits appear without a manual page reload. Local development
and tests may use SQLite.

Turso is the deployed runtime's only content source. The server initializes and
migrates schema at startup but never seeds or backfills content. `server/seed-data.json`
is used only by the explicit `npm run seed` maintenance command for a new local
database; database edits are never copied back into it.

| Task | Command |
|---|---|
| Fill an empty database from `seed-data.json` | `npm run seed` |
| Reset an existing database back to `seed-data.json` (**wipes data**) | Set `ALLOW_DB_WIPE=1`, then `npm run seed -- --force` |
| Write a timestamped backup copy | `npm run db:backup` |
| Build and run the site locally | `npm run deploy:local` |

The website never runs either seed command. Use them only when explicitly
populating or resetting a local database from `seed-data.json`.

For local SQLite development, set `DB_PATH` (see `.env.example`) to an absolute
path shared by the server and your SQLite IDE. The deployed runtime ignores
`DB_PATH` and requires Turso. For example:

```bash
DB_PATH=/var/lib/portfolio/portfolio.db
```

Set `DB_PATH` in `.env` on Windows as well, using a full path such as
`DB_PATH=C:\Users\you\data\portfolio.db`.

## Checks and local deployment

The entrance page's **My engineering philosophy** quote is stored in
`profile.engineering_philosophy` in the configured database. Set it to an empty
string to hide the section; the API never supplies a default quote.

GitHub Actions runs the test suite and production build on pushes and pull
requests. It does not deploy the site: GitHub-hosted runners cannot deploy to
your local computer, and no hosted destination is configured.

For a local production-style run, configure both Turso credentials and use
`npm run deploy:local`. It builds the frontend and starts the Express server at
`http://localhost:3001` (or the port set in `.env`). `npm start` always enables
production mode and requires Turso. Use `npm run dev` for local SQLite
development. Keep database files, backups, and credentials out of Git.

The entrance, portfolio, and cinematic Journey are served together from one
build. See [docs/deployment.md](docs/deployment.md) for routes, Turso setup, and
container deployment.
