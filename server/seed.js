import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, DEFAULT_ENGINEERING_PHILOSOPHY, journeyInsertStatements } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const source = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed-data.json'), 'utf8'));

// seed-data.json is the starting point, not a fixture re-applied on every run.
// The database is the source of truth once it exists: this script only fills an
// empty database (see the guard below) so routine runs never wipe live data.
// Pass --force to deliberately reset back to the JSON contents.
const force = process.argv.slice(2).some((arg) => arg === '--force' || arg === '-f');

// The database is the single source of truth. --force wipes it, so it requires
// explicit consent: set ALLOW_DB_WIPE=1 in the environment before running.
if (force && process.env.ALLOW_DB_WIPE !== '1') {
  console.error('Refusing to wipe the database. Set ALLOW_DB_WIPE=1 to override.');
  process.exit(1);
}

// Tables ordered child-first so a --force reset respects foreign keys.
const journeyTables = ['journey_chapters', 'journey_copy', 'journey_settings'];
const contentTables = [
  'experience_projects',
  'project_links',
  'project_tech',
  'project_features',
  'projects',
  'personal_project_links',
  'personal_project_tech',
  'personal_project_features',
  'personal_projects',
  'experience_tech',
  'experience_duties',
  'experiences',
  'skills',
  'skill_categories',
  'about_bios',
  'social_links',
  'nav_links',
  'pronunciations',
  'avatar_settings',
  'site_meta',
  'profile',
];
const tables = [...journeyTables, ...contentTables];

const tx = await db.transaction('write');
const run = (sql, args = []) => tx.execute({ sql, args });
const first = async (sql, args = []) => (await run(sql, args)).rows[0] ?? null;

try {
  // Serialize against other seed processes and external database writers while
  // checking whether the tables this seed owns already contain data. Journey
  // tables are populated by db.js for existing databases too, so they do not
  // decide whether the portfolio content has already been seeded.
  let hasSeedData = false;
  for (const table of contentTables) {
    if (await first(`SELECT 1 AS found FROM ${table} LIMIT 1`)) {
      hasSeedData = true;
      break;
    }
  }
  if (hasSeedData && !force) {
    await tx.rollback();
    console.log(
      'portfolio.db already has data - leaving it untouched. (Run "npm run seed:force" to reset from seed-data.json.)'
    );
    process.exit(0);
  }

  if (force) {
    for (const table of tables) await run(`DELETE FROM ${table};`);
  }

  await run(
    `INSERT INTO profile (id, site_name, name, role, tagline, short_bio, image, avatar_image, email, phone, location, form_endpoint, contact_title, contact_intro, contact_form_title, contact_form_name_placeholder, contact_form_email_placeholder, contact_form_message_placeholder, contact_form_submit_text, contact_form_sending_text, contact_form_success_text, contact_form_error_text, contact_form_mailto_success, engineering_philosophy)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      source.profile.siteName ?? 'Portfolio',
      source.profile.name,
      source.profile.role,
      source.profile.tagline ?? '',
      source.profile.shortBio ?? '',
      source.profile.image ?? '',
      source.profile.avatarImage ?? '',
      source.profile.email ?? '',
      source.profile.phone ?? '',
      source.profile.location ?? '',
      source.formEndpoint ?? '',
      source.profile.contactTitle ?? 'Get In Touch',
      source.profile.contactIntro ??
        "I'm always open to discussing new projects, creative ideas, or opportunities to be part of your vision.",
      source.profile.contactFormTitle ?? 'Send Me a Message',
      source.profile.contactFormNamePlaceholder ?? 'Your Name',
      source.profile.contactFormEmailPlaceholder ?? 'Your Email',
      source.profile.contactFormMessagePlaceholder ?? 'Your Message',
      source.profile.contactFormSubmitText ?? 'Send Message',
      source.profile.contactFormSendingText ?? 'Sending...',
      source.profile.contactFormSuccessText ?? 'Thank you, {name}! Your message has been sent.',
      source.profile.contactFormErrorText ?? 'Something went wrong. Please try again or email me directly.',
      source.profile.contactFormMailtoSuccess ?? 'Your email client should open with the message pre-filled.',
      source.profile.engineeringPhilosophy ?? DEFAULT_ENGINEERING_PHILOSOPHY,
    ]
  );

  // Seed site_meta
  if (source.siteMeta) {
    await run(
      `INSERT INTO site_meta (id, seo_title, seo_description, og_title, og_description, og_url, theme_color)
       VALUES (1, ?, ?, ?, ?, ?, ?)`,
      [
        source.siteMeta.seoTitle ?? '',
        source.siteMeta.seoDescription ?? '',
        source.siteMeta.ogTitle ?? '',
        source.siteMeta.ogDescription ?? '',
        source.siteMeta.ogUrl ?? '',
        source.siteMeta.themeColor ?? '#0a0a0a',
      ]
    );
  }

  // Seed nav_links
  if (source.navLinks) {
    for (const [index, link] of source.navLinks.entries()) {
      await run('INSERT INTO nav_links (key, label, sort) VALUES (?, ?, ?)', [link.key, link.label, index]);
    }
  }

  // Seed avatar_settings
  if (source.avatarSettings) {
    await run('INSERT INTO avatar_settings (id, image, welcome_message) VALUES (1, ?, ?)', [
      source.avatarSettings.image ?? '',
      source.avatarSettings.welcomeMessage ?? '',
    ]);
  }

  // Seed pronunciations
  if (source.pronunciations) {
    for (const [index, entry] of source.pronunciations.entries()) {
      await run('INSERT INTO pronunciations (word, phonetic, sort) VALUES (?, ?, ?)', [
        entry.word,
        entry.phonetic,
        index,
      ]);
    }
  }

  // Links are shown unless the seed entry sets "active": false.
  for (const [index, link] of source.social.entries()) {
    await run('INSERT INTO social_links (platform, icon, url, sort, is_active) VALUES (?, ?, ?, ?, ?)', [
      link.platform,
      link.icon,
      link.url,
      index,
      link.active === false ? 0 : 1,
    ]);
  }

  for (const [index, text] of source.about.bio.entries()) {
    await run('INSERT INTO about_bios (text, sort) VALUES (?, ?)', [text, index]);
  }

  for (const [index, category] of source.about.skills.entries()) {
    const { lastInsertRowid } = await run('INSERT INTO skill_categories (title, sort) VALUES (?, ?)', [
      category.title,
      index,
    ]);
    const categoryId = Number(lastInsertRowid);
    for (const [skillIndex, name] of category.skills.entries()) {
      await run('INSERT INTO skills (category_id, name, sort) VALUES (?, ?, ?)', [categoryId, name, skillIndex]);
    }
  }

  // Remember each row's generated id so the many-to-many links can be resolved
  // from the seed file's stable keys instead of hard-coded numbers.
  const experienceIds = new Map();
  for (const [index, item] of source.experience.entries()) {
    const { lastInsertRowid } = await run(
      'INSERT INTO experiences (key, title, period, company, sort) VALUES (?, ?, ?, ?, ?)',
      [item.id, item.title, item.period, item.company, index]
    );
    const id = Number(lastInsertRowid);
    experienceIds.set(item.id, id);
    for (const [dutyIndex, duty] of item.duties.entries()) {
      await run('INSERT INTO experience_duties (experience_id, text, sort) VALUES (?, ?, ?)', [id, duty, dutyIndex]);
    }
    for (const [techIndex, tech] of item.tech.entries()) {
      await run('INSERT INTO experience_tech (experience_id, name, sort) VALUES (?, ?, ?)', [id, tech, techIndex]);
    }
  }

  const projectIds = new Map();
  for (const [index, project] of source.projects.entries()) {
    // isActive defaults to 1 so entries written before the flag existed stay visible.
    const { lastInsertRowid } = await run(
      'INSERT INTO projects (key, icon, title, description, sort, is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [project.id, project.icon, project.title, project.description, index, project.isActive ?? 1]
    );
    const id = Number(lastInsertRowid);
    projectIds.set(project.id, id);
    for (const [featureIndex, feature] of project.features.entries()) {
      await run('INSERT INTO project_features (project_id, text, sort) VALUES (?, ?, ?)', [
        id,
        feature,
        featureIndex,
      ]);
    }
    for (const [techIndex, tech] of project.tech.entries()) {
      await run('INSERT INTO project_tech (project_id, name, sort) VALUES (?, ?, ?)', [id, tech, techIndex]);
    }
    for (const [linkIndex, link] of project.links.entries()) {
      await run('INSERT INTO project_links (project_id, label, icon, url, sort) VALUES (?, ?, ?, ?, ?)', [
        id,
        link.label,
        link.icon,
        link.url,
        linkIndex,
      ]);
    }
  }

  // Many-to-many link between projects and the experiences they were part of.
  for (const { experience, projects } of source.experienceProjects ?? []) {
    const experienceId = experienceIds.get(experience);
    if (!experienceId) throw new Error(`Unknown experience key in experienceProjects: ${experience}`);
    for (const projectKey of projects) {
      const projectId = projectIds.get(projectKey);
      if (!projectId) throw new Error(`Unknown project key in experienceProjects: ${projectKey}`);
      await run('INSERT OR IGNORE INTO experience_projects (experience_id, project_id) VALUES (?, ?)', [
        experienceId,
        projectId,
      ]);
    }
  }

  for (const [index, project] of source.personalProjects.entries()) {
    const { lastInsertRowid } = await run(
      'INSERT INTO personal_projects (key, icon, title, description, sort, is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [project.id, project.icon, project.title, project.description, index, project.isActive ?? 1]
    );
    const id = Number(lastInsertRowid);
    for (const [featureIndex, feature] of project.features.entries()) {
      await run('INSERT INTO personal_project_features (project_id, text, sort) VALUES (?, ?, ?)', [
        id,
        feature,
        featureIndex,
      ]);
    }
    for (const [techIndex, tech] of project.tech.entries()) {
      await run('INSERT INTO personal_project_tech (project_id, name, sort) VALUES (?, ?, ?)', [id, tech, techIndex]);
    }
    for (const [linkIndex, link] of project.links.entries()) {
      await run('INSERT INTO personal_project_links (project_id, label, icon, url, sort) VALUES (?, ?, ?, ?, ?)', [
        id,
        link.label,
        link.icon,
        link.url,
        linkIndex,
      ]);
    }
  }

  // Journey copy lives in its own tables and is fetched by /journey/ on open.
  if (source.journey) {
    for (const table of journeyTables) await run(`DELETE FROM ${table};`);
    const statements = journeyInsertStatements(source.journey);
    if (statements.length > 0) await tx.batch(statements);
  }

  await tx.commit();
} catch (error) {
  try {
    await tx.rollback();
  } catch {
    // The transaction may already be closed after a failed commit.
  }
  throw error;
}

const linkCount = (source.experienceProjects ?? []).reduce((total, entry) => total + entry.projects.length, 0);

console.log(
  `${force ? 'Reset' : 'Seeded'} portfolio.db: ${source.social.length} social links, ${source.experience.length} experiences, ${source.projects.length} projects, ${source.personalProjects.length} personal projects, ${linkCount} experience-project links.`
);
