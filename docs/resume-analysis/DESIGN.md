# Resume System — Phase 1 Design (for approval)

Status: ready for review — all inputs in. `visual-specs.md` (measured from the three reference PDFs via pdfplumber, script kept at `scripts/resume-visual-specs.py`) resolves the former PENDING items in §6 and §11.

Sources: repo analysis (branch Restore), `ats-content.md`, `full-content.md`, `direct-content.md`, `content-diff.md`, `visual-specs.md`, and a full schema dump of `server/data/portfolio.db` (23 tables, row counts verified).

## 1. Where we start

- Stack: React 19 + Vite 8 + TypeScript (frontend), Express 5 (server, plain JS), SQLite via Node built-in `node:sqlite` (no ORM, inline `CREATE TABLE IF NOT EXISTS` + ad-hoc `ALTER TABLE` migrations), Vitest, `pdfkit` already added and proven by the WIP (`server/resume-pdf.js`, `GET /api/resume/:section`, `ExportPdfButton`).
- Existing content tables map well to the resumes: `experiences` (11 rows = Full's 11 entries), `projects` (12 = Full's 12 enterprise write-ups), `personal_projects` (3; resumes mention 4–5 → 1–2 rows to add), `skill_categories`/`skills` (9/62), `social_links`, `profile`.
- Missing from DB but present in resumes: education, professional development/certifications, affiliations, explicit professional summary text. These become new shared tables (imported from the resumes, not invented).
- No auth/CORS/admin surface exists; content editing today = editing SQLite directly (the documented workflow). This design keeps that workflow; no public editing API.

## 2. Architecture (matches the approved conceptual diagram)

```
Resume page (#/resume) ── ResumeSectionCard ×3 (ats / full / direct)
        │ preview (iframe blob) / download
        ▼
API: GET /api/resumes · GET /api/resumes/:type/preview · /download
        ▼
ResumeCompositionService (server/resume/compose.js)
  resolve shared → apply overrides/visibility/order per resume_type → typed ResumeDocument model
        ▼
Template registry (server/resume/templates/{ats,full,direct}.js)  + template_settings rows
        ▼
PdfRenderer abstraction (server/resume/render.js) — pdfkit implementation
        ▼
PDF buffer → preview (Content-Disposition: inline) / download (attachment)
```

The existing `renderResumePdf()` (website-section export) stays as-is until the new pipeline is proven, then the `/api/resume/:section` route is retired (its tests are rewritten against the new routes).

## 3. Proposed database changes

Reused unchanged: `profile`, `social_links`, `experiences`, `experience_duties`, `experience_tech`, `projects`, `project_features`, `project_tech`, `project_links`, `personal_projects` (+features/tech/links), `skill_categories`, `skills`.

New (all added via the existing `CREATE TABLE IF NOT EXISTS` + guarded pattern; no destructive changes):

1. `resume_types` — id, slug (`ats`,`full`,`direct`) UNIQUE, label, description, template_key, file_stem (e.g. `Ashraf_Kandil_ATS_Resume`), is_active, sort.
2. `resume_sections` — id, resume_type_id FK, section_key ('summary','skills','experience','enterprise_projects','personal_projects','education','development','affiliations'), title_override (NULL = default heading), visible, sort. → section visibility/order/titles per type.
3. `resume_visibility` — (entity_kind, entity_id, resume_type_id, visible, sort), CHECK(entity_kind IN ('experience','duty','project','personal_project','skill_category','skill','link','feature')), UNIQUE(entity_kind,entity_id,resume_type_id). → per-type item visibility + order. Bounded polymorphism: kinds are CHECK-constrained and validated in the composition layer with FK existence checks (documented SQLite limitation; alternative per-entity join tables noted in §9 trade-offs).
4. `resume_overrides` — (entity_kind, entity_id, resume_type_id, field, text), same CHECK + UNIQUE(entity_kind,entity_id,resume_type_id,field). `field` is a whitelisted column name per kind (e.g. 'title','period','company','text','description','summary'). Fallback rule: override exists → use it; else shared value; empty-text override = hidden (visibility is still the explicit mechanism).
5. `educations` — id, school, credential, field_of_study, period, location, notes, sort.
6. `developments` — id, name, issuer, year, sort (certifications/professional development; Full-only rows flagged via `resume_visibility`).
7. `affiliations` — id, name, sort (Full-only).
8. `profile` additions (guarded ALTER): `professional_title`, `professional_summary` (shared default; per-type wording via `resume_overrides` on profile).
9. `template_settings` — (resume_type_id, key, value_json): bounded presentation config only (page margins, accent color, column widths). Layout logic itself stays in template code; never resume text.

Unicode-safe (SQLite TEXT), real ordering columns everywhere (existing `sort` convention), timestamps only where new tables gain them (`created_at`/`updated_at` default `datetime('now')` on content tables).

## 4. Content migration (authoritative: the three PDFs, see content-diff.md)

- Shared: 10 ATS/Direct job entries + their bullets (identical across ATS and Direct → single shared rows; the 11th `experiences` row that only Full shows gets `resume_visibility` for full only). Summary, contact, skills: shared rows; Full's reworded summary/title/period/duty texts become `resume_overrides(resume_type=full)` rows. Full's 12 enterprise write-ups map to existing `projects` rows (verify 1:1 during import; wording differences → overrides or features).
- Direct vs ATS link style (full URL vs bare domain) = TEMPLATE rendering choice, not content.
- New rows: education (ATS "EDUCATION & PROFESSIONAL DEVELOPMENT", Full's extended list), developments, 1–2 personal projects (Sprinkles etc.), affiliations.
- Import script `scripts/import-resume-content.mjs`: idempotent — inserts shared rows by stable keys (`experiences.key` pattern extended to new tables), inserts overrides/visibility only if absent, NEVER overwrites user-edited rows (UPSERT-safe, `--dry-run` default like existing `sync-db.mjs`). Separate from `npm run seed` (which stays empty-DB-only).
- Validation step: after import, compose each type and diff extracted text vs `docs/resume-analysis/*-content.md`; discrepancies documented, not silently fixed (e.g. personal-project count).

## 5. Composition engine (server/resume/)

- `compose.js`: `composeResume(type)` → ResumeDocument (profile, ordered sections, items, resolved text per §3 rules). Reads with the existing `BEGIN DEFERRED` consistent-snapshot pattern → fresh on every request; no restart needed for DB edits.
- `templates/registry.js`: `template_key → { render(doc) }`; adding a 4th resume type = new `resume_types` row + new template module; core engine untouched.
- Document model is plain structured objects (typed JSDoc; server stays plain JS per existing convention) — no queries inside templates.

## 6. Rendering recommendation

**Keep pdfkit** (already installed, tested, zero new runtime deps) and add a small layout layer for the Direct two-column sidebar and Full multi-page flow. Rationale:
- Purity of text extraction (ATS): pdfkit writes real text with ToUnicode mapping → selectable, logical order controllable; no HTML pipeline where CSS quirks reorder spans.
- Local-only environment: Chromium/Playwright (~150 MB download) and external font CDNs conflict with the offline posture; pdfkit embeds local TTFs directly.
- Injection safety: DB text goes to `doc.text()` literally — no HTML/XSS surface; link URLs still validated (https + host allowlist from `social_links`/`project_links`).
- Existing tests/pagination/footers already prove the approach for the single-column case.
Decision (visual-specs): all three references use **LiberationSans** (Arial metric-compatible) + OpenSymbol bullets → start with pdfkit's built-in Helvetica family (metric-close, zero new files); optional drop-in of LiberationSans TTFs into `server/fonts/` for exactness. **Page size is US Letter (612×792) in all three** — resume templates use Letter (the WIP A4 export stays as-is until retired). Alternatives considered and why not now: pdfmake (native columns but new dep + re-learn pagination, loses proven WIP), Playwright/Chromium (best CSS fidelity, heaviest, offline-hostile), pdf-lib (lower-level than pdfkit). The `PdfRenderer` interface keeps this swappable.

## 7. Resume page + API

- API: `GET /api/resumes` (public metadata only: slug, label, description, filename), `GET /api/resumes/:type/preview` (inline), `.../download` (attachment, `Ashraf_Kandil_ATS_Resume.pdf` style stems from `resume_types.file_stem`). Unknown type → 404 JSON; empty DB → 503 (existing convention). Generation rate-limited per IP (same in-memory limiter as avatar routes).
- Page: add `'resume'` to `VIEWS` in `useActiveView.ts` + `Resume.tsx` + `nav_links` row (+ `DEFAULT_LINKS` fallback). Three cards (name, description, Preview, Download), segmented selection, preview via blob URL in an `<iframe>` — same pipeline as download. Loading/error states reuse `ExportPdfButton` patterns; responsive + keyboard accessible per existing CSS conventions (dark-only design system).
- No upfront generation: on-demand per selected type.

## 8. Caching & freshness

Generate from current DB on every request (default). Optional later: in-process memo keyed by content hash (query max(updated_at)/counts across resume tables) — invalidated by direct DB edits automatically; `Cache-Control: no-store` on responses. PDF cache is never authoritative.

## 9. Testing (mirrors the spec's §17, reusing existing patterns)

- Composition unit tests (vitest, mocked db.js like `resume-pdf.test.js`): override precedence, fallback, visibility, ordering, invalid type.
- HTTP tests (same style as WIP): 200/404/503, headers, filenames, inline vs attachment.
- Data-freshness test: compose → mutate a row via SQL → recompose → assert change appears (no restart).
- PDF tests: page size/count per type, text extraction round-trip (python pdfplumber script in `scripts/` — dev-time tool), hyperlink annotations present, no orphaned headings (spacing asserts).
- Visual regression: render generated vs reference PDFs to text+geometry dumps and diff (pdfplumber), plus manual inspection; documented differences table — no pixel-perfect claims.
- Seed/import tests in temp `DB_PATH` (existing `db-seed.test.js` pattern; never touches real DB).

## 10. Phases → concrete steps

1. **Done:** analysis (this repo + three PDFs).
2. DB: new tables + `import-resume-content.mjs` + validation diff.
3. Engine: `server/resume/compose.js`, document model, renderer abstraction.
4. Templates: `ats.js` (first, single column), then `direct.js` (sidebar columns), then `full.js` (8 pages, enterprise sections); compare page counts/pagination vs references.
5. Integration: API routes, `#/resume` view, nav row, retire old export route.
6. Testing pass: full §9 suite + visual comparison report.
7. Docs: `docs/resume-system.md` (ERD, content-update recipes with example SQL, how to add a 4th type), sample PDFs.

## 11. Known gaps / decisions for you

1. Existing 11th `experiences` row and Full-only details — confirm it is Full-only content (assumption from content-diff).
2. `resume_visibility`/`resume_overrides` bounded-polymorphism (few tables, CHECK-validated) vs strict per-entity join tables (more tables, FK-enforced). Proposal: bounded (matches the spec's suggested ContentOverride/ContentVisibility entities); switchable before implementation.
3. Old per-section export (`/api/resume/:section`, ExportPdfButton): retire after new pipeline lands? (assumed yes)
4. README documents `seed:force` which doesn't exist — fix while in there? (unrelated drift)
5. Fonts: resolved — pdfkit built-in Helvetica (≈LiberationSans metrics); optional TTF embedding noted in `visual-specs.md` §Consequences-5.
6. Visual fidelity: measured per type in `visual-specs.md` (Letter pages, margins, Direct 340+18+168 columns, Full continuation rules at y=88, per-type palettes as `template_settings`). One open micro-decision there: ATS bullet glyph "•" vs "-".
