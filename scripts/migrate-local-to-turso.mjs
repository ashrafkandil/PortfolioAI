#!/usr/bin/env node
/**
 * Copy the local SQLite source of truth into the configured Turso database.
 *
 * Usage:
 *   node --env-file=.env scripts/migrate-local-to-turso.mjs [--source <path>] [--dry-run]
 *
 * The target is resolved exactly like server/db.js: TURSO_DATABASE_URL and
 * TURSO_AUTH_TOKEN from the environment. The local database is opened read-only.
 * The target schema is initialized by db.js first, then every table is copied
 * parent-first and verified by row count. The script refuses to overwrite rows
 * already present in the target, so re-running it is safe.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const sourceIndex = args.indexOf('--source');
const sourcePath = path.resolve(
  sourceIndex >= 0 && args[sourceIndex + 1]
    ? args[sourceIndex + 1]
    : process.env.DB_PATH || path.join(root, 'server', 'data', 'portfolio.db')
);

if (!fs.existsSync(sourcePath)) {
  console.error(`Local database not found: ${sourcePath}`);
  process.exit(1);
}

if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) {
  console.error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN first (for example: node --env-file=.env ...).');
  process.exit(1);
}

// db.js initializes the target schema (and rejects local DB_PATH overriding the
// remote target, so keep DB_PATH out of this process).
delete process.env.DB_PATH;
const { db, all, get, batchWrite, databaseLocation } = await import('../server/db.js');

const source = new DatabaseSync(sourcePath, { readOnly: true });
const quote = (identifier) => `"${String(identifier).replace(/"/g, '""')}"`;

const sourceTables = source
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all()
  .map((row) => row.name);

// Parent-first order derived from the source's foreign keys.
function orderTables(tables) {
  const tableSet = new Set(tables);
  const ordered = [];
  const visiting = new Set();
  const visited = new Set();

  const visit = (table) => {
    if (visited.has(table)) return;
    if (visiting.has(table)) return; // cycle: leave SQLite to enforce at insert time
    visiting.add(table);
    const parents = source
      .prepare(`PRAGMA foreign_key_list(${quote(table)})`)
      .all()
      .map((row) => row.table)
      .filter((parent) => parent !== table && tableSet.has(parent));
    for (const parent of parents) visit(parent);
    visiting.delete(table);
    visited.add(table);
    ordered.push(table);
  };

  for (const table of tables) visit(table);
  return ordered;
}

const targetTables = new Set(
  (await all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"))
    .map((row) => row.name)
);
const orderedTables = orderTables(sourceTables);
const tables = orderedTables.filter((table) => targetTables.has(table));
const skippedTableNames = orderedTables.filter((table) => !targetTables.has(table));
for (const table of skippedTableNames) {
  const count = source.prepare(`SELECT COUNT(*) AS count FROM ${quote(table)}`).get().count;
  console.log(`Skipping legacy table not in the current schema: ${table} (${count} row(s))`);
}

const summary = [];
let totalRows = 0;

for (const table of tables) {
  const columns = source
    .prepare(`PRAGMA table_info(${quote(table)})`)
    .all()
    .map((row) => row.name);
  const rows = source.prepare(`SELECT * FROM ${quote(table)}`).all();
  if (rows.length > 0) {
    const existing = await get(`SELECT COUNT(*) AS count FROM ${quote(table)}`);
    if (Number(existing?.count ?? 0) > 0) {
      console.error(
        `Refusing to copy ${table}: target already has ${existing.count} row(s). ` +
          'Empty the target tables first if you really want to replace them.'
      );
      process.exit(1);
    }
  }

  if (!dryRun && rows.length > 0) {
    const columnList = columns.map(quote).join(', ');
    const placeholders = columns.map(() => '?').join(', ');
    const sql = `INSERT INTO ${quote(table)} (${columnList}) VALUES (${placeholders})`;
    const statements = rows.map((row) => ({
      sql,
      args: columns.map((column) => row[column] ?? null),
    }));
    for (let offset = 0; offset < statements.length; offset += 100) {
      await batchWrite(statements.slice(offset, offset + 100));
    }
  }

  const expected = rows.length;
  const actual = dryRun
    ? expected
    : Number((await get(`SELECT COUNT(*) AS count FROM ${quote(table)}`))?.count ?? 0);
  if (actual !== expected) {
    console.error(`Row count mismatch for ${table}: source ${expected}, target ${actual}`);
    process.exit(1);
  }
  totalRows += expected;
  if (expected > 0) summary.push(`${table}: ${expected}`);
}

console.log(`${dryRun ? '[dry run] ' : ''}Copied ${totalRows} rows across ${summary.length} tables`);
console.log(`Source: ${sourcePath}`);
console.log(`Target: ${databaseLocation}`);
for (const line of summary) console.log(`  ${line}`);

source.close();
db.close();
