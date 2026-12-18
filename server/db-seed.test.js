import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const repositoryRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let tempDir;

afterEach(() => {
  if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
  tempDir = undefined;
});

describe('database seeding', () => {
  it('adds the philosophy quote to legacy profiles and preserves later database edits', async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolioai-philosophy-test-'));
    const env = { ...process.env, DB_PATH: path.join(tempDir, 'portfolio.db') };
    const run = (args) => execFileSync(process.execPath, args, {
      cwd: repositoryRoot,
      env,
      encoding: 'utf8',
    });
    const script = (code) => run(['--input-type=module', '-e', code]);
    const readProfile = async () => JSON.parse(script(
      "import { getSiteData } from './server/db.js'; console.log(JSON.stringify((await getSiteData()).profile));"
    ));
    run(['server/seed.js']);

    // Recreate the pre-feature schema with an existing, edited profile.
    script("import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync(process.env.DB_PATH); db.exec('ALTER TABLE profile DROP COLUMN engineering_philosophy'); db.prepare('UPDATE profile SET name = ? WHERE id = 1').run('Existing Profile'); db.close();");
    const migrated = await readProfile();
    expect(migrated.name).toBe('Existing Profile');
    expect(migrated.engineeringPhilosophy).toBe('AI engineering is software engineering with powerful existing tools—used to build reliable products that turn intelligence into real-world value.');

    script("import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync(process.env.DB_PATH); db.prepare('UPDATE profile SET engineering_philosophy = ? WHERE id = 1').run('Build dependable products, then keep improving them.'); db.close();");
    expect(run(['server/seed.js'])).toContain('leaving it untouched');
    expect((await readProfile()).engineeringPhilosophy).toBe('Build dependable products, then keep improving them.');
    expect((await readProfile()).name).toBe('Existing Profile');

    script("import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync(process.env.DB_PATH); db.prepare('UPDATE profile SET engineering_philosophy = ? WHERE id = 1').run(''); db.close();");
    expect((await readProfile()).engineeringPhilosophy).toBe('');
  });

  it('seeds EIM/FASAT second and preserves external SQLite edits', () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolioai-seed-test-'));
    const env = { ...process.env, DB_PATH: path.join(tempDir, 'portfolio.db') };
    const run = (args) =>
      execFileSync(process.execPath, args, {
        cwd: repositoryRoot,
        env,
        encoding: 'utf8',
      });

    expect(run(['--env-file-if-exists=.env', 'server/seed.js'])).toContain('Seeded portfolio.db');

    const project = JSON.parse(
      run([
        '--input-type=module',
        '-e',
        "import { getSiteData } from './server/db.js'; console.log(JSON.stringify((await getSiteData()).projects[1]));",
      ])
    );
    expect(project.id).toBe('eim-fasat');
    expect(project.title).toContain('EIM/FASAT');
    expect(project.features.length).toBeGreaterThan(0);
    expect(project.tech).toContain('C#');
    expect(project.experiences.map(({ id }) => id)).toContain('sungard');
    expect(project.links).toEqual([]);

    run([
      '--input-type=module',
      '-e',
      "import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync(process.env.DB_PATH); db.prepare('UPDATE profile SET name = ? WHERE id = 1').run('External IDE Edit'); db.close();",
    ]);
    expect(run(['--env-file-if-exists=.env', 'server/seed.js'])).toContain('leaving it untouched');
    expect(
      run([
        '--input-type=module',
        '-e',
        "import { getSiteData } from './server/db.js'; console.log((await getSiteData()).profile.name);",
      ]).trim()
    ).toBe('External IDE Edit');
  });

  it('seeds journey tables, backfills older databases and preserves database edits', () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolioai-journey-test-'));
    const env = { ...process.env, DB_PATH: path.join(tempDir, 'portfolio.db') };
    const run = (args) =>
      execFileSync(process.execPath, args, {
        cwd: repositoryRoot,
        env,
        encoding: 'utf8',
      });
    const script = (code) => run(['--input-type=module', '-e', code]);
    const readJourney = () =>
      JSON.parse(
        script(
          "import { getJourneyData } from './server/db.js'; console.log(JSON.stringify(await getJourneyData()));"
        )
      );

    expect(run(['server/seed.js'])).toContain('Seeded portfolio.db');
    const seeded = readJourney();
    expect(seeded.chapters).toHaveLength(7);
    expect(seeded.chapters[5].development).toBe(true);
    expect(seeded.copy['opening.playLabel']).toBe('▶ PLAY FILM');

    // Simulate a database created before the journey tables existed.
    script(
      "import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync(process.env.DB_PATH); db.exec('DROP TABLE journey_chapters; DROP TABLE journey_copy; DROP TABLE journey_settings;'); db.close();"
    );
    expect(readJourney().chapters).toHaveLength(7);

    script(
      "import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync(process.env.DB_PATH); db.prepare(\"UPDATE journey_copy SET text = ? WHERE key = 'opening.playLabel'\").run('▶ WATCH THE FILM'); db.close();"
    );
    expect(run(['server/seed.js'])).toContain('leaving it untouched');
    expect(readJourney().copy['opening.playLabel']).toBe('▶ WATCH THE FILM');
  });
});
