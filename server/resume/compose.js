/**
 * Resume composition.
 *
 * Turns the shared content tables plus the per-type override/visibility rows
 * into a plain ResumeDocument. Templates receive that document and never query
 * the database, so adding a template or a fourth resume type does not touch the
 * composition rules.
 *
 * Every request composes from the current database inside one deferred
 * transaction, so a row edited with an SQLite tool appears on the next PDF
 * without a restart or redeploy.
 */
import { db } from '../db.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Columns an override may target, per entity kind. Anything else is rejected. */
const OVERRIDE_FIELDS = {
  profile: ['name', 'professional_title', 'professional_summary', 'location', 'website_url', 'email', 'phone'],
  experience: ['title', 'company', 'location', 'period_text', 'tech_line'],
  experience_bullet: ['text'],
  personal_project_bullet: ['text'],
  project_writeup: ['title', 'tagline', 'summary', 'capabilities', 'domain_label'],
  personal_project: ['title'],
  personal_project_writeup: ['title', 'short_text', 'tagline', 'summary'],
  education: ['school', 'credential', 'field_of_study', 'period', 'location', 'notes'],
  certification: ['name', 'issuer', 'year'],
  affiliation: ['name'],
  skill_group: ['title'],
  skill_item: ['name'],
  custom_item: ['text'],
};

function formatMonth(value) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(value ?? ''));
  if (!match) return '';
  const month = Number(match[2]);
  if (month < 1 || month > 12) return '';
  return `${MONTHS[month - 1]} ${match[1]}`;
}

export function formatPeriod(experience) {
  const start = formatMonth(experience.start_date);
  if (!start) return experience.period ?? '';
  if (experience.is_current) return `${start} \u2013 Present`;
  const end = formatMonth(experience.end_date);
  return end ? `${start} \u2013 ${end}` : start;
}

/** The old website column stores "Company | Location" (and sometimes "| Country"). */
function splitCompany(experience) {
  const parts = String(experience.company ?? '')
    .split('|')
    .map((part) => part.trim().replace(/\.$/, ''))
    .filter(Boolean);
  return {
    company: experience.company_name || parts[0] || '',
    location: experience.location || parts.slice(1).join(', '),
  };
}

function visibilityRows(typeId, kind) {
  const rows = db
    .prepare('SELECT entity_id, visible, sort FROM resume_visibility WHERE resume_type_id = ? AND entity_kind = ?')
    .all(typeId, kind);
  return new Map(rows.map((row) => [row.entity_id, row]));
}

function overrideRows(typeId, kind) {
  const rows = db
    .prepare('SELECT entity_id, field, text FROM resume_overrides WHERE resume_type_id = ? AND entity_kind = ?')
    .all(typeId, kind);
  return new Map(rows.map((row) => [`${row.entity_id}\u0000${row.field}`, row.text]));
}

function makeResolver(typeId, kind) {
  const overrides = overrideRows(typeId, kind);
  const allowed = new Set(OVERRIDE_FIELDS[kind] ?? []);
  // Fail loudly on rows the whitelist does not recognize rather than silently
  // rendering around them (or trusting them further along).
  for (const key of overrides.keys()) {
    const field = key.split('\u0000')[1];
    if (!allowed.has(field)) {
      throw new Error(`resume_overrides: field "${field}" is not allowed for ${kind}`);
    }
  }
  return (id, field, fallback) => {
    const key = `${id}\u0000${field}`;
    if (!overrides.has(key)) return fallback;
    if (!allowed.has(field)) {
      throw new Error(`resume_overrides: field "${field}" is not allowed for ${kind}`);
    }
    return overrides.get(key);
  };
}

function isVisible(visibility, id) {
  const row = visibility.get(id);
  return !row || row.visible !== 0;
}

function sortOf(visibility, id, fallback) {
  const row = visibility.get(id);
  return row && row.sort !== null && row.sort !== undefined ? row.sort : fallback;
}

function parseJson(value, fallback) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function loadProfile(typeId) {
  const profile = db.prepare('SELECT * FROM profile WHERE id = 1').get();
  if (!profile) throw new Error('Profile row is missing from the configured SQLite database.');
  const resolve = makeResolver(typeId, 'profile');
  const social = db
    .prepare('SELECT platform, icon, url FROM social_links WHERE is_active = 1 ORDER BY sort, id')
    .all();
  const github = social.find((link) => /github/i.test(link.platform));
  const website = resolve(1, 'website_url', profile.website_url);
  const links = [];
  if (website) links.push({ label: 'Portfolio', url: website });
  if (github?.url) links.push({ label: 'GitHub', url: github.url });
  for (const link of social) {
    if (!links.some((entry) => entry.url === link.url)) {
      links.push({ label: link.platform, url: link.url });
    }
  }
  return {
    name: resolve(1, 'name', profile.name),
    title: resolve(1, 'professional_title', profile.professional_title || profile.role),
    summary: resolve(1, 'professional_summary', profile.professional_summary || profile.short_bio),
    location: resolve(1, 'location', profile.location),
    email: resolve(1, 'email', profile.email),
    phone: resolve(1, 'phone', profile.phone),
    website,
    github: github?.url ?? '',
    links,
  };
}

function composeSkills(section, typeId) {
  const groups = db
    .prepare(
      'SELECT id, title FROM resume_skill_groups WHERE resume_type_id = ? AND section_key = ? AND visible = 1 ORDER BY sort, id'
    )
    .all(typeId, section.section_key);
  const resolveGroup = makeResolver(typeId, 'skill_group');
  const resolveItem = makeResolver(typeId, 'skill_item');
  const itemsStmt = db.prepare(
    `SELECT s.id, s.name
       FROM resume_skill_group_items gi
       JOIN resume_skill_items s ON s.id = gi.skill_id
      WHERE gi.group_id = ?
      ORDER BY gi.sort, gi.id`
  );
  return {
    groups: groups.map((group) => ({
      title: resolveGroup(group.id, 'title', group.title),
      items: itemsStmt.all(group.id).map((item) => resolveItem(item.id, 'name', item.name)),
    })),
  };
}

function composeExperiences(section, typeId) {
  const visibility = visibilityRows(typeId, 'experience');
  const bulletVisibility = visibilityRows(typeId, 'experience_bullet');
  const resolve = makeResolver(typeId, 'experience');
  const resolveBullet = makeResolver(typeId, 'experience_bullet');
  const experiences = db.prepare('SELECT * FROM experiences ORDER BY sort, id').all();
  const bulletStmt = db.prepare('SELECT * FROM experience_bullets WHERE experience_id = ? AND is_active = 1 ORDER BY sort, id');
  const techStmt = db.prepare('SELECT name FROM experience_tech WHERE experience_id = ? ORDER BY sort, id');

  const items = experiences
    .filter((experience) => isVisible(visibility, experience.id))
    .map((experience) => {
      const split = splitCompany(experience);
      const bullets = bulletStmt
        .all(experience.id)
        .filter((bullet) => isVisible(bulletVisibility, bullet.id))
        .map((bullet) => ({
          id: bullet.id,
          text: resolveBullet(bullet.id, 'text', bullet.text),
          style: bullet.style,
          sort: sortOf(bulletVisibility, bullet.id, bullet.sort),
        }))
        .sort((a, b) => a.sort - b.sort)
        .map(({ id, text, style }) => ({ id, text, style }));
      return {
        id: experience.id,
        title: resolve(experience.id, 'title', experience.title),
        company: resolve(experience.id, 'company', split.company),
        location: resolve(experience.id, 'location', split.location),
        period: resolve(experience.id, 'period_text', formatPeriod(experience)),
        contractNote: experience.contract_note ?? '',
        techLine: resolve(experience.id, 'tech_line', techStmt.all(experience.id).map((row) => row.name).join(', ')),
        bullets,
        sort: sortOf(visibility, experience.id, experience.sort),
      };
    })
    .sort((a, b) => a.sort - b.sort);

  return { items };
}

function composeEnterpriseProjects(typeId) {
  const visibility = visibilityRows(typeId, 'project_writeup');
  const resolve = makeResolver(typeId, 'project_writeup');
  const writeups = db
    .prepare(
      `SELECT w.*
         FROM project_writeups w
         JOIN projects p ON p.id = w.project_id
        WHERE w.is_active = 1
        ORDER BY w.sort, w.id`
    )
    .all();
  const techStmt = db.prepare('SELECT name FROM project_writeup_tech WHERE writeup_id = ? ORDER BY sort, id');
  const items = writeups
    .filter((writeup) => isVisible(visibility, writeup.id))
    .map((writeup) => ({
      id: writeup.id,
      title: resolve(writeup.id, 'title', writeup.title),
      tagline: resolve(writeup.id, 'tagline', writeup.tagline),
      summary: resolve(writeup.id, 'summary', writeup.summary),
      capabilities: resolve(writeup.id, 'capabilities', writeup.capabilities),
      domainLabel: resolve(writeup.id, 'domain_label', writeup.domain_label),
      tech: techStmt.all(writeup.id).map((row) => row.name),
      sort: sortOf(visibility, writeup.id, writeup.sort),
    }))
    .sort((a, b) => a.sort - b.sort);
  return { items };
}

function composePersonalProjects(section, typeId) {
  const visibility = visibilityRows(typeId, 'personal_project');
  const resolveProject = makeResolver(typeId, 'personal_project');
  const resolveWriteup = makeResolver(typeId, 'personal_project_writeup');
  const bulletsVisibility = visibilityRows(typeId, 'personal_project_bullet');
  const resolveBullet = makeResolver(typeId, 'personal_project_bullet');
  const writeups = db
    .prepare(
      `SELECT w.*, p.key AS project_key, p.id AS project_id
         FROM personal_project_writeups w
         JOIN personal_projects p ON p.id = w.personal_project_id
        WHERE w.is_active = 1
        ORDER BY w.sort, w.id`
    )
    .all();
  const techStmt = db.prepare('SELECT name FROM personal_project_writeup_tech WHERE writeup_id = ? ORDER BY sort, id');
  const linkStmt = db.prepare('SELECT label, url FROM personal_project_links WHERE project_id = ? ORDER BY sort, id');
  const bulletStmt = db.prepare(
    'SELECT * FROM personal_project_bullets WHERE personal_project_id = ? AND is_active = 1 ORDER BY sort, id'
  );
  const items = writeups
    .filter((writeup) => isVisible(visibility, writeup.project_id))
    .map((writeup) => {
      const links = linkStmt.all(writeup.project_id);
      const github = links.find((link) => /github/i.test(link.label) || /github\.com/i.test(link.url));
      return {
        id: writeup.project_id,
        key: writeup.project_key,
        title: resolveWriteup(writeup.id, 'title', writeup.title),
        shortText: resolveWriteup(writeup.id, 'short_text', writeup.short_text),
        tagline: resolveWriteup(writeup.id, 'tagline', writeup.tagline),
        summary: resolveWriteup(writeup.id, 'summary', writeup.summary),
        tech: techStmt.all(writeup.id).map((row) => row.name),
        bullets: bulletStmt
          .all(writeup.project_id)
          .filter((bullet) => isVisible(bulletsVisibility, bullet.id))
          .map((bullet) => resolveBullet(bullet.id, 'text', bullet.text)),
        url: github?.url ?? '',
        repo: github?.url ? github.url.replace(/\/+$/, '').split('/').pop() : '',
        sort: sortOf(visibility, writeup.project_id, writeup.sort),
      };
    })
    .sort((a, b) => a.sort - b.sort);
  return {
    variant: section.options?.variant === 'full' ? 'full' : 'short',
    subtitle: section.options?.subtitle ?? '',
    items,
  };
}

function composeEducation(typeId) {
  const visibility = visibilityRows(typeId, 'education');
  const resolve = makeResolver(typeId, 'education');
  const rows = db.prepare('SELECT * FROM educations WHERE is_active = 1 ORDER BY sort, id').all();
  return {
    items: rows
      .filter((row) => isVisible(visibility, row.id))
      .map((row) => ({
        id: row.id,
        school: resolve(row.id, 'school', row.school),
        credential: resolve(row.id, 'credential', row.credential),
        fieldOfStudy: resolve(row.id, 'field_of_study', row.field_of_study),
        period: resolve(row.id, 'period', row.period),
        location: resolve(row.id, 'location', row.location),
        notes: resolve(row.id, 'notes', row.notes),
        sort: sortOf(visibility, row.id, row.sort),
      }))
      .sort((a, b) => a.sort - b.sort),
  };
}

function composeCertifications(typeId) {
  const visibility = visibilityRows(typeId, 'certification');
  const resolve = makeResolver(typeId, 'certification');
  const rows = db.prepare('SELECT * FROM certifications WHERE is_active = 1 ORDER BY sort, id').all();
  return rows
    .filter((row) => isVisible(visibility, row.id))
    .map((row) => ({
      id: row.id,
      name: resolve(row.id, 'name', row.name),
      issuer: resolve(row.id, 'issuer', row.issuer),
      year: resolve(row.id, 'year', row.year),
      sort: sortOf(visibility, row.id, row.sort),
    }))
    .sort((a, b) => a.sort - b.sort);
}

function composeAffiliations(typeId) {
  const visibility = visibilityRows(typeId, 'affiliation');
  const resolve = makeResolver(typeId, 'affiliation');
  const rows = db.prepare('SELECT * FROM affiliations WHERE is_active = 1 ORDER BY sort, id').all();
  return rows
    .filter((row) => isVisible(visibility, row.id))
    .map((row) => ({
      id: row.id,
      name: resolve(row.id, 'name', row.name),
      sort: sortOf(visibility, row.id, row.sort),
    }))
    .sort((a, b) => a.sort - b.sort);
}

function composeCustom(section) {
  const resolve = makeResolver(section.resume_type_id, 'custom_item');
  return db
    .prepare('SELECT * FROM custom_items WHERE section_id = ? AND is_active = 1 ORDER BY sort, id')
    .all(section.id)
    .map((row) => ({
      id: row.id,
      text: resolve(row.id, 'text', row.text),
      style: row.style,
    }));
}

function composeSection(section, typeId, profile) {
  const options = parseJson(section.options_json, {});
  section.options = options;
  const base = {
    key: section.section_key,
    kind: section.kind,
    title: section.title,
    continuationTitle: section.continuation_title,
    region: section.region,
    displayStyle: section.display_style,
    showHeading: section.show_heading === 1,
    options,
    sort: section.sort,
  };

  switch (section.kind) {
    case 'summary':
      return { ...base, text: profile.summary };
    case 'skills':
      return { ...base, ...composeSkills(section, typeId) };
    case 'experience':
      return { ...base, ...composeExperiences(section, typeId) };
    case 'enterprise_projects':
      return { ...base, ...composeEnterpriseProjects(typeId) };
    case 'personal_projects':
      return { ...base, ...composePersonalProjects(section, typeId) };
    case 'education':
      return { ...base, ...composeEducation(typeId) };
    case 'development':
      return {
        ...base,
        certifications: composeCertifications(typeId),
        affiliations: section.options?.includeAffiliations ? composeAffiliations(typeId) : [],
        custom: section.options?.includeCustom ? composeCustom(section) : [],
      };
    case 'education_development':
      return {
        ...base,
        education: composeEducation(typeId).items,
        certifications: composeCertifications(typeId),
      };
    case 'affiliations':
      return { ...base, items: composeAffiliations(typeId) };
    case 'custom':
      return { ...base, items: composeCustom(section) };
    default:
      throw new Error(`Unknown resume section kind: ${section.kind}`);
  }
}

/**
 * Metadata for every active resume type, in nav order. The /resume page lists
 * these; no content is included, so the public surface stays metadata-only
 * until a visitor asks for a PDF.
 */
export function listResumeTypes() {
  return db
    .prepare('SELECT slug, label, description, template_key, file_stem FROM resume_types WHERE is_active = 1 ORDER BY sort, id')
    .all()
    .map((row) => ({
      slug: row.slug,
      label: row.label,
      description: row.description,
      template: row.template_key,
      fileStem: row.file_stem,
    }));
}

/**
 * Compose one resume type. Returns null when the slug is unknown or inactive.
 */
export function composeResume(typeSlug) {
  db.exec('BEGIN DEFERRED');
  try {
    const type = db.prepare('SELECT * FROM resume_types WHERE slug = ? AND is_active = 1').get(typeSlug) ?? null;
    if (!type) {
      db.exec('COMMIT');
      return null;
    }
    const settingsRow = db
      .prepare("SELECT value_json FROM template_settings WHERE resume_type_id = ? AND key = 'layout'")
      .get(type.id);
    const sections = db
      .prepare('SELECT * FROM resume_sections WHERE resume_type_id = ? AND visible = 1 ORDER BY sort, id')
      .all(type.id)
      .map((section) => ({ ...section, resume_type_id: type.id }));
    const profile = loadProfile(type.id);
    const composed = sections.map((section) => composeSection(section, type.id, profile));

    const document = {
      type: {
        slug: type.slug,
        label: type.label,
        description: type.description,
        templateKey: type.template_key,
        templateVersion: type.template_version,
        fileStem: type.file_stem,
      },
      settings: parseJson(settingsRow?.value_json, null),
      profile,
      sections: composed,
      main: composed.filter((section) => section.region === 'main'),
      sidebar: composed.filter((section) => section.region === 'sidebar'),
    };
    db.exec('COMMIT');
    return document;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
