# Resume system

Database-driven, multi-template resume documents: the same content, composed
from shared database tables, rendered into three PDF templates and served
through a small public API with a `/resume` page in the site.

- **ATS Resume** — single column, optimized for applicant tracking systems.
- **Full Resume** — the comprehensive multi-page version with enterprise
  projects, skills, education and professional development.
- **Direct Resume** — a concise two-column version for direct sharing.

The database is the single source of truth. An edit made with any SQLite tool
shows up on the next PDF, with no restart, rebuild or redeploy.

## Architecture

```
SQLite (shared content tables + per-type overrides/visibility)
        │
        ▼
compose.js        shared tables → plain ResumeDocument (per type)
        │
        ▼
templates/*.js    ResumeDocument → pdfkit draw calls (ats | full | direct)
        │
        ▼
render.js         template + settings → PDF bytes
        │
        ▼
api.js            GET /api/resumes[, /:type/preview, /:type/download]
        │
        ▼
Resume.tsx        #/resume page: preview + download per type
```

- `server/resume/compose.js` — composes profile, skills, experience and
  bullets, enterprise/personal project writeups, education, certifications,
  affiliations and custom items. Overrides and visibility rows are applied per
  resume type; every composition runs inside one deferred transaction.
- `server/resume/layout.js` — a small layout framework on pdfkit: text/bullet/
  rule/spacer blocks, a `Flow` with pagination and continuation headings,
  keep-with-next and keep-group-together logic, bundled font registration and
  page stamping.
- `server/resume/templates/` — one module per template plus `registry.js`.
  Templates read settings (margins, sizes, colors, columns) from
  `template_settings` but hold no content.
- `server/resume/render.js` — picks the template and resolves PDF bytes.
- `server/resume/api.js` — the Express router (see [API](#api)).

## Data model (resume tables)

Everything lives next to the existing website tables; nothing is duplicated
per template. Website rows keep working unchanged.

| Table | Purpose |
| --- | --- |
| `resume_types` | One row per document (slug, label, template key, file stem). |
| `resume_sections` | Sections per type: kind, title, continuation title, region, display style, options JSON. |
| `resume_visibility` | Per type: which shared entity is visible and in what order. |
| `resume_overrides` | Per type: replacement text for whitelisted fields (e.g. a different job title for ATS). |
| `template_settings` | Bounded presentation config (margins, palette, sizes, columns) as JSON. |
| `experience_bullets` | The resume's own bullet copy, separate from the website's duties. |
| `project_writeups` / `personal_project_writeups` | Resume-specific summaries, capabilities, taglines and tech lists. |
| `personal_project_writeup_tech`, `personal_project_bullets`, … | Children of the writeup rows. |

Shared website tables (`experiences`, `projects`, `personal_projects`,
`educations`, `certifications`, `affiliations`, `custom_items`, `profile`,
`social_links`) hold the master copy. Resume-only rows (e.g. a senior Citi
role, or the Android/Apple CrazyCakes entries) are real rows flagged
`is_active = 0` so the website never shows them.

Override fields are whitelisted per entity kind in `compose.js`; an unknown
field fails composition loudly instead of being ignored.

## Import workflow

`scripts/import-resume-content.mjs` fills the resume tables from
`server/resume/seed/*.json` (types/sections/settings, experience, profile,
skills, projects, personal projects).

```powershell
# Preview what would change (default: dry run, nothing is written)
node scripts/import-resume-content.mjs

# Apply; add --update to refresh text of existing rows
node scripts/import-resume-content.mjs --apply --update
```

The script is idempotent: stable keys drive upserts, so re-running with
`--update` reports `insert: 0  update: 0` when nothing changed.

> **After `npm run seed -- --force`** the website tables are reset from
> `server/seed-data.json`, which cascades away resume content rows. Re-run
> `node scripts/import-resume-content.mjs --apply --update` afterwards.

## API

All endpoints are public, read-only and rebuilt from the database on every
request (`Cache-Control: no-store`).

| Endpoint | Response |
| --- | --- |
| `GET /api/resumes` | `{ resumes: [{ slug, label, description, template, fileStem }] }` — metadata only, no profile facts. |
| `GET /api/resumes/:type/preview` | `application/pdf`, `Content-Disposition: inline` — for the embedded viewer. |
| `GET /api/resumes/:type/download` | `application/pdf`, `Content-Disposition: attachment` — the browser's save dialog. |

Unknown types return `404` JSON. PDF endpoints are rate limited (40
requests/minute per IP). There is no write surface: content is edited in the
database or through the import script, never through this API.

## Frontend

The `#/resume` view (`src/components/Resume.tsx`) lists one card per type with
an inline `<iframe>` preview and a download link. The resume list loads from
`/api/resumes` (`useResumeTypes`); the PDFs themselves are always fetched fresh
from the API.

## Testing

```powershell
npm test
```

- `server/resume/compose.test.js` — composition against a real temp database
  built by the seed + import scripts: metadata-only listing, per-type
  overrides, ATS vs Full bullet wording, resume-only rows hidden from the
  website, whitelist rejection, and freshness (an edit appears on the next
  compose with no restart).
- `server/resume/pdf.test.js` — valid PDF structure, page counts pinned to the
  reference PDFs (ATS 3, Full 8, Direct 3), embedded fonts, no images, ATS has
  zero link annotations, Direct carries links, and extracted text (including
  unicode) is selectable and ordered.
- `server/resume/api.test.js` — routing and headers, per-request regeneration,
  unknown-type 404s, no write surface, no traversal, and no leakage of
  non-whitelisted override text in error responses.
- `src/components/Resume.test.tsx` — the page lists previews and download
  links per type and handles errors and empty states.

The test fixture (`server/resume/test-db.mjs`) spawns the real
`server/seed.js --force` and the import script against a temp file, so the
tests exercise the exact data path production uses.

## Comparing against the reference PDFs

```powershell
node scripts/compare-resume-pdfs.mjs --out docs/resume-analysis/pdf-comparison.md
```

Renders all three documents from the database and compares extracted text
against the reference PDFs page by page (ordered similarity plus
order-independent word coverage). Latest results: whole-document word coverage
ATS 97.7%, Full 97.9%, Direct 97.4%, with identical page counts everywhere.
