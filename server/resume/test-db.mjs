/**
 * Test fixture: a throwaway database with the full resume content.
 *
 * Spawning the real seed + import scripts (rather than hand-inserting rows)
 * keeps the tests honest: they exercise exactly the data path production uses,
 * against a fresh file instead of whatever sits in server/data/portfolio.db.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * Create a temporary database seeded with the website baseline plus the resume
 * content. Returns `{ dbPath, cleanup }`; set `process.env.DB_PATH` to `dbPath`
 * *before* importing `server/db.js` or anything that imports it.
 */
export function createResumeTestDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-resume-test-'));
  const dbPath = path.join(dir, 'resume-test.db');
  // ALLOW_DB_WIPE consents to `seed.js --force`; the wipe targets the temp file
  // only, because DB_PATH points there.
  const env = { ...process.env, DB_PATH: dbPath, ALLOW_DB_WIPE: '1' };

  for (const args of [
    ['server/seed.js', '--force'],
    ['scripts/import-resume-content.mjs', '--apply'],
  ]) {
    const result = spawnSync(process.execPath, args, { env, cwd: projectRoot, encoding: 'utf8' });
    if (result.status !== 0) {
      throw new Error(
        `Test fixture step failed (node ${args.join(' ')}):\n${result.stdout}\n${result.stderr}`
      );
    }
  }

  return {
    dbPath,
    cleanup() {
      for (const suffix of ['-wal', '-shm', '']) {
        try {
          fs.rmSync(dbPath + suffix, { force: true });
        } catch {
          // Windows can hold the WAL open briefly; the temp dir is removed below.
        }
      }
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {
        // Same: the OS temp cleaner will collect it eventually.
      }
    },
  };
}
