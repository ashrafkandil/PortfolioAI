import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, DEFAULT_ENGINEERING_PHILOSOPHY, insertJourneyContent } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const source = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed-data.json'), 'utf8'));

// seed-data.json is the starting point, not a fixture re-applied on every run.
// The database is the source of truth once it exists: this script only fills an
// empty database (see the guard below) so routine runs never wipe live data.
// Pass --force to deliberately reset back to the JSON contents.
const force = process.argv.slice(2).some((arg) => arg === '--force' || arg === '-f');

// The .db file is the single source of truth. --force wipes it, so it requires
// explicit consent: set ALLOW_DB_WIPE=1 in the environment before running.
if (force && process.env.ALLOW_DB_WIPE !== '1') {
  console.error('Refusing to wipe portfolio.db. Set ALLOW_DB_WIPE=1 to override.');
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

// Serialize against other seed processes and external database writers while
// checking whether the tables this seed owns already contain data. Journey
// tables are populated by db.js for existing databases too, so they do not
// decide whether the portfolio content has already been seeded.
db.exec('BEGIN IMMEDIATE');
const hasSeedData = contentTables.some((table) => db.prepare(`SELECT 1 FROM ${table} LIMIT 1`).get());
if (hasSeedData && !force) {
  db.exec('ROLLBACK');
  console.log('portfolio.db already has data - leaving it untouched. (Run "npm run seed:force" to reset from seed-data.json.)');
  process.exit(0);
}

try {
  if (force) {
    for (const table of tables) db.exec(`DELETE FROM ${table};`);
  }

  db.prepare(
    `INSERT INTO profile (id, site_name, name, role, tagline, short_bio, image, avatar_image, email, phone, location, form_endpoint, contact_title, contact_intro, contact_form_title, contact_form_name_placeholder, contact_form_email_placeholder, contact_form_message_placeholder, contact_form_submit_text, contact_form_sending_text, contact_form_success_text, contact_form_error_text, contact_form_mailto_success, engineering_philosophy)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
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
    source.profile.contactIntro ?? "I'm always open to discussing new projects, creative ideas, or opportunities to be part of your vision.",
    source.profile.contactFormTitle ?? 'Send Me a Message',
    source.profile.contactFormNamePlaceholder ?? 'Your Name',
    source.profile.contactFormEmailPlaceholder ?? 'Your Email',
    source.profile.contactFormMessagePlaceholder ?? 'Your Message',
    source.profile.contactFormSubmitText ?? 'Send Message',
    source.profile.contactFormSendingText ?? 'Sending...',
    source.profile.contactFormSuccessText ?? 'Thank you, {name}! Your message has been sent.',
    source.profile.contactFormErrorText ?? 'Something went wrong. Please try again or email me directly.',
    source.profile.contactFormMailtoSuccess ?? 'Your email client should open with the message pre-filled.',
    source.profile.engineeringPhilosophy ?? DEFAULT_ENGINEERING_PHILOSOPHY
  );

  // Seed site_meta
  if (source.siteMeta) {
    db.prepare(
      `INSERT INTO site_meta (id, seo_title, seo_description, og_title, og_description, og_url, theme_color)
       VALUES (1, ?, ?, ?, ?, ?, ?)`
    ).run(
      source.siteMeta.seoTitle ?? '',
      source.siteMeta.seoDescription ?? '',
      source.siteMeta.ogTitle ?? '',
      source.siteMeta.ogDescription ?? '',
      source.siteMeta.ogUrl ?? '',
      source.siteMeta.themeColor ?? '#0a0a0a'
    );
  }

  // Seed nav_links
  if (source.navLinks) {
    const insertNav = db.prepare('INSERT INTO nav_links (key, label, sort) VALUES (?, ?, ?)');
    source.navLinks.forEach((link, i) => insertNav.run(link.key, link.label, i));
  }

  // Seed avatar_settings
  if (source.avatarSettings) {
    db.prepare(
      `INSERT INTO avatar_settings (id, image, welcome_message)
       VALUES (1, ?, ?)`
    ).run(
      source.avatarSettings.image ?? '',
      source.avatarSettings.welcomeMessage ?? ''
    );
  }

  // Seed pronunciations
  if (source.pronunciations) {
    const insertPron = db.prepare('INSERT INTO pronunciations (word, phonetic, sort) VALUES (?, ?, ?)');
    source.pronunciations.forEach((p, i) => insertPron.run(p.word, p.phonetic, i));
  }

  const insertSocial = db.prepare(
    'INSERT INTO social_links (platform, icon, url, sort, is_active) VALUES (?, ?, ?, ?, ?)'
  );
  // Links are shown unless the seed entry sets "active": false.
  source.social.forEach((s, i) => insertSocial.run(s.platform, s.icon, s.url, i, s.active === false ? 0 : 1));

  const insertBio = db.prepare('INSERT INTO about_bios (text, sort) VALUES (?, ?)');
  source.about.bio.forEach((t, i) => insertBio.run(t, i));

  const insertCategory = db.prepare('INSERT INTO skill_categories (title, sort) VALUES (?, ?)');
  const insertSkill = db.prepare('INSERT INTO skills (category_id, name, sort) VALUES (?, ?, ?)');
  source.about.skills.forEach((category, i) => {
    const { lastInsertRowid } = insertCategory.run(category.title, i);
    category.skills.forEach((name, j) => insertSkill.run(Number(lastInsertRowid), name, j));
  });

  const insertExp = db.prepare('INSERT INTO experiences (key, title, period, company, sort) VALUES (?, ?, ?, ?, ?)');
  const insertDuty = db.prepare('INSERT INTO experience_duties (experience_id, text, sort) VALUES (?, ?, ?)');
  const insertExpTech = db.prepare('INSERT INTO experience_tech (experience_id, name, sort) VALUES (?, ?, ?)');
  // Remember each row's generated id so the many-to-many links can be resolved
  // from the seed file's stable keys instead of hard-coded numbers.
  const experienceIds = new Map();
  source.experience.forEach((item, i) => {
    const { lastInsertRowid } = insertExp.run(item.id, item.title, item.period, item.company, i);
    const id = Number(lastInsertRowid);
    experienceIds.set(item.id, id);
    item.duties.forEach((duty, j) => insertDuty.run(id, duty, j));
    item.tech.forEach((tech, j) => insertExpTech.run(id, tech, j));
  });

  const insertProject = db.prepare(
    'INSERT INTO projects (key, icon, title, description, sort, is_active) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertFeature = db.prepare('INSERT INTO project_features (project_id, text, sort) VALUES (?, ?, ?)');
  const insertProjectTech = db.prepare('INSERT INTO project_tech (project_id, name, sort) VALUES (?, ?, ?)');
  const insertProjectLink = db.prepare(
    'INSERT INTO project_links (project_id, label, icon, url, sort) VALUES (?, ?, ?, ?, ?)'
  );
  const projectIds = new Map();
  source.projects.forEach((project, i) => {
    // isActive defaults to 1 so entries written before the flag existed stay visible.
    const { lastInsertRowid } = insertProject.run(
      project.id,
      project.icon,
      project.title,
      project.description,
      i,
      project.isActive ?? 1
    );
    const id = Number(lastInsertRowid);
    projectIds.set(project.id, id);
    project.features.forEach((feature, j) => insertFeature.run(id, feature, j));
    project.tech.forEach((tech, j) => insertProjectTech.run(id, tech, j));
    project.links.forEach((link, j) => insertProjectLink.run(id, link.label, link.icon, link.url, j));
  });

  // Many-to-many link between projects and the experiences they were part of.
  const insertExperienceProject = db.prepare(
    'INSERT OR IGNORE INTO experience_projects (experience_id, project_id) VALUES (?, ?)'
  );
  (source.experienceProjects ?? []).forEach(({ experience, projects }) => {
    const experienceId = experienceIds.get(experience);
    if (!experienceId) throw new Error(`Unknown experience key in experienceProjects: ${experience}`);
    projects.forEach((projectKey) => {
      const projectId = projectIds.get(projectKey);
      if (!projectId) throw new Error(`Unknown project key in experienceProjects: ${projectKey}`);
      insertExperienceProject.run(experienceId, projectId);
    });
  });

  const insertPersonalProject = db.prepare(
    'INSERT INTO personal_projects (key, icon, title, description, sort, is_active) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertPersonalFeature = db.prepare(
    'INSERT INTO personal_project_features (project_id, text, sort) VALUES (?, ?, ?)'
  );
  const insertPersonalTech = db.prepare('INSERT INTO personal_project_tech (project_id, name, sort) VALUES (?, ?, ?)');
  const insertPersonalLink = db.prepare(
    'INSERT INTO personal_project_links (project_id, label, icon, url, sort) VALUES (?, ?, ?, ?, ?)'
  );
  source.personalProjects.forEach((project, i) => {
    const { lastInsertRowid } = insertPersonalProject.run(
      project.id,
      project.icon,
      project.title,
      project.description,
      i,
      project.isActive ?? 1
    );
    const id = Number(lastInsertRowid);
    project.features.forEach((feature, j) => insertPersonalFeature.run(id, feature, j));
    project.tech.forEach((tech, j) => insertPersonalTech.run(id, tech, j));
    project.links.forEach((link, j) => insertPersonalLink.run(id, link.label, link.icon, link.url, j));
  });

  // Journey copy lives in its own tables and is fetched by /journey/ on open.
  if (source.journey) {
    for (const table of journeyTables) db.exec(`DELETE FROM ${table};`);
    insertJourneyContent(source.journey);
  }

  db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}

const linkCount = (source.experienceProjects ?? []).reduce((total, entry) => total + entry.projects.length, 0);

console.log(
  `${force ? 'Reset' : 'Seeded'} portfolio.db: ${source.social.length} social links, ${source.experience.length} experiences, ${source.projects.length} projects, ${source.personalProjects.length} personal projects, ${linkCount} experience-project links.`
);
