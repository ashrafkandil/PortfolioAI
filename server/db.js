import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createClient as createWebClient } from '@libsql/client/web';
import seedSource from './seed-data.json' with { type: 'json' };

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const DEFAULT_ENGINEERING_PHILOSOPHY = 'AI engineering is software engineering with powerful existing tools—used to build reliable products that turn intelligence into real-world value.';

// Database configuration.
//
// Production (Vercel and hosted deployments) uses Turso when TURSO_DATABASE_URL
// and TURSO_AUTH_TOKEN are set. Local development and tests use a SQLite file:
// DB_PATH overrides the default server/data/portfolio.db, so tests and
// maintenance scripts never touch the hosted database by accident.
//
// Once configured, the database is the single source of truth. Nothing in the
// running site falls back to seed-data.json when a query fails or a row is
// missing; seed-data.json is only used to bootstrap an empty database and for
// the one-time Journey backfill on databases created before those tables.
const explicitDbPath = process.env.DB_PATH?.trim();
const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
const useTurso = !explicitDbPath && Boolean(tursoUrl);

export const dbPath = useTurso
  ? null
  : explicitDbPath
    ? path.resolve(explicitDbPath)
    : path.join(__dirname, 'data', 'portfolio.db');
export const databaseLocation = useTurso ? tursoUrl : dbPath;
export const isRemoteDatabase = useTurso;

if (!useTurso) {
  if (process.env.VERCEL === '1' && !explicitDbPath) {
    throw new Error(
      'TURSO_DATABASE_URL is not set. Vercel Functions cannot use a local SQLite file; ' +
        'set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in the Vercel project environment variables.'
    );
  }
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

// Hosted Turso uses the fetch-only `/web` client: it has no native binary that
// Vercel's file tracer would miss. Local file databases use the Node client,
// imported only in that mode so Vercel never loads the native `libsql` module.
const localClient = useTurso ? null : await import('@libsql/client');

export const db = useTurso
  ? createWebClient({
      url: tursoUrl,
      authToken: process.env.TURSO_AUTH_TOKEN?.trim() || undefined,
    })
  : localClient.createClient({ url: pathToFileURL(dbPath).href, timeout: 5000 });

function statement(sql, args = []) {
  return { sql, args };
}

/** Run one statement and return its full result set. */
export function execute(sql, args = []) {
  return db.execute(statement(sql, args));
}

/** Run one query and return its rows. */
export async function all(sql, args = []) {
  const result = await execute(sql, args);
  return result.rows;
}

/** Run one query and return the first row (or null). */
export async function get(sql, args = []) {
  const rows = await all(sql, args);
  return rows[0] ?? null;
}

/** Run a batch of statements in one read transaction. */
export function batchRead(statements) {
  return db.batch(statements.map((item) => (typeof item === 'string' ? statement(item) : item)), 'read');
}

/** Run a batch of statements in one atomic write transaction. */
export function batchWrite(statements) {
  return db.batch(statements.map((item) => (typeof item === 'string' ? statement(item) : item)), 'write');
}

const schemaSql = `
CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  site_name TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  short_bio TEXT NOT NULL DEFAULT '',
  sidebar_title TEXT NOT NULL DEFAULT '',
  sidebar_subtitle TEXT NOT NULL DEFAULT '',
  engineering_philosophy TEXT NOT NULL DEFAULT '${DEFAULT_ENGINEERING_PHILOSOPHY}',
  image TEXT NOT NULL DEFAULT '',
  avatar_image TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  form_endpoint TEXT NOT NULL DEFAULT '',
  contact_title TEXT NOT NULL DEFAULT 'Get In Touch',
  contact_intro TEXT NOT NULL DEFAULT "I'm always open to discussing new projects, creative ideas, or opportunities to be part of your vision.",
  contact_form_title TEXT NOT NULL DEFAULT 'Send Me a Message',
  contact_form_name_placeholder TEXT NOT NULL DEFAULT 'Your Name',
  contact_form_email_placeholder TEXT NOT NULL DEFAULT 'Your Email',
  contact_form_message_placeholder TEXT NOT NULL DEFAULT 'Your Message',
  contact_form_submit_text TEXT NOT NULL DEFAULT 'Send Message',
  contact_form_sending_text TEXT NOT NULL DEFAULT 'Sending...',
  contact_form_success_text TEXT NOT NULL DEFAULT 'Thank you, {name}! Your message has been sent.',
  contact_form_error_text TEXT NOT NULL DEFAULT 'Something went wrong. Please try again or email me directly.',
  contact_form_mailto_success TEXT NOT NULL DEFAULT 'Your email client should open with the message pre-filled.'
);

CREATE TABLE IF NOT EXISTS site_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  og_title TEXT NOT NULL DEFAULT '',
  og_description TEXT NOT NULL DEFAULT '',
  og_url TEXT NOT NULL DEFAULT '',
  theme_color TEXT NOT NULL DEFAULT '#0a0a0a'
);

CREATE TABLE IF NOT EXISTS nav_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS avatar_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  image TEXT NOT NULL DEFAULT '',
  welcome_message TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS pronunciations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  word TEXT NOT NULL,
  phonetic TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS social_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT NOT NULL,
  icon TEXT NOT NULL,
  url TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS about_bios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS skill_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS skills (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES skill_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS experiences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  period TEXT NOT NULL,
  company TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS experience_duties (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experiences(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS experience_tech (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experiences(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS project_features (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS project_tech (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS project_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  icon TEXT NOT NULL,
  url TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

-- A project can sit behind more than one experience and an experience can cover
-- several projects, so the link between them is many-to-many.
CREATE TABLE IF NOT EXISTS experience_projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experiences(id) ON DELETE CASCADE,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  UNIQUE (experience_id, project_id)
);

CREATE TABLE IF NOT EXISTS personal_projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS personal_project_features (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES personal_projects(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS personal_project_tech (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES personal_projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS personal_project_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES personal_projects(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  icon TEXT NOT NULL,
  url TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

-- Journey player content. The static /journey page fetches these rows when it
-- opens, so copy and chapter edits made in the database appear without a build.
CREATE TABLE IF NOT EXISTS journey_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  og_title TEXT NOT NULL DEFAULT '',
  og_description TEXT NOT NULL DEFAULT '',
  theme_color TEXT NOT NULL DEFAULT '#090c0e',
  duration_seconds REAL NOT NULL DEFAULT 54
);

CREATE TABLE IF NOT EXISTS journey_copy (
  key TEXT PRIMARY KEY,
  text TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS journey_chapters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  start_seconds REAL NOT NULL,
  name TEXT NOT NULL,
  timeline_label TEXT NOT NULL,
  description TEXT NOT NULL,
  keywords TEXT NOT NULL,
  link_href TEXT NOT NULL,
  link_label TEXT NOT NULL,
  is_development INTEGER NOT NULL DEFAULT 0 CHECK (is_development IN (0, 1)),
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Resume system. Content is structured; per-type wording lives in
-- resume_overrides, per-type selection/order in resume_visibility, and section
-- visibility/order/titles in resume_sections. A row with no visibility row is
-- visible for that type; an explicit visible=0 row hides it. Templates receive
-- a composed document and never query these tables.

CREATE TABLE IF NOT EXISTS resume_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  template_key TEXT NOT NULL,
  template_version INTEGER NOT NULL DEFAULT 1,
  file_stem TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS resume_sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  resume_type_id INTEGER NOT NULL REFERENCES resume_types(id) ON DELETE CASCADE,
  section_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('summary', 'skills', 'experience', 'enterprise_projects', 'personal_projects', 'education', 'development', 'education_development', 'affiliations', 'custom')),
  title TEXT NOT NULL,
  continuation_title TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT 'main' CHECK (region IN ('main', 'sidebar')),
  display_style TEXT NOT NULL DEFAULT 'list' CHECK (display_style IN ('list', 'paragraph', 'composite')),
  show_heading INTEGER NOT NULL DEFAULT 1 CHECK (show_heading IN (0, 1)),
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  sort INTEGER NOT NULL DEFAULT 0,
  options_json TEXT NOT NULL DEFAULT '{}',
  UNIQUE (resume_type_id, section_key)
);

-- Shared resume copy. These are the resume's own bullets; the website's
-- experience_duties are deliberately a different editorial surface.
CREATE TABLE IF NOT EXISTS experience_bullets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  experience_id INTEGER NOT NULL REFERENCES experiences(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  style TEXT NOT NULL DEFAULT 'bullet' CHECK (style IN ('bullet', 'paragraph')),
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS project_writeups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE UNIQUE,
  title TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  capabilities TEXT NOT NULL DEFAULT '',
  domain_label TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS project_writeup_tech (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  writeup_id INTEGER NOT NULL REFERENCES project_writeups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS personal_project_writeups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  personal_project_id INTEGER NOT NULL REFERENCES personal_projects(id) ON DELETE CASCADE UNIQUE,
  title TEXT NOT NULL,
  short_text TEXT NOT NULL DEFAULT '',
  tagline TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS personal_project_writeup_tech (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  writeup_id INTEGER NOT NULL REFERENCES personal_project_writeups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS personal_project_bullets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  personal_project_id INTEGER NOT NULL REFERENCES personal_projects(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS resume_skill_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  resume_type_id INTEGER NOT NULL REFERENCES resume_types(id) ON DELETE CASCADE,
  section_key TEXT NOT NULL DEFAULT 'skills',
  title TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  UNIQUE (resume_type_id, section_key, title)
);

CREATE TABLE IF NOT EXISTS resume_skill_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS resume_skill_group_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES resume_skill_groups(id) ON DELETE CASCADE,
  skill_id INTEGER NOT NULL REFERENCES resume_skill_items(id) ON DELETE CASCADE,
  sort INTEGER NOT NULL DEFAULT 0,
  UNIQUE (group_id, skill_id)
);

CREATE TABLE IF NOT EXISTS educations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  school TEXT NOT NULL,
  credential TEXT NOT NULL,
  field_of_study TEXT NOT NULL DEFAULT '',
  period TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS certifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  issuer TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS affiliations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS custom_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  section_id INTEGER NOT NULL REFERENCES resume_sections(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  style TEXT NOT NULL DEFAULT 'paragraph' CHECK (style IN ('bullet', 'paragraph')),
  sort INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Bounded polymorphism: entity_kind is CHECK-constrained and the composition
-- layer validates that entity_id exists in the matching table. Kind names are
-- unambiguous per table. See scripts/check-resume-integrity.mjs.
CREATE TABLE IF NOT EXISTS resume_visibility (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_kind TEXT NOT NULL CHECK (entity_kind IN ('experience', 'experience_bullet', 'project', 'project_writeup', 'personal_project', 'personal_project_bullet', 'education', 'certification', 'affiliation', 'skill_group', 'skill_item', 'custom_item')),
  entity_id INTEGER NOT NULL,
  resume_type_id INTEGER NOT NULL REFERENCES resume_types(id) ON DELETE CASCADE,
  visible INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  sort INTEGER,
  UNIQUE (entity_kind, entity_id, resume_type_id)
);

-- field is a whitelisted column name per kind (enforced in the composition
-- layer): experience -> title/company/location/period_text/tech_line,
-- experience_bullet -> text, project_writeup -> title/tagline/summary/...,
-- profile -> professional_title/professional_summary/location/website_url.
CREATE TABLE IF NOT EXISTS resume_overrides (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_kind TEXT NOT NULL CHECK (entity_kind IN ('profile', 'experience', 'experience_bullet', 'project', 'project_writeup', 'personal_project', 'personal_project_bullet', 'education', 'certification', 'affiliation', 'skill_group', 'skill_item', 'custom_item')),
  entity_id INTEGER NOT NULL,
  resume_type_id INTEGER NOT NULL REFERENCES resume_types(id) ON DELETE CASCADE,
  field TEXT NOT NULL,
  text TEXT NOT NULL,
  UNIQUE (entity_kind, entity_id, resume_type_id, field)
);

-- Bounded presentation config only (margins, palette, sizes, columns).
-- Layout logic itself lives in the template modules, never here.
CREATE TABLE IF NOT EXISTS template_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  resume_type_id INTEGER NOT NULL REFERENCES resume_types(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (resume_type_id, key)
);

CREATE INDEX IF NOT EXISTS idx_resume_sections_type ON resume_sections (resume_type_id, sort);
CREATE INDEX IF NOT EXISTS idx_experience_bullets_exp ON experience_bullets (experience_id, sort);
CREATE INDEX IF NOT EXISTS idx_project_writeup_tech ON project_writeup_tech (writeup_id, sort);
CREATE INDEX IF NOT EXISTS idx_personal_project_writeups ON personal_project_writeups (sort, id);
CREATE INDEX IF NOT EXISTS idx_personal_project_writeup_tech ON personal_project_writeup_tech (writeup_id, sort);
CREATE INDEX IF NOT EXISTS idx_personal_project_bullets ON personal_project_bullets (personal_project_id, sort);
CREATE INDEX IF NOT EXISTS idx_resume_skill_groups_type ON resume_skill_groups (resume_type_id, section_key, sort);
CREATE INDEX IF NOT EXISTS idx_resume_overrides_lookup ON resume_overrides (resume_type_id, entity_kind, entity_id);
CREATE INDEX IF NOT EXISTS idx_resume_visibility_lookup ON resume_visibility (resume_type_id, entity_kind, entity_id);
`;

function stripSqlComments(sql) {
  return sql.replace(/--[^\n\r]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

/**
 * Split the schema script into individual statements. Semicolons inside
 * comments and string literals (the SQL comments contain several) must not
 * split a statement.
 */
function splitSqlStatements(sql) {
  const statements = [];
  let current = '';
  let quote = null;
  let lineComment = false;
  let blockComment = false;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];
    const next = sql[index + 1];

    if (lineComment) {
      current += char;
      if (char === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      current += char;
      if (char === '*' && next === '/') {
        current += next;
        index += 1;
        blockComment = false;
      }
      continue;
    }
    if (quote) {
      current += char;
      if (char === quote) {
        if (next === quote) {
          current += next;
          index += 1;
        } else {
          quote = null;
        }
      }
      continue;
    }
    if (char === '-' && next === '-') {
      current += char + next;
      index += 1;
      lineComment = true;
      continue;
    }
    if (char === '/' && next === '*') {
      current += char + next;
      index += 1;
      blockComment = true;
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      current += char;
      quote = char;
      continue;
    }
    if (char === ';') {
      const trimmed = current.trim();
      if (trimmed && stripSqlComments(trimmed).trim()) statements.push(trimmed);
      current = '';
      continue;
    }
    current += char;
  }

  const tail = current.trim();
  if (tail && stripSqlComments(tail).trim()) statements.push(tail);
  return statements;
}

const schemaStatements = splitSqlStatements(schemaSql);

/**
 * Statements that insert a complete Journey snapshot. Exported so seed.js can
 * run them inside its own reset transaction.
 */
export function journeyInsertStatements(journey) {
  if (!journey) return [];
  const settings = journey.settings ?? {};
  const statements = [
    statement(
      `INSERT INTO journey_settings (id, title, description, og_title, og_description, theme_color, duration_seconds)
       VALUES (1, ?, ?, ?, ?, ?, ?)`,
      [
        settings.title ?? '',
        settings.description ?? '',
        settings.ogTitle ?? '',
        settings.ogDescription ?? '',
        settings.themeColor ?? '#090c0e',
        settings.durationSeconds ?? 54,
      ]
    ),
  ];

  for (const [key, value] of Object.entries(journey.copy ?? {})) {
    statements.push(statement('INSERT INTO journey_copy (key, text) VALUES (?, ?)', [key, String(value)]));
  }

  (journey.chapters ?? []).forEach((chapter, index) => {
    statements.push(
      statement(
        `INSERT INTO journey_chapters
           (start_seconds, name, timeline_label, description, keywords, link_href, link_label, is_development, sort)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          chapter.start ?? 0,
          chapter.name ?? '',
          chapter.timelineLabel ?? chapter.name ?? '',
          chapter.description ?? '',
          chapter.keywords ?? '',
          chapter.href ?? '',
          chapter.link ?? '',
          chapter.development ? 1 : 0,
          index,
        ]
      )
    );
  });

  return statements;
}

/**
 * Insert the initial Journey player content. Used by seed.js and by the
 * one-time backfill below for databases created before the journey tables.
 */
export async function insertJourneyContent(journey) {
  const statements = journeyInsertStatements(journey);
  if (statements.length === 0) return;
  await db.batch(statements, 'write');
}

async function migrateDatabase() {
  await db.batch(schemaStatements.map((sql) => statement(sql)), 'write');

  // Read every table shape in one batch: on hosted Turso each round-trip costs
  // latency on every cold start, and created tables are already current.
  const results = await batchRead([
    'PRAGMA table_info(social_links)',
    'PRAGMA table_info(profile)',
    'PRAGMA table_info(experiences)',
    'PRAGMA table_info(projects)',
    'PRAGMA table_info(personal_projects)',
    'PRAGMA table_info(resume_sections)',
    'PRAGMA table_info(resume_visibility)',
    'PRAGMA table_info(resume_overrides)',
    'SELECT 1 AS found FROM profile WHERE id = 1',
    'SELECT 1 AS found FROM journey_settings WHERE id = 1',
  ]);

  const hasColumn = (index, name) => results[index].rows.some((column) => column.name === name);
  const alterations = [];
  const addColumn = (table, name, definition) => {
    alterations.push(statement(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`));
  };

  // CREATE TABLE IF NOT EXISTS does not add columns to a table that already
  // exists, so databases created before these flags/fields need them added.
  if (!hasColumn(0, 'is_active')) {
    addColumn('social_links', 'is_active', 'INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))');
  }

  const newProfileColumns = [
    'sidebar_title',
    'sidebar_subtitle',
    'avatar_image',
    'professional_title',
    'professional_summary',
    'website_url',
    'contact_title',
    'contact_intro',
    'contact_form_title',
    'contact_form_name_placeholder',
    'contact_form_email_placeholder',
    'contact_form_message_placeholder',
    'contact_form_submit_text',
    'contact_form_sending_text',
    'contact_form_success_text',
    'contact_form_error_text',
    'contact_form_mailto_success',
  ];
  for (const column of newProfileColumns) {
    if (!hasColumn(1, column)) addColumn('profile', column, "TEXT NOT NULL DEFAULT ''");
  }
  // Existing profiles receive the initial quote only when the column is added.
  // Later edits, including an empty quote, remain database-owned.
  if (!hasColumn(1, 'engineering_philosophy')) {
    addColumn(
      'profile',
      'engineering_philosophy',
      `TEXT NOT NULL DEFAULT '${DEFAULT_ENGINEERING_PHILOSOPHY}'`
    );
  }

  // Resume-facing facts kept separate from the website's `company`/`period`
  // display strings. The website continues to read the original columns.
  const experienceColumns = [
    ['company_name', "TEXT NOT NULL DEFAULT ''"],
    ['location', "TEXT NOT NULL DEFAULT ''"],
    ['start_date', 'TEXT'],
    ['end_date', 'TEXT'],
    ['is_current', 'INTEGER NOT NULL DEFAULT 0 CHECK (is_current IN (0, 1))'],
    ['contract_note', "TEXT NOT NULL DEFAULT ''"],
    ['is_active', 'INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))'],
  ];
  for (const [column, definition] of experienceColumns) {
    if (!hasColumn(2, column)) addColumn('experiences', column, definition);
  }
  if (!hasColumn(3, 'is_active')) {
    addColumn('projects', 'is_active', 'INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))');
  }
  if (!hasColumn(4, 'tagline')) addColumn('personal_projects', 'tagline', "TEXT NOT NULL DEFAULT ''");
  if (!hasColumn(4, 'is_active')) {
    addColumn('personal_projects', 'is_active', 'INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))');
  }

  if (alterations.length > 0) await db.batch(alterations, 'write');

  // The resume tables were drafted once without the final columns. Fail loudly
  // instead of silently composing against an old shape; the tables are empty in
  // that case, so dropping them is safe (and is what the error message says).
  const resumeRequirements = [
    ['resume_sections', 5, ['kind', 'title', 'continuation_title', 'region', 'display_style', 'show_heading', 'options_json']],
    ['resume_visibility', 6, ['visible', 'sort']],
    ['resume_overrides', 7, ['field', 'text']],
  ];
  for (const [table, resultIndex, required] of resumeRequirements) {
    const present = results[resultIndex].rows.map((column) => column.name);
    const missing = required.filter((column) => !present.includes(column));
    if (missing.length === 0) continue;
    const row = await get(`SELECT COUNT(*) AS count FROM ${table}`);
    if (Number(row?.count ?? 0) > 0) {
      throw new Error(
        `Resume table ${table} is missing columns: ${missing.join(', ')}. ` +
          'It already contains data; migrate it manually before starting the server.'
      );
    }
    await execute(`DROP TABLE ${table}`);
    await db.batch(schemaStatements.map((sql) => statement(sql)), 'write');
  }

  // Populated databases created before the journey tables get their initial
  // content once. After that the database owns edits, like every other table.
  const hasProfile = Boolean(results[8].rows[0]);
  const hasJourneySettings = Boolean(results[9].rows[0]);
  if (hasProfile && !hasJourneySettings && seedSource.journey) {
    try {
      await insertJourneyContent(seedSource.journey);
    } catch (error) {
      // Two serverless instances can cold-start together; the batch is atomic,
      // so the loser simply sees the winner's rows already in place.
      if (!/UNIQUE constraint failed|SQLITE_CONSTRAINT/i.test(String(error?.message ?? error))) {
        throw error;
      }
    }
  }
}

async function initializeDatabase() {
  if (!useTurso) {
    await execute('PRAGMA foreign_keys = ON;');
    // WAL lets reads continue while a single writer holds the database, and the
    // client timeout makes a blocked writer wait instead of failing with BUSY.
    await execute('PRAGMA journal_mode = WAL;');
  }
  await migrateDatabase();
}

await initializeDatabase();

export async function saveMessage({ name, email, message }) {
  await execute('INSERT INTO messages (name, email, message) VALUES (?, ?, ?)', [name, email, message]);
}

function groupBy(rows, key) {
  const grouped = new Map();
  for (const row of rows) {
    const id = row[key];
    let list = grouped.get(id);
    if (!list) {
      list = [];
      grouped.set(id, list);
    }
    list.push(row);
  }
  return grouped;
}

function textList(grouped, id, column) {
  return (grouped.get(id) ?? []).map((row) => row[column]);
}

async function readSiteData() {
  const results = await batchRead([
    'SELECT * FROM profile WHERE id = 1',
    'SELECT platform, icon, url FROM social_links WHERE is_active = 1 ORDER BY sort, id',
    'SELECT text FROM about_bios ORDER BY sort, id',
    'SELECT id, title FROM skill_categories ORDER BY sort, id',
    'SELECT category_id, name FROM skills ORDER BY category_id, sort, id',
    'SELECT * FROM experiences WHERE is_active = 1 ORDER BY sort, id',
    'SELECT experience_id, text FROM experience_duties ORDER BY experience_id, sort, id',
    'SELECT experience_id, name FROM experience_tech ORDER BY experience_id, sort, id',
    'SELECT * FROM projects WHERE is_active = 1 ORDER BY sort, id',
    'SELECT project_id, text FROM project_features ORDER BY project_id, sort, id',
    'SELECT project_id, name FROM project_tech ORDER BY project_id, sort, id',
    'SELECT project_id, label, icon, url FROM project_links ORDER BY project_id, sort, id',
    `SELECT ep.project_id, e.key, e.title, e.company, e.period
       FROM experience_projects ep
       JOIN experiences e ON e.id = ep.experience_id
      ORDER BY ep.project_id, e.sort, e.id`,
    'SELECT * FROM personal_projects WHERE is_active = 1 ORDER BY sort, id',
    'SELECT project_id, text FROM personal_project_features ORDER BY project_id, sort, id',
    'SELECT project_id, name FROM personal_project_tech ORDER BY project_id, sort, id',
    'SELECT project_id, label, icon, url FROM personal_project_links ORDER BY project_id, sort, id',
    'SELECT * FROM site_meta WHERE id = 1',
    'SELECT key, label FROM nav_links ORDER BY sort, id',
    'SELECT * FROM avatar_settings WHERE id = 1',
    'SELECT word, phonetic FROM pronunciations ORDER BY sort, id',
  ]);

  const rows = results.map((result) => result.rows);
  const profileRow = rows[0][0];
  if (!profileRow) return null;

  const social = rows[1].map((row) => ({ platform: row.platform, icon: row.icon, url: row.url }));
  const bio = rows[2].map((row) => row.text);

  const skillsByCategory = groupBy(rows[4], 'category_id');
  const skills = rows[3].map((category) => ({
    title: category.title,
    skills: textList(skillsByCategory, category.id, 'name'),
  }));

  const dutiesByExperience = groupBy(rows[6], 'experience_id');
  const techByExperience = groupBy(rows[7], 'experience_id');
  const experience = rows[5].map((row) => ({
    id: row.key,
    title: row.title,
    period: row.period,
    company: row.company,
    duties: textList(dutiesByExperience, row.id, 'text'),
    tech: textList(techByExperience, row.id, 'name'),
  }));

  const featuresByProject = groupBy(rows[9], 'project_id');
  const techByProject = groupBy(rows[10], 'project_id');
  const linksByProject = groupBy(rows[11], 'project_id');
  const experiencesByProject = groupBy(rows[12], 'project_id');
  const projects = rows[8].map((row) => ({
    id: row.key,
    icon: row.icon,
    title: row.title,
    description: row.description,
    features: textList(featuresByProject, row.id, 'text'),
    tech: textList(techByProject, row.id, 'name'),
    links: (linksByProject.get(row.id) ?? []).map((link) => ({
      label: link.label,
      icon: link.icon,
      url: link.url,
    })),
    // The experiences this project belongs to, shown in the card's hover balloon.
    experiences: (experiencesByProject.get(row.id) ?? []).map((entry) => ({
      id: entry.key,
      title: entry.title,
      company: entry.company,
      period: entry.period,
    })),
  }));

  const personalFeatures = groupBy(rows[14], 'project_id');
  const personalTech = groupBy(rows[15], 'project_id');
  const personalLinks = groupBy(rows[16], 'project_id');
  const personalProjects = rows[13].map((row) => ({
    id: row.key,
    icon: row.icon,
    title: row.title,
    description: row.description,
    features: textList(personalFeatures, row.id, 'text'),
    tech: textList(personalTech, row.id, 'name'),
    links: (personalLinks.get(row.id) ?? []).map((link) => ({
      label: link.label,
      icon: link.icon,
      url: link.url,
    })),
    // Personal projects are not tied to a job, so the balloon never shows.
    experiences: [],
  }));

  const siteMeta = rows[17][0];
  const navLinks = rows[18].map((row) => ({ key: row.key, label: row.label }));
  const avatarSettings = rows[19][0];
  const pronunciations = rows[20].map((row) => ({ word: row.word, phonetic: row.phonetic }));

  return {
    profile: {
      siteName: profileRow.site_name,
      name: profileRow.name,
      role: profileRow.role,
      tagline: profileRow.tagline,
      shortBio: profileRow.short_bio,
      sidebarTitle: profileRow.sidebar_title,
      sidebarSubtitle: profileRow.sidebar_subtitle,
      engineeringPhilosophy: profileRow.engineering_philosophy,
      image: profileRow.image,
      avatarImage: profileRow.avatar_image,
      email: profileRow.email,
      phone: profileRow.phone,
      location: profileRow.location,
      contactTitle: profileRow.contact_title,
      contactIntro: profileRow.contact_intro,
      contactFormTitle: profileRow.contact_form_title,
      contactFormNamePlaceholder: profileRow.contact_form_name_placeholder,
      contactFormEmailPlaceholder: profileRow.contact_form_email_placeholder,
      contactFormMessagePlaceholder: profileRow.contact_form_message_placeholder,
      contactFormSubmitText: profileRow.contact_form_submit_text,
      contactFormSendingText: profileRow.contact_form_sending_text,
      contactFormSuccessText: profileRow.contact_form_success_text,
      contactFormErrorText: profileRow.contact_form_error_text,
      contactFormMailtoSuccess: profileRow.contact_form_mailto_success,
    },
    social,
    about: { bio, skills },
    experience,
    projects,
    personalProjects,
    formEndpoint: profileRow.form_endpoint,
    siteMeta: siteMeta
      ? {
          seoTitle: siteMeta.seo_title,
          seoDescription: siteMeta.seo_description,
          ogTitle: siteMeta.og_title,
          ogDescription: siteMeta.og_description,
          ogUrl: siteMeta.og_url,
          themeColor: siteMeta.theme_color,
        }
      : null,
    navLinks,
    avatarSettings: avatarSettings
      ? {
          image: avatarSettings.image,
          welcomeMessage: avatarSettings.welcome_message,
        }
      : null,
    pronunciations,
  };
}

export async function getSiteData() {
  return readSiteData();
}

async function readJourneyData() {
  const [settingsResult, copyResult, chaptersResult] = await batchRead([
    'SELECT * FROM journey_settings WHERE id = 1',
    'SELECT key, text FROM journey_copy ORDER BY key',
    `SELECT start_seconds, name, timeline_label, description, keywords, link_href, link_label, is_development
       FROM journey_chapters
      ORDER BY sort, id`,
  ]);

  const settings = settingsResult.rows[0];
  if (!settings) return null;

  const copy = Object.fromEntries(copyResult.rows.map((row) => [row.key, row.text]));
  const chapters = chaptersResult.rows.map((row) => ({
    start: row.start_seconds,
    name: row.name,
    timelineLabel: row.timeline_label,
    description: row.description,
    keywords: row.keywords,
    href: row.link_href,
    link: row.link_label,
    development: Boolean(row.is_development),
  }));

  return {
    meta: {
      title: settings.title,
      description: settings.description,
      ogTitle: settings.og_title,
      ogDescription: settings.og_description,
      themeColor: settings.theme_color,
      durationSeconds: settings.duration_seconds,
    },
    copy,
    chapters,
  };
}

export async function getJourneyData() {
  return readJourneyData();
}
