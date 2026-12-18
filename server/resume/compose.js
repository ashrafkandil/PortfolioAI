/**
 * Resume composition.
 *
 * Turns the shared content tables plus the per-type override/visibility rows
 * into a plain ResumeDocument. Templates receive that document and never query
 * the database, so adding a template or a fourth resume type does not touch the
 * composition rules.
 *
 * Every request loads a fresh snapshot from the current database in one batch,
 * so a row edited in Turso (or local SQLite during development) appears on the
 * next PDF without a restart or redeploy.
 */
import { batchRead, all } from '../db.js';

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

function groupRows(rows, key) {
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

function visibilityRows(snapshot, typeId, kind) {
  const rows = snapshot.visibility.filter((row) => row.resume_type_id === typeId && row.entity_kind === kind);
  return new Map(rows.map((row) => [row.entity_id, row]));
}

function makeResolver(snapshot, typeId, kind) {
  const rows = snapshot.overrides.filter((row) => row.resume_type_id === typeId && row.entity_kind === kind);
  const overrides = new Map(rows.map((row) => [`${row.entity_id}\u0000${row.field}`, row.text]));
  const allowed = new Set(OVERRIDE_FIELDS[kind] ?? []);
  // Fail loudly on rows the whitelist does not recognize rather than silently
  // rendering around them (or trusting them further along).
  for (const row of rows) {
    if (!allowed.has(row.field)) {
      throw new Error(`resume_overrides: field "${row.field}" is not allowed for ${kind}`);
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

function loadProfile(snapshot, typeId) {
  const profile = snapshot.profile;
  if (!profile) throw new Error('Profile row is missing from the configured database.');
  const resolve = makeResolver(snapshot, typeId, 'profile');
  const social = snapshot.social;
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

function composeSkills(section, typeId, snapshot) {
  const groups = snapshot.skillGroups.filter(
    (group) =>
      group.resume_type_id === typeId &&
      group.section_key === section.section_key &&
      group.visible === 1
  );
  const resolveGroup = makeResolver(snapshot, typeId, 'skill_group');
  const resolveItem = makeResolver(snapshot, typeId, 'skill_item');
  return {
    groups: groups.map((group) => ({
      title: resolveGroup(group.id, 'title', group.title),
      items: (snapshot.skillItemsByGroup.get(group.id) ?? []).map((item) =>
        resolveItem(item.id, 'name', item.name)
      ),
    })),
  };
}

function composeExperiences(section, typeId, snapshot) {
  const visibility = visibilityRows(snapshot, typeId, 'experience');
  const bulletVisibility = visibilityRows(snapshot, typeId, 'experience_bullet');
  const resolve = makeResolver(snapshot, typeId, 'experience');
  const resolveBullet = makeResolver(snapshot, typeId, 'experience_bullet');
  const exercises = snapshot.experiences;
  const bulletsByExperience = snapshot.experienceBulletsByExperience;
  const techByExperience = snapshot.experienceTechByExperience;

  const items = exercises
    .filter((experience) => isVisible(visibility, experience.id))
    .map((experience) => {
      const split = splitCompany(experience);
      const bullets = (bulletsByExperience.get(experience.id) ?? [])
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
        techLine: resolve(
          experience.id,
          'tech_line',
          (techByExperience.get(experience.id) ?? []).map((row) => row.name).join(', ')
        ),
        bullets,
        sort: sortOf(visibility, experience.id, experience.sort),
      };
    })
    .sort((a, b) => a.sort - b.sort);

  return { items };
}

function composeEnterpriseProjects(typeId, snapshot) {
  const visibility = visibilityRows(snapshot, typeId, 'project_writeup');
  const resolve = makeResolver(snapshot, typeId, 'project_writeup');
  const writeups = snapshot.projectWriteups;
  const techByWriteup = snapshot.projectWriteupTechByWriteup;
  const items = writeups
    .filter((writeup) => isVisible(visibility, writeup.id))
    .map((writeup) => ({
      id: writeup.id,
      title: resolve(writeup.id, 'title', writeup.title),
      tagline: resolve(writeup.id, 'tagline', writeup.tagline),
      summary: resolve(writeup.id, 'summary', writeup.summary),
      capabilities: resolve(writeup.id, 'capabilities', writeup.capabilities),
      domainLabel: resolve(writeup.id, 'domain_label', writeup.domain_label),
      tech: (techByWriteup.get(writeup.id) ?? []).map((row) => row.name),
      sort: sortOf(visibility, writeup.id, writeup.sort),
    }))
    .sort((a, b) => a.sort - b.sort);
  return { items };
}

function composePersonalProjects(section, typeId, snapshot) {
  const visibility = visibilityRows(snapshot, typeId, 'personal_project');
  const resolveProject = makeResolver(snapshot, typeId, 'personal_project');
  const resolveWriteup = makeResolver(snapshot, typeId, 'personal_project_writeup');
  const bulletsVisibility = visibilityRows(snapshot, typeId, 'personal_project_bullet');
  const resolveBullet = makeResolver(snapshot, typeId, 'personal_project_bullet');
  const writeups = snapshot.personalProjectWriteups;
  const linksByProject = snapshot.personalProjectLinksByProject;
  const techByWriteup = snapshot.personalProjectWriteupTechByWriteup;
  const bulletsByProject = snapshot.personalProjectBulletsByProject;
  const items = writeups
    .filter((writeup) => isVisible(visibility, writeup.project_id))
    .map((writeup) => {
      const links = linksByProject.get(writeup.project_id) ?? [];
      const github = links.find((link) => /github/i.test(link.label) || /github\.com/i.test(link.url));
      return {
        id: writeup.project_id,
        key: writeup.project_key,
        title: resolveWriteup(writeup.id, 'title', writeup.title),
        shortText: resolveWriteup(writeup.id, 'short_text', writeup.short_text),
        tagline: resolveWriteup(writeup.id, 'tagline', writeup.tagline),
        summary: resolveWriteup(writeup.id, 'summary', writeup.summary),
        tech: (techByWriteup.get(writeup.id) ?? []).map((row) => row.name),
        bullets: (bulletsByProject.get(writeup.project_id) ?? [])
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

function composeEducation(typeId, snapshot) {
  const visibility = visibilityRows(snapshot, typeId, 'education');
  const resolve = makeResolver(snapshot, typeId, 'education');
  const rows = snapshot.educations;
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

function composeCertifications(typeId, snapshot) {
  const visibility = visibilityRows(snapshot, typeId, 'certification');
  const resolve = makeResolver(snapshot, typeId, 'certification');
  const rows = snapshot.certifications;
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

function composeAffiliations(typeId, snapshot) {
  const visibility = visibilityRows(snapshot, typeId, 'affiliation');
  const resolve = makeResolver(snapshot, typeId, 'affiliation');
  const rows = snapshot.affiliations;
  return rows
    .filter((row) => isVisible(visibility, row.id))
    .map((row) => ({
      id: row.id,
      name: resolve(row.id, 'name', row.name),
      sort: sortOf(visibility, row.id, row.sort),
    }))
    .sort((a, b) => a.sort - b.sort);
}

function composeCustom(section, snapshot) {
  const resolve = makeResolver(snapshot, section.resume_type_id, 'custom_item');
  return (snapshot.customItemsBySection.get(section.id) ?? []).map((row) => ({
    id: row.id,
    text: resolve(row.id, 'text', row.text),
    style: row.style,
  }));
}

function composeSection(section, typeId, profile, snapshot) {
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
      return { ...base, ...composeSkills(section, typeId, snapshot) };
    case 'experience':
      return { ...base, ...composeExperiences(section, typeId, snapshot) };
    case 'enterprise_projects':
      return { ...base, ...composeEnterpriseProjects(typeId, snapshot) };
    case 'personal_projects':
      return { ...base, ...composePersonalProjects(section, typeId, snapshot) };
    case 'education':
      return { ...base, ...composeEducation(typeId, snapshot) };
    case 'development':
      return {
        ...base,
        certifications: composeCertifications(typeId, snapshot),
        affiliations: section.options?.includeAffiliations ? composeAffiliations(typeId, snapshot) : [],
        custom: section.options?.includeCustom ? composeCustom(section, snapshot) : [],
      };
    case 'education_development':
      return {
        ...base,
        education: composeEducation(typeId, snapshot).items,
        certifications: composeCertifications(typeId, snapshot),
      };
    case 'affiliations':
      return { ...base, items: composeAffiliations(typeId, snapshot) };
    case 'custom':
      return { ...base, items: composeCustom(section, snapshot) };
    default:
      throw new Error(`Unknown resume section kind: ${section.kind}`);
  }
}

function buildSnapshot(results) {
  const table = (index) => results[index].rows;
  const skillItemsByGroup = new Map();
  for (const row of table(4)) {
    let list = skillItemsByGroup.get(row.group_id);
    if (!list) {
      list = [];
      skillItemsByGroup.set(row.group_id, list);
    }
    list.push(row);
  }

  return {
    profile: table(7)[0] ?? null,
    social: table(8),
    experiences: table(9),
    experienceBulletsByExperience: groupRows(table(10), 'experience_id'),
    experienceTechByExperience: groupRows(table(11), 'experience_id'),
    projectWriteups: table(12),
    projectWriteupTechByWriteup: groupRows(table(13), 'writeup_id'),
    personalProjectWriteups: table(14),
    personalProjectWriteupTechByWriteup: groupRows(table(15), 'writeup_id'),
    personalProjectBulletsByProject: groupRows(table(16), 'personal_project_id'),
    personalProjectLinksByProject: groupRows(table(17), 'project_id'),
    educations: table(18),
    certifications: table(19),
    affiliations: table(20),
    customItemsBySection: groupRows(table(21), 'section_id'),
    skillGroups: table(3),
    skillItemsByGroup,
    visibility: table(5),
    overrides: table(6),
  };
}

/**
 * Metadata for every active resume type, in nav order. The /resume page lists
 * these; no content is included, so the public surface stays metadata-only
 * until a visitor asks for a PDF.
 */
export async function listResumeTypes() {
  const rows = await all(
    'SELECT slug, label, description, template_key, file_stem FROM resume_types WHERE is_active = 1 ORDER BY sort, id'
  );
  return rows.map((row) => ({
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
export async function composeResume(typeSlug) {
  const results = await batchRead([
    { sql: 'SELECT * FROM resume_types WHERE slug = ? AND is_active = 1', args: [typeSlug] },
    'SELECT * FROM template_settings ORDER BY id',
    'SELECT * FROM resume_sections ORDER BY resume_type_id, sort, id',
    'SELECT * FROM resume_skill_groups ORDER BY resume_type_id, section_key, sort, id',
    `SELECT gi.group_id, s.id, s.name
       FROM resume_skill_group_items gi
       JOIN resume_skill_items s ON s.id = gi.skill_id
      ORDER BY gi.group_id, gi.sort, gi.id`,
    'SELECT * FROM resume_visibility ORDER BY id',
    'SELECT * FROM resume_overrides ORDER BY id',
    'SELECT * FROM profile WHERE id = 1',
    'SELECT platform, icon, url FROM social_links WHERE is_active = 1 ORDER BY sort, id',
    'SELECT * FROM experiences ORDER BY sort, id',
    'SELECT * FROM experience_bullets WHERE is_active = 1 ORDER BY experience_id, sort, id',
    'SELECT experience_id, name FROM experience_tech ORDER BY experience_id, sort, id',
    `SELECT w.*
       FROM project_writeups w
       JOIN projects p ON p.id = w.project_id
      WHERE w.is_active = 1
      ORDER BY w.sort, w.id`,
    'SELECT writeup_id, name FROM project_writeup_tech ORDER BY writeup_id, sort, id',
    `SELECT w.*, p.key AS project_key, p.id AS project_id
       FROM personal_project_writeups w
       JOIN personal_projects p ON p.id = w.personal_project_id
      WHERE w.is_active = 1
      ORDER BY w.sort, w.id`,
    'SELECT writeup_id, name FROM personal_project_writeup_tech ORDER BY writeup_id, sort, id',
    'SELECT * FROM personal_project_bullets WHERE is_active = 1 ORDER BY personal_project_id, sort, id',
    'SELECT project_id, label, url FROM personal_project_links ORDER BY project_id, sort, id',
    'SELECT * FROM educations WHERE is_active = 1 ORDER BY sort, id',
    'SELECT * FROM certifications WHERE is_active = 1 ORDER BY sort, id',
    'SELECT * FROM affiliations WHERE is_active = 1 ORDER BY sort, id',
    'SELECT * FROM custom_items WHERE is_active = 1 ORDER BY section_id, sort, id',
  ]);

  const type = results[0].rows[0] ?? null;
  if (!type) return null;

  const settingsRow =
    results[1].rows.find(
      (row) => row.resume_type_id === type.id && row.key === 'layout'
    ) ?? null;
  const sections = results[2].rows
    .filter((section) => section.resume_type_id === type.id && section.visible === 1)
    .map((section) => ({ ...section, resume_type_id: type.id }));
  const snapshot = buildSnapshot(results);
  const profile = loadProfile(snapshot, type.id);
  const composed = sections.map((section) => composeSection(section, type.id, profile, snapshot));

  return {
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
}
