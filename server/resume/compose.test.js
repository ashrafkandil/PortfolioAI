/**
 * Composition tests: shared tables + overrides/visibility -> ResumeDocument.
 *
 * These run against a real database built by the seed + import scripts, so they
 * prove the whole read path rather than a mock of it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createResumeTestDb } from './test-db.mjs';

let composeResume;
let listResumeTypes;
let getSiteData;
let execute;
let get;
let cleanup = () => {};

beforeAll(async () => {
  const fixture = createResumeTestDb();
  cleanup = fixture.cleanup;
  // Must be set before db.js is imported: the module resolves the file once.
  process.env.DB_PATH = fixture.dbPath;
  ({ execute, get, getSiteData } = await import('../db.js'));
  ({ composeResume, listResumeTypes } = await import('./compose.js'));
});

afterAll(() => cleanup());

async function experienceItems(typeSlug) {
  const resume = await composeResume(typeSlug);
  return resume.sections.find((section) => section.kind === 'experience').items;
}

async function personalItems(typeSlug) {
  const resume = await composeResume(typeSlug);
  return resume.sections.find((section) => section.kind === 'personal_projects').items;
}

describe('listResumeTypes', () => {
  it('lists the three active resume types in nav order', async () => {
    expect((await listResumeTypes()).map((type) => type.slug)).toEqual(['ats', 'full', 'direct']);
  });

  it('exposes metadata only - no profile facts leak into the list', async () => {
    for (const type of await listResumeTypes()) {
      expect(Object.keys(type).sort()).toEqual(['description', 'fileStem', 'label', 'slug', 'template']);
      expect(JSON.stringify(type)).not.toMatch(/@|phone|416|gmail/i);
    }
  });
});

describe('composeResume', () => {
  it('returns null for an unknown or inactive slug', async () => {
    expect(await composeResume('nope')).toBeNull();
  });

  it('composes the profile from the shared profile row', async () => {
    const ats = await composeResume('ats');
    expect(ats.profile.name).toBe('Ashraf Kandil');
    expect(ats.profile.title).toBe('Lead Software Engineer | AI Engineer');
    expect(ats.profile.links.some((link) => /github\.com/i.test(link.url))).toBe(true);
  });

  it('applies per-type overrides on top of shared copy', async () => {
    // The seed normalizes the SunGard title for all three types.
    for (const slug of ['ats', 'full', 'direct']) {
      const sungard = (await experienceItems(slug)).find((item) => /SunGard/i.test(item.company));
      expect(sungard?.title).toBe('Senior Software Developer / Lead Developer');
    }
  });

  it('keeps ATS and Full bullets editorially distinct', async () => {
    const atsBullet = (await experienceItems('ats'))[0].bullets[0].text;
    const fullBullet = (await experienceItems('full'))[0].bullets[0].text;
    expect(atsBullet).not.toBe(fullBullet);
    // Both wordings are real content, not placeholders.
    expect(atsBullet.length).toBeGreaterThan(40);
    expect(fullBullet.length).toBeGreaterThan(40);
  });

  it('keeps resume-only rows out of the website queries', async () => {
    // crazycakes-android exists for the resume only: is_active = 0 for the site.
    expect((await personalItems('full')).map((item) => item.key)).toContain('crazycakes-android');
    expect((await getSiteData()).personalProjects.map((project) => project.id)).not.toContain(
      'crazycakes-android'
    );
  });

  it('orders experience per type instead of sharing one order', async () => {
    for (const slug of ['ats', 'full', 'direct']) {
      const sorts = (await experienceItems(slug)).map((item) => item.sort);
      const sorted = [...sorts].sort((a, b) => a - b);
      expect(sorts).toEqual(sorted);
    }
    // The resume-only senior Citi row is part of the story.
    const companies = (await experienceItems('full')).map((item) => item.company);
    expect(companies.filter((company) => /Citi/i.test(company)).length).toBeGreaterThanOrEqual(1);
  });

  it('rejects override fields outside the whitelist', async () => {
    const typeId = (await get('SELECT id FROM resume_types WHERE slug = ?', ['ats'])).id;
    const experienceId = (await get('SELECT id FROM experiences LIMIT 1')).id;
    await execute(
      "INSERT INTO resume_overrides (entity_kind, entity_id, resume_type_id, field, text) VALUES ('experience', ?, ?, 'salary', '1,000,000')",
      [experienceId, typeId]
    );
    await expect(composeResume('ats')).rejects.toThrow(/not allowed/);
    await execute('DELETE FROM resume_overrides WHERE field = ?', ['salary']);
    await expect(composeResume('ats')).resolves.not.toBeNull();
  });

  it('reflects database edits on the next compose with no restart', async () => {
    const before = (await composeResume('direct')).profile.summary;
    const edited = `${before} (edited)`;
    // Inserting an override row is exactly how an editor would change the copy.
    await execute(
      "INSERT INTO resume_overrides (entity_kind, entity_id, resume_type_id, field, text) VALUES ('profile', 1, (SELECT id FROM resume_types WHERE slug = 'direct'), 'professional_summary', ?)",
      [edited]
    );
    expect((await composeResume('direct')).profile.summary).toBe(edited);
    // The shared copy keeps serving the other types untouched.
    expect((await composeResume('ats')).profile.summary).toBe(before);
    await execute(
      "DELETE FROM resume_overrides WHERE entity_kind = 'profile' AND field = 'professional_summary'"
    );
    expect((await composeResume('direct')).profile.summary).toBe(before);
  });
});
