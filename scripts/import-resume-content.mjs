#!/usr/bin/env node
/**
 * Import the resume content manifest into the configured database (Turso when
 * TURSO_DATABASE_URL is set, otherwise the local SQLite file).
 *
 * The database is the source of truth once imported: this script inserts rows
 * that are missing and fills resume-facing columns that are still empty. It
 * never overwrites edited resume text unless you pass --update, which refreshes
 * only the seed-owned columns for rows matched by their stable keys.
 *
 *   node scripts/import-resume-content.mjs             # dry run (default)
 *   node scripts/import-resume-content.mjs --apply     # write missing rows
 *   node scripts/import-resume-content.mjs --apply --update
 *
 * DB_PATH is honoured (see server/db.js), so a temporary database can be used
 * in tests without touching the live database.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from '../server/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedDir = path.join(__dirname, '..', 'server', 'resume', 'seed');

const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
const update = args.has('--update');
const verbose = args.has('--verbose');

const changes = [];
let inserted = 0;
let updated = 0;
let skipped = 0;

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(seedDir, name), 'utf8'));
}

const typesSeed = readJson('types.json');
const profileSeed = readJson('profile.json');
const skillsSeed = readJson('skills.json');
const experienceSeed = readJson('experience.json');
const projectsSeed = readJson('projects.json');
const personalSeed = readJson('personal-projects.json');

function note(action, table, key) {
  changes.push({ action, table, key });
  if (action === 'insert') inserted += 1;
  else if (action === 'update') updated += 1;
  else skipped += 1;
  if (verbose) console.log(`${action.padEnd(6)} ${table} ${key}`);
}

function slugify(value) {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * The manifest uses camelCase (it is JSON), while resume_overrides.field stores
 * the whitelisted column name used by the composition engine.
 */
const FIELD_NAMES = {
  profile: {
    professionalTitle: 'professional_title',
    professionalSummary: 'professional_summary',
    websiteUrl: 'website_url',
  },
  experience: {
    periodText: 'period_text',
    techLine: 'tech_line',
  },
  education: {
    fieldOfStudy: 'field_of_study',
  },
  project_writeup: {
    domainLabel: 'domain_label',
  },
  personal_project_writeup: {
    shortText: 'short_text',
  },
};

function overrideField(kind, field) {
  return FIELD_NAMES[kind]?.[field] ?? field;
}

const updatedAtTables = new Map();

async function hasUpdatedAt(tx, table) {
  if (!updatedAtTables.has(table)) {
    const columns = (await tx.execute(`PRAGMA table_info(${table})`)).rows;
    updatedAtTables.set(table, columns.some((column) => column.name === 'updated_at'));
  }
  return updatedAtTables.get(table);
}

async function txGet(tx, sql, args = []) {
  return (await tx.execute({ sql, args })).rows[0] ?? null;
}

async function txRun(tx, sql, args = []) {
  return tx.execute({ sql, args });
}

async function findId(tx, table, key) {
  return (await txGet(tx, `SELECT id FROM ${table} WHERE key = ?`, [key]))?.id ?? null;
}

/**
 * Insert a keyed row if absent. With --update, refresh the supplied columns.
 * Returns the row id either way.
 */
async function ensureKeyed(tx, table, key, values, { updateColumns = [], keyColumn = 'key' } = {}) {
  const existingId = (await txGet(tx, `SELECT id FROM ${table} WHERE ${keyColumn} = ?`, [key]))?.id ?? null;
  if (existingId) {
    if (update && updateColumns.length > 0) {
      const assignments = updateColumns.map((column) => `${column} = ?`);
      if (await hasUpdatedAt(tx, table)) assignments.push("updated_at = datetime('now')");
      const params = updateColumns.map((column) => values[column]);
      await txRun(tx, `UPDATE ${table} SET ${assignments.join(', ')} WHERE id = ?`, [...params, existingId]);
      note('update', table, key);
    } else {
      note('skip', table, key);
    }
    return existingId;
  }
  const columns = Object.keys(values);
  const placeholders = columns.map(() => '?').join(', ');
  const result = await txRun(
    tx,
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`,
    columns.map((column) => values[column])
  );
  note('insert', table, key);
  return Number(result.lastInsertRowid);
}

async function fillEmpty(tx, table, id, values) {
  const row = await txGet(tx, `SELECT * FROM ${table} WHERE id = ?`, [id]);
  let changed = false;
  for (const [column, value] of Object.entries(values)) {
    if (value === null || value === undefined || value === '') continue;
    if (row[column] === null || row[column] === '') {
      await txRun(tx, `UPDATE ${table} SET ${column} = ? WHERE id = ?`, [value, id]);
      changed = true;
    }
  }
  if (changed) note('update', table, `${table}#${id}`);
  else note('skip', table, `${table}#${id}`);
}

async function insertVisibility(tx, entityKind, entityId, typeId, visible, sort) {
  const key = `${entityKind}#${entityId}/type:${typeId}`;
  const existing = await txGet(
    tx,
    'SELECT id FROM resume_visibility WHERE entity_kind = ? AND entity_id = ? AND resume_type_id = ?',
    [entityKind, entityId, typeId]
  );
  if (existing) {
    if (update) {
      await txRun(tx, 'UPDATE resume_visibility SET visible = ?, sort = ? WHERE id = ?', [
        visible,
        sort ?? null,
        existing.id,
      ]);
      note('update', 'resume_visibility', key);
    } else {
      note('skip', 'resume_visibility', key);
    }
    return;
  }
  await txRun(
    tx,
    'INSERT INTO resume_visibility (entity_kind, entity_id, resume_type_id, visible, sort) VALUES (?, ?, ?, ?, ?)',
    [entityKind, entityId, typeId, visible, sort ?? null]
  );
  note('insert', 'resume_visibility', key);
}

async function setOverride(tx, entityKind, entityId, typeId, field, text) {
  if (text === undefined || text === null) return;
  const key = `${entityKind}#${entityId}/type:${typeId}/${field}`;
  const existing = await txGet(
    tx,
    'SELECT id, text FROM resume_overrides WHERE entity_kind = ? AND entity_id = ? AND resume_type_id = ? AND field = ?',
    [entityKind, entityId, typeId, field]
  );
  if (existing) {
    if (update && existing.text !== text) {
      await txRun(tx, 'UPDATE resume_overrides SET text = ? WHERE id = ?', [text, existing.id]);
      note('update', 'resume_overrides', key);
    } else {
      note('skip', 'resume_overrides', key);
    }
    return;
  }
  await txRun(
    tx,
    'INSERT INTO resume_overrides (entity_kind, entity_id, resume_type_id, field, text) VALUES (?, ?, ?, ?, ?)',
    [entityKind, entityId, typeId, field, text]
  );
  note('insert', 'resume_overrides', key);
}

async function sectionId(tx, typeId, sectionKey) {
  return (
    (await txGet(tx, 'SELECT id FROM resume_sections WHERE resume_type_id = ? AND section_key = ?', [
      typeId,
      sectionKey,
    ]))?.id ?? null
  );
}

async function ensureLink(tx, projectId, label, icon, url, sort) {
  const existing = await txGet(tx, 'SELECT id FROM personal_project_links WHERE project_id = ? AND url = ?', [
    projectId,
    url,
  ]);
  if (existing) {
    note('skip', 'personal_project_links', url);
    return;
  }
  await txRun(tx, 'INSERT INTO personal_project_links (project_id, label, icon, url, sort) VALUES (?, ?, ?, ?, ?)', [
    projectId,
    label,
    icon,
    url,
    sort,
  ]);
  note('insert', 'personal_project_links', url);
}

async function replaceTech(tx, table, foreignKey, foreignId, items) {
  const existing = (await txRun(tx, `SELECT name FROM ${table} WHERE ${foreignKey} = ? ORDER BY sort, id`, [foreignId]))
    .rows;
  if (update && existing.length > 0) {
    await txRun(tx, `DELETE FROM ${table} WHERE ${foreignKey} = ?`, [foreignId]);
    note('update', table, String(foreignId));
    for (const [index, name] of items.entries()) {
      await txRun(tx, `INSERT INTO ${table} (${foreignKey}, name, sort) VALUES (?, ?, ?)`, [
        foreignId,
        name,
        index * 10,
      ]);
    }
    return;
  }
  const present = new Set(existing.map((row) => row.name));
  for (const [index, name] of items.entries()) {
    if (present.has(name)) {
      note('skip', table, name);
      continue;
    }
    await txRun(tx, `INSERT INTO ${table} (${foreignKey}, name, sort) VALUES (?, ?, ?)`, [
      foreignId,
      name,
      index * 10,
    ]);
    note('insert', table, name);
  }
}

const tx = await db.transaction('write');

try {
  const profileRow = await txGet(tx, 'SELECT * FROM profile WHERE id = 1');
  if (!profileRow) {
    throw new Error('profile row is missing. Run "npm run seed" on an empty database first.');
  }

  // --- Resume types -------------------------------------------------------
  const typeIds = new Map();
  for (const type of typesSeed.types) {
    const id = await ensureKeyed(
      tx,
      'resume_types',
      type.slug,
      {
        slug: type.slug,
        label: type.label,
        description: type.description,
        template_key: type.templateKey,
        template_version: type.templateVersion,
        file_stem: type.fileStem,
        is_active: 1,
        sort: type.sort,
      },
      {
        keyColumn: 'slug',
        updateColumns: ['label', 'description', 'template_key', 'template_version', 'file_stem', 'is_active', 'sort'],
      }
    );
    typeIds.set(type.slug, id);
  }

  // --- Sections and presentation settings --------------------------------
  for (const [slug, sections] of Object.entries(typesSeed.sections)) {
    const typeId = typeIds.get(slug);
    if (!typeId) throw new Error(`Unknown resume type in sections: ${slug}`);
    for (const section of sections) {
      const key = `${slug}/${section.key}`;
      const existing = await txGet(
        tx,
        'SELECT id FROM resume_sections WHERE resume_type_id = ? AND section_key = ?',
        [typeId, section.key]
      );
      const values = {
        resume_type_id: typeId,
        section_key: section.key,
        kind: section.kind,
        title: section.title,
        continuation_title: section.continuationTitle ?? '',
        region: section.region ?? 'main',
        display_style: section.displayStyle ?? 'list',
        show_heading: section.showHeading === false ? 0 : 1,
        visible: section.visible === false ? 0 : 1,
        sort: section.sort ?? 0,
        options_json: JSON.stringify(section.options ?? {}),
      };
      if (existing) {
        if (update) {
          const columns = Object.keys(values).filter(
            (column) => column !== 'resume_type_id' && column !== 'section_key'
          );
          await txRun(
            tx,
            `UPDATE resume_sections SET ${columns.map((column) => `${column} = ?`).join(', ')} WHERE id = ?`,
            [...columns.map((column) => values[column]), existing.id]
          );
          note('update', 'resume_sections', key);
        } else {
          note('skip', 'resume_sections', key);
        }
      } else {
        const columns = Object.keys(values);
        await txRun(
          tx,
          `INSERT INTO resume_sections (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
          columns.map((column) => values[column])
        );
        note('insert', 'resume_sections', key);
      }
    }
    const settings = typesSeed.settings[slug];
    if (settings) {
      const existing = await txGet(
        tx,
        'SELECT id FROM template_settings WHERE resume_type_id = ? AND key = ?',
        [typeId, 'layout']
      );
      const valueJson = JSON.stringify(settings);
      if (existing) {
        if (update) {
          await txRun(
            tx,
            "UPDATE template_settings SET value_json = ?, updated_at = datetime('now') WHERE id = ?",
            [valueJson, existing.id]
          );
          note('update', 'template_settings', `${slug}/layout`);
        } else {
          note('skip', 'template_settings', `${slug}/layout`);
        }
      } else {
        await txRun(
          tx,
          "INSERT INTO template_settings (resume_type_id, key, value_json) VALUES (?, 'layout', ?)",
          [typeId, valueJson]
        );
        note('insert', 'template_settings', `${slug}/layout`);
      }
    }
  }

  // --- Profile ------------------------------------------------------------
  if (!profileRow.professional_title || update) {
    await txRun(tx, 'UPDATE profile SET professional_title = ? WHERE id = 1', [
      profileSeed.profile.professionalTitle,
    ]);
    note('update', 'profile', 'professional_title');
  } else {
    note('skip', 'profile', 'professional_title');
  }
  if (!profileRow.professional_summary || update) {
    await txRun(tx, 'UPDATE profile SET professional_summary = ? WHERE id = 1', [
      profileSeed.profile.professionalSummary,
    ]);
    note('update', 'profile', 'professional_summary');
  } else {
    note('skip', 'profile', 'professional_summary');
  }
  if (!profileRow.website_url || update) {
    await txRun(tx, 'UPDATE profile SET website_url = ? WHERE id = 1', [profileSeed.profile.websiteUrl]);
    note('update', 'profile', 'website_url');
  } else {
    note('skip', 'profile', 'website_url');
  }
  for (const [slug, fields] of Object.entries(profileSeed.profile.byType)) {
    for (const [field, text] of Object.entries(fields)) {
      await setOverride(tx, 'profile', 1, typeIds.get(slug), overrideField('profile', field), text);
    }
  }

  // --- Education ----------------------------------------------------------
  const educationIds = new Map();
  for (const item of profileSeed.education) {
    const id = await ensureKeyed(
      tx,
      'educations',
      item.key,
      {
        key: item.key,
        school: item.school,
        credential: item.credential,
        field_of_study: item.fieldOfStudy ?? '',
        period: item.period ?? '',
        location: item.location ?? '',
        notes: item.notes ?? '',
        sort: item.sort ?? 0,
        is_active: 1,
      },
      {
        updateColumns: [
          'school',
          'credential',
          'field_of_study',
          'period',
          'location',
          'notes',
          'sort',
          'is_active',
        ],
      }
    );
    educationIds.set(item.key, id);
    for (const [slug, typeId] of typeIds) {
      await insertVisibility(tx, 'education', id, typeId, 1, item.sort ?? 0);
      for (const [field, text] of Object.entries(item.byType?.[slug] ?? {})) {
        await setOverride(tx, 'education', id, typeId, overrideField('education', field), text);
      }
    }
  }

  // --- Certifications -----------------------------------------------------
  for (const item of profileSeed.certifications) {
    const id = await ensureKeyed(
      tx,
      'certifications',
      item.key,
      {
        key: item.key,
        name: item.name,
        issuer: item.issuer ?? '',
        year: item.year ?? '',
        sort: item.sort ?? 0,
        is_active: 1,
      },
      { updateColumns: ['name', 'issuer', 'year', 'sort', 'is_active'] }
    );
    const visible = new Set(item.visible ?? []);
    for (const [slug, typeId] of typeIds) {
      await insertVisibility(tx, 'certification', id, typeId, visible.has(slug) ? 1 : 0, item.sort ?? 0);
    }
  }

  // --- Affiliations -------------------------------------------------------
  for (const item of profileSeed.affiliations) {
    const id = await ensureKeyed(
      tx,
      'affiliations',
      item.key,
      { key: item.key, name: item.name, sort: item.sort ?? 0, is_active: 1 },
      { updateColumns: ['name', 'sort', 'is_active'] }
    );
    for (const [slug, typeId] of typeIds) {
      await insertVisibility(tx, 'affiliation', id, typeId, slug === 'full' ? 1 : 0, item.sort ?? 0);
    }
  }

  // --- Custom development line -------------------------------------------
  for (const item of profileSeed.customItems) {
    for (const [slug, typeId] of typeIds) {
      const targetSectionId = await sectionId(tx, typeId, item.sectionKey);
      if (!targetSectionId) continue;
      const key = `${item.key}/${slug}`;
      await ensureKeyed(
        tx,
        'custom_items',
        key,
        {
          key,
          section_id: targetSectionId,
          text: item.text,
          style: item.style ?? 'paragraph',
          sort: item.sort ?? 0,
          is_active: 1,
        },
        { updateColumns: ['text', 'style', 'sort', 'is_active'] }
      );
    }
  }

  // --- Skills -------------------------------------------------------------
  for (const [slug, sections] of Object.entries(skillsSeed.types)) {
    const typeId = typeIds.get(slug);
    if (!typeId) throw new Error(`Unknown resume type in skills: ${slug}`);
    for (const [sectionKey, groups] of Object.entries(sections)) {
      for (const [groupIndex, group] of groups.entries()) {
        const existing = await txGet(
          tx,
          'SELECT id FROM resume_skill_groups WHERE resume_type_id = ? AND section_key = ? AND title = ?',
          [typeId, sectionKey, group.title]
        );
        let groupId;
        if (existing) {
          groupId = existing.id;
          if (update) {
            await txRun(tx, 'UPDATE resume_skill_groups SET sort = ?, visible = 1 WHERE id = ?', [
              groupIndex * 10,
              groupId,
            ]);
            note('update', 'resume_skill_groups', `${slug}/${sectionKey}/${group.title}`);
          } else {
            note('skip', 'resume_skill_groups', `${slug}/${sectionKey}/${group.title}`);
          }
        } else {
          const result = await txRun(
            tx,
            'INSERT INTO resume_skill_groups (resume_type_id, section_key, title, sort, visible) VALUES (?, ?, ?, ?, 1)',
            [typeId, sectionKey, group.title, groupIndex * 10]
          );
          groupId = Number(result.lastInsertRowid);
          note('insert', 'resume_skill_groups', `${slug}/${sectionKey}/${group.title}`);
        }
        for (const [itemIndex, name] of group.items.entries()) {
          const skillKey = `${slugify(name)}`;
          const skillId = await ensureKeyed(
            tx,
            'resume_skill_items',
            skillKey,
            { key: skillKey, name, sort: itemIndex * 10 },
            { updateColumns: ['name', 'sort'] }
          );
          const link = await txGet(
            tx,
            'SELECT id FROM resume_skill_group_items WHERE group_id = ? AND skill_id = ?',
            [groupId, skillId]
          );
          if (link) {
            note('skip', 'resume_skill_group_items', `${group.title}/${name}`);
          } else {
            await txRun(tx, 'INSERT INTO resume_skill_group_items (group_id, skill_id, sort) VALUES (?, ?, ?)', [
              groupId,
              skillId,
              itemIndex * 10,
            ]);
            note('insert', 'resume_skill_group_items', `${group.title}/${name}`);
          }
        }
      }
    }
  }

  // --- Experiences, bullets, visibility, overrides ------------------------
  const experienceIds = new Map();
  for (const item of experienceSeed.experiences) {
    let experienceId = await findId(tx, 'experiences', item.key);
    if (experienceId) {
      await fillEmpty(tx, 'experiences', experienceId, {
        company_name: item.company,
        location: item.location,
        start_date: item.start,
        end_date: item.end,
        is_current: item.current ? 1 : 0,
        contract_note: item.contractNote ?? '',
      });
      const wantedCurrent = item.current ? 1 : 0;
      await txRun(tx, 'UPDATE experiences SET is_current = ? WHERE id = ? AND is_current <> ?', [
        wantedCurrent,
        experienceId,
        wantedCurrent,
      ]);
      if (item.websiteActive === false) {
        await txRun(tx, 'UPDATE experiences SET is_active = 0 WHERE id = ?', [experienceId]);
      }
      note('skip', 'experiences', item.key);
    } else {
      if (item.existing) throw new Error(`Expected existing experience row: ${item.key}`);
      const result = await txRun(
        tx,
        `INSERT INTO experiences
           (key, title, period, company, sort, company_name, location, start_date, end_date, is_current, contract_note, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.key,
          item.title,
          item.websitePeriod ?? '',
          `${item.company} | ${item.location}`,
          item.sort ?? 0,
          item.company,
          item.location,
          item.start,
          item.end,
          item.current ? 1 : 0,
          item.contractNote ?? '',
          item.websiteActive === false ? 0 : 1,
        ]
      );
      experienceId = Number(result.lastInsertRowid);
      note('insert', 'experiences', item.key);
    }
    experienceIds.set(item.key, experienceId);

    const visibleTypes = new Set(item.resumeVisible ?? ['ats', 'direct', 'full']);
    for (const [slug, typeId] of typeIds) {
      await insertVisibility(
        tx,
        'experience',
        experienceId,
        typeId,
        visibleTypes.has(slug) ? 1 : 0,
        item.resumeOrder?.[slug] ?? item.sort ?? 0
      );
      for (const [field, text] of Object.entries(item.overrides?.[slug] ?? {})) {
        await setOverride(tx, 'experience', experienceId, typeId, overrideField('experience', field), text);
      }
    }

    // ATS and Direct share one bullet set; Full has its own rewording.
    const bulletSets = [];
    if (item.bullets?.ats && (visibleTypes.has('ats') || visibleTypes.has('direct'))) {
      bulletSets.push({ variant: 'ats', visible: ['ats', 'direct'], bullets: item.bullets.ats });
    }
    if (item.bullets?.full && visibleTypes.has('full')) {
      bulletSets.push({ variant: 'full', visible: ['full'], bullets: item.bullets.full });
    }
    for (const set of bulletSets) {
      for (const [index, entry] of set.bullets.entries()) {
        const text = typeof entry === 'string' ? entry : entry.text;
        const style = typeof entry === 'string' ? 'bullet' : entry.style ?? 'bullet';
        const key = `${item.key}-${set.variant}-${String(index + 1).padStart(2, '0')}`;
        const bulletId = await ensureKeyed(
          tx,
          'experience_bullets',
          key,
          {
            key,
            experience_id: experienceId,
            text,
            style,
            sort: (index + 1) * 10,
            is_active: 1,
          },
          { updateColumns: ['text', 'style', 'sort', 'is_active'] }
        );
        for (const [slug, typeId] of typeIds) {
          await insertVisibility(
            tx,
            'experience_bullet',
            bulletId,
            typeId,
            set.visible.includes(slug) ? 1 : 0,
            (index + 1) * 10
          );
        }
      }
    }
  }

  // --- Enterprise projects and writeups ----------------------------------
  for (const [key, project] of Object.entries(projectsSeed.projects ?? {})) {
    await ensureKeyed(
      tx,
      'projects',
      key,
      {
        key,
        icon: project.icon,
        title: project.title,
        description: project.description,
        sort: project.sort ?? 0,
        is_active: project.isActive === false ? 0 : 1,
      },
      { updateColumns: ['icon', 'title', 'description', 'sort', 'is_active'] }
    );
  }

  for (const writeup of projectsSeed.writeups) {
    const projectId = await findId(tx, 'projects', writeup.projectKey);
    if (!projectId) throw new Error(`Unknown project for writeup ${writeup.key}: ${writeup.projectKey}`);
    const writeupId = await ensureKeyed(
      tx,
      'project_writeups',
      writeup.key,
      {
        key: writeup.key,
        project_id: projectId,
        title: writeup.title,
        tagline: writeup.tagline ?? '',
        summary: writeup.summary ?? '',
        capabilities: writeup.capabilities ?? '',
        domain_label: writeup.domainLabel ?? '',
        sort: writeup.sort ?? 0,
        is_active: 1,
      },
      {
        updateColumns: [
          'project_id',
          'title',
          'tagline',
          'summary',
          'capabilities',
          'domain_label',
          'sort',
          'is_active',
        ],
      }
    );
    await replaceTech(tx, 'project_writeup_tech', 'writeup_id', writeupId, writeup.tech ?? []);
    for (const [slug, typeId] of typeIds) {
      await insertVisibility(tx, 'project_writeup', writeupId, typeId, slug === 'full' ? 1 : 0, writeup.sort ?? 0);
    }
  }

  // --- Personal projects --------------------------------------------------
  for (const item of personalSeed.projects) {
    let projectId = await findId(tx, 'personal_projects', item.key);
    if (!projectId) {
      if (item.existing) throw new Error(`Expected existing personal project row: ${item.key}`);
      const create = item.create;
      const result = await txRun(
        tx,
        `INSERT INTO personal_projects (key, icon, title, description, sort, tagline, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          create.key,
          create.icon,
          create.title,
          create.description,
          create.sort ?? 0,
          item.tagline ?? '',
          create.isActive === false ? 0 : 1,
        ]
      );
      projectId = Number(result.lastInsertRowid);
      note('insert', 'personal_projects', item.key);
    } else {
      await fillEmpty(tx, 'personal_projects', projectId, { tagline: item.tagline ?? '' });
      note('skip', 'personal_projects', item.key);
    }

    const writeupId = await ensureKeyed(
      tx,
      'personal_project_writeups',
      item.key,
      {
        key: item.key,
        personal_project_id: projectId,
        title: item.title,
        short_text: item.shortText,
        tagline: item.tagline ?? '',
        summary: item.summary ?? '',
        sort: item.sort ?? 0,
        is_active: 1,
      },
      {
        updateColumns: ['personal_project_id', 'title', 'short_text', 'tagline', 'summary', 'sort', 'is_active'],
      }
    );
    await replaceTech(tx, 'personal_project_writeup_tech', 'writeup_id', writeupId, item.tech ?? []);

    for (const [index, text] of item.bullets.entries()) {
      const key = `${item.key}-bullet-${String(index + 1).padStart(2, '0')}`;
      await ensureKeyed(
        tx,
        'personal_project_bullets',
        key,
        {
          key,
          personal_project_id: projectId,
          text,
          sort: (index + 1) * 10,
          is_active: 1,
        },
        { updateColumns: ['text', 'sort', 'is_active'] }
      );
    }

    for (const [slug, typeId] of typeIds) {
      await insertVisibility(tx, 'personal_project', projectId, typeId, 1, item.sort ?? 0);
    }
    await ensureLink(tx, projectId, 'GitHub', 'fab fa-github', item.url, 0);
  }

  // --- Navigation ---------------------------------------------------------
  const resumeNav = await txGet(tx, "SELECT id FROM nav_links WHERE key = 'resume'");
  if (resumeNav) {
    note('skip', 'nav_links', 'resume');
  } else {
    await txRun(tx, 'UPDATE nav_links SET sort = sort + 1 WHERE sort >= 5');
    await txRun(tx, "INSERT INTO nav_links (key, label, sort) VALUES ('resume', 'Resume', 5)");
    note('insert', 'nav_links', 'resume');
  }

  if (apply) {
    await tx.commit();
  } else {
    await tx.rollback();
  }
} catch (error) {
  try {
    await tx.rollback();
  } catch {
    // The transaction may already be closed after a failed commit.
  }
  console.error('Import failed:', error.message);
  process.exit(1);
}

const mode = apply ? (update ? 'applied (with --update)' : 'applied') : 'dry run (rolled back)';
console.log(`\nResume content import: ${mode}`);
console.log(`  insert: ${inserted}  update: ${updated}  skip: ${skipped}`);
if (!apply) {
  console.log('  Nothing was written. Re-run with --apply to import.');
}
if (changes.length > 0 && !verbose) {
  const byTable = new Map();
  for (const change of changes) {
    if (change.action === 'skip') continue;
    byTable.set(change.table, (byTable.get(change.table) ?? 0) + 1);
  }
  for (const [table, count] of [...byTable].sort()) console.log(`  ${table}: ${count}`);
}
