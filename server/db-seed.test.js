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
  it('adds the philosophy quote to legacy profiles and preserves later database edits', () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolioai-philosophy-test-'));
    const env = { ...process.env, DB_PATH: path.join(tempDir, 'portfolio.db') };
    const run = (args) => execFileSync(process.execPath, args, {
      cwd: repositoryRoot,
      env,
      encoding: 'utf8',
    });
    const script = (code) => run(['--input-type=module', '-e', code]);
    const readProfile = () => JSON.parse(script(
      "import { getSiteData } from './server/db.js'; console.log(JSON.stringify(getSiteData().profile));"
    ));
    run(['server/seed.js']);

    // Recreate the pre-feature schema with an existing, edited profile.
    script("import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync(process.env.DB_PATH); db.exec('ALTER TABLE profile DROP COLUMN engineering_philosophy'); db.prepare('UPDATE profile SET name = ? WHERE id = 1').run('Existing Profile'); db.close();");
    const migrated = readProfile();
    expect(migrated.name).toBe('Existing Profile');
    expect(migrated.engineeringPhilosophy).toBe('AI engineering is software engineering with powerful existing tools—used to build reliable products that turn intelligence into real-world value.');

    script("import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync(process.env.DB_PATH); db.prepare('UPDATE profile SET engineering_philosophy = ? WHERE id = 1').run('Build dependable products, then keep improving them.'); db.close();");
    expect(run(['server/seed.js'])).toContain('leaving it untouched');
    expect(readProfile().engineeringPhilosophy).toBe('Build dependable products, then keep improving them.');
    expect(readProfile().name).toBe('Existing Profile');

    script("import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync(process.env.DB_PATH); db.prepare('UPDATE profile SET engineering_philosophy = ? WHERE id = 1').run(''); db.close();");
    expect(readProfile().engineeringPhilosophy).toBe('');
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
        "import { getSiteData } from './server/db.js'; console.log(JSON.stringify(getSiteData().projects[1]));",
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
        "import { getSiteData } from './server/db.js'; console.log(getSiteData().profile.name);",
      ]).trim()
    ).toBe('External IDE Edit');
  });
});
