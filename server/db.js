import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedSource = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed-data.json'), 'utf8'));

export const DEFAULT_ENGINEERING_PHILOSOPHY = 'AI engineering is software engineering with powerful existing tools—used to build reliable products that turn intelligence into real-world value.';

// The database is durable runtime data, not code. By default it sits next to the
// server (gitignored), but setting DB_PATH points it at a persistent location
// outside the deploy folder - a mounted volume in production, a shared file in
// development - so a redeploy never replaces it and edits made with an external
// SQLite tool are picked up on the next request, with no rebuild or reseed.
export const dbPath = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(__dirname, 'data', 'portfolio.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
// WAL lets reads continue while a single writer holds the database, and
// busy_timeout makes a blocked writer wait instead of throwing "database is
// locked" - so the running site and an external editor (or the contact form)
// can share the same file safely.
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 5000;');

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

db.exec(schemaSql);

// CREATE TABLE IF NOT EXISTS does not add columns to a table that already exists,
// so databases created before the status flag need it added explicitly.
const socialColumns = db.prepare('PRAGMA table_info(social_links)').all();
if (!socialColumns.some((column) => column.name === 'is_active')) {
  db.exec('ALTER TABLE social_links ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1));');
}

const profileColumns = db.prepare('PRAGMA table_info(profile)').all();
const profileColumnNames = profileColumns.map((c) => c.name);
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
for (const col of newProfileColumns) {
  if (!profileColumnNames.includes(col)) {
    db.exec(`ALTER TABLE profile ADD COLUMN ${col} TEXT NOT NULL DEFAULT ''`);
  }
}

/**
 * Additive migration helper. `CREATE TABLE IF NOT EXISTS` cannot add columns to
 * an existing table, so new columns are added explicitly. Every definition is
 * defaulted, so existing rows and the website queries keep working unchanged.
 */
function ensureColumn(table, name, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((column) => column.name === name)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
  }
}

// Existing profiles receive the initial quote only when the column is added.
// Later edits, including an empty quote, remain database-owned.
ensureColumn('profile', 'engineering_philosophy', `TEXT NOT NULL DEFAULT '${DEFAULT_ENGINEERING_PHILOSOPHY}'`);

// Resume-facing facts kept separate from the website's `company`/`period`
// display strings. The website continues to read the original columns.
ensureColumn('experiences', 'company_name', "TEXT NOT NULL DEFAULT ''");
ensureColumn('experiences', 'location', "TEXT NOT NULL DEFAULT ''");
ensureColumn('experiences', 'start_date', 'TEXT');
ensureColumn('experiences', 'end_date', 'TEXT');
ensureColumn('experiences', 'is_current', 'INTEGER NOT NULL DEFAULT 0 CHECK (is_current IN (0, 1))');
ensureColumn('experiences', 'contract_note', "TEXT NOT NULL DEFAULT ''");
ensureColumn('experiences', 'is_active', 'INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))');
ensureColumn('projects', 'is_active', 'INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))');
ensureColumn('personal_projects', 'tagline', "TEXT NOT NULL DEFAULT ''");
ensureColumn('personal_projects', 'is_active', 'INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))');

// The resume tables were drafted once without the final columns. Fail loudly
// instead of silently composing against an old shape; the tables are empty in
// that case, so dropping them is safe (and is what the error message says).
function requireColumns(table, columns) {
  const present = db.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name);
  const missing = columns.filter((column) => !present.includes(column));
  if (missing.length === 0) return;
  const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get();
  if (row.count > 0) {
    throw new Error(
      `Resume table ${table} is missing columns: ${missing.join(', ')}. ` +
        'It already contains data; migrate it manually before starting the server.'
    );
  }
  db.exec(`DROP TABLE ${table}`);
  db.exec(schemaSql);
}

const hasResumeTables = db
  .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'resume_types'")
  .get();
if (hasResumeTables) {
  requireColumns('resume_sections', [
    'kind',
    'title',
    'continuation_title',
    'region',
    'display_style',
    'show_heading',
    'options_json',
  ]);
  requireColumns('resume_visibility', ['visible', 'sort']);
  requireColumns('resume_overrides', ['field', 'text']);
}

/**
 * Insert the initial Journey player content. Used by seed.js and by the
 * one-time backfill below for databases created before the journey tables.
 */
export function insertJourneyContent(journey) {
  if (!journey) return;
  const settings = journey.settings ?? {};
  db.prepare(
    `INSERT INTO journey_settings (id, title, description, og_title, og_description, theme_color, duration_seconds)
     VALUES (1, ?, ?, ?, ?, ?, ?)`
  ).run(
    settings.title ?? '',
    settings.description ?? '',
    settings.ogTitle ?? '',
    settings.ogDescription ?? '',
    settings.themeColor ?? '#090c0e',
    settings.durationSeconds ?? 54
  );

  const insertCopy = db.prepare('INSERT INTO journey_copy (key, text) VALUES (?, ?)');
  Object.entries(journey.copy ?? {}).forEach(([key, value]) => insertCopy.run(key, String(value)));

  const insertChapter = db.prepare(
    `INSERT INTO journey_chapters
       (start_seconds, name, timeline_label, description, keywords, link_href, link_label, is_development, sort)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  (journey.chapters ?? []).forEach((chapter, index) => {
    insertChapter.run(
      chapter.start ?? 0,
      chapter.name ?? '',
      chapter.timelineLabel ?? chapter.name ?? '',
      chapter.description ?? '',
      chapter.keywords ?? '',
      chapter.href ?? '',
      chapter.link ?? '',
      chapter.development ? 1 : 0,
      index
    );
  });
}

// Populated databases created before the journey tables get their initial
// content once. After that the database owns edits, like every other table.
const hasProfile = db.prepare('SELECT 1 FROM profile WHERE id = 1').get();
const hasJourneySettings = db.prepare('SELECT 1 FROM journey_settings WHERE id = 1').get();
if (hasProfile && !hasJourneySettings && seedSource.journey) {
  db.exec('BEGIN IMMEDIATE');
  try {
    insertJourneyContent(seedSource.journey);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function saveMessage({ name, email, message }) {
  db.prepare('INSERT INTO messages (name, email, message) VALUES (?, ?, ?)').run(name, email, message);
}

function readSiteData() {
  const profileRow = db.prepare('SELECT * FROM profile WHERE id = 1').get();
  if (!profileRow) return null;

  const social = db
    .prepare('SELECT platform, icon, url FROM social_links WHERE is_active = 1 ORDER BY sort, id')
    .all()
    .map((r) => ({ platform: r.platform, icon: r.icon, url: r.url }));

  const bio = db.prepare('SELECT text FROM about_bios ORDER BY sort, id').all().map((r) => r.text);

  const skillCategories = db.prepare('SELECT id, title FROM skill_categories ORDER BY sort, id').all();
  const skillsStmt = db.prepare('SELECT name FROM skills WHERE category_id = ? ORDER BY sort, id');
  const skills = skillCategories.map((category) => ({
    title: category.title,
    skills: skillsStmt.all(category.id).map((r) => r.name),
  }));

  const experience = db.prepare('SELECT * FROM experiences WHERE is_active = 1 ORDER BY sort, id').all().map((row) => ({
    id: row.key,
    title: row.title,
    period: row.period,
    company: row.company,
    duties: db
      .prepare('SELECT text FROM experience_duties WHERE experience_id = ? ORDER BY sort, id')
      .all(row.id)
      .map((r) => r.text),
    tech: db
      .prepare('SELECT name FROM experience_tech WHERE experience_id = ? ORDER BY sort, id')
      .all(row.id)
      .map((r) => r.name),
  }));

  const projects = db.prepare('SELECT * FROM projects WHERE is_active = 1 ORDER BY sort, id').all().map((row) => ({
    id: row.key,
    icon: row.icon,
    title: row.title,
    description: row.description,
    features: db
      .prepare('SELECT text FROM project_features WHERE project_id = ? ORDER BY sort, id')
      .all(row.id)
      .map((r) => r.text),
    tech: db
      .prepare('SELECT name FROM project_tech WHERE project_id = ? ORDER BY sort, id')
      .all(row.id)
      .map((r) => r.name),
    links: db
      .prepare('SELECT label, icon, url FROM project_links WHERE project_id = ? ORDER BY sort, id')
      .all(row.id)
      .map((r) => ({ label: r.label, icon: r.icon, url: r.url })),
    // The experiences this project belongs to, shown in the card's hover balloon.
    experiences: db
      .prepare(
        `SELECT e.key, e.title, e.company, e.period
           FROM experience_projects ep
           JOIN experiences e ON e.id = ep.experience_id
          WHERE ep.project_id = ?
          ORDER BY e.sort, e.id`
      )
      .all(row.id)
      .map((e) => ({ id: e.key, title: e.title, company: e.company, period: e.period })),
  }));

  const personalProjects = db.prepare('SELECT * FROM personal_projects WHERE is_active = 1 ORDER BY sort, id').all().map((row) => ({
    id: row.key,
    icon: row.icon,
    title: row.title,
    description: row.description,
    features: db
      .prepare('SELECT text FROM personal_project_features WHERE project_id = ? ORDER BY sort, id')
      .all(row.id)
      .map((r) => r.text),
    tech: db
      .prepare('SELECT name FROM personal_project_tech WHERE project_id = ? ORDER BY sort, id')
      .all(row.id)
      .map((r) => r.name),
    links: db
      .prepare('SELECT label, icon, url FROM personal_project_links WHERE project_id = ? ORDER BY sort, id')
      .all(row.id)
      .map((r) => ({ label: r.label, icon: r.icon, url: r.url })),
    // Personal projects are not tied to a job, so the balloon never shows.
    experiences: [],
  }));

  const siteMeta = db.prepare('SELECT * FROM site_meta WHERE id = 1').get();
  const navLinks = db.prepare('SELECT key, label FROM nav_links ORDER BY sort, id').all().map((r) => ({ key: r.key, label: r.label }));
  const avatarSettings = db.prepare('SELECT * FROM avatar_settings WHERE id = 1').get();
  const pronunciations = db.prepare('SELECT word, phonetic FROM pronunciations ORDER BY sort, id').all().map((r) => ({ word: r.word, phonetic: r.phonetic }));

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
    siteMeta: siteMeta ? {
      seoTitle: siteMeta.seo_title,
      seoDescription: siteMeta.seo_description,
      ogTitle: siteMeta.og_title,
      ogDescription: siteMeta.og_description,
      ogUrl: siteMeta.og_url,
      themeColor: siteMeta.theme_color,
    } : null,
    navLinks,
    avatarSettings: avatarSettings ? {
      image: avatarSettings.image,
      welcomeMessage: avatarSettings.welcome_message,
    } : null,
    pronunciations,
  };
}

export function getSiteData() {
  db.exec('BEGIN DEFERRED');
  try {
    const data = readSiteData();
    db.exec('COMMIT');
    return data;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function readJourneyData() {
  const settings = db.prepare('SELECT * FROM journey_settings WHERE id = 1').get();
  if (!settings) return null;

  const copy = Object.fromEntries(
    db
      .prepare('SELECT key, text FROM journey_copy ORDER BY key')
      .all()
      .map((row) => [row.key, row.text])
  );

  const chapters = db
    .prepare(
      `SELECT start_seconds, name, timeline_label, description, keywords, link_href, link_label, is_development
         FROM journey_chapters
        ORDER BY sort, id`
    )
    .all()
    .map((row) => ({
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

export function getJourneyData() {
  db.exec('BEGIN DEFERRED');
  try {
    const data = readJourneyData();
    db.exec('COMMIT');
    return data;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
