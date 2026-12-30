import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@libsql/client/web';

const root = path.resolve(import.meta.dirname, '..');
const source = JSON.parse(fs.readFileSync(path.join(root, 'server', 'seed-data.json'), 'utf8'));
const journey = source.journey;
const settings = journey.settings ?? {};

function statements() {
  const out = [];
  out.push({
    sql: `DELETE FROM journey_settings WHERE id = 1`,
    args: [],
  });
  out.push({
    sql: `INSERT INTO journey_settings (id, title, description, og_title, og_description, theme_color, duration_seconds) VALUES (1, ?, ?, ?, ?, ?, ?)`,
    args: [settings.title ?? '', settings.description ?? '', settings.ogTitle ?? '', settings.ogDescription ?? '', settings.themeColor ?? '', settings.durationSeconds ?? 0],
  });
  out.push({ sql: 'DELETE FROM journey_copy', args: [] });
  for (const [key, value] of Object.entries(journey.copy ?? {})) {
    out.push({ sql: 'INSERT INTO journey_copy (key, text) VALUES (?, ?)', args: [key, String(value)] });
  }
  out.push({ sql: 'DELETE FROM journey_chapters', args: [] });
  (journey.chapters ?? []).forEach((chapter, index) => {
    out.push({
      sql: `INSERT INTO journey_chapters (start_seconds, name, timeline_label, description, keywords, link_href, link_label, is_development, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [chapter.start ?? 0, chapter.name ?? '', chapter.timelineLabel ?? chapter.name ?? '', chapter.description ?? '', chapter.keywords ?? '', chapter.href ?? '', chapter.link ?? '', chapter.development ? 1 : 0, index],
    });
  });
  const siteMeta = source.siteMeta ?? {};
  out.push({ sql: 'DELETE FROM site_meta WHERE id = 1', args: [] });
  out.push({
    sql: `INSERT INTO site_meta (id, seo_title, seo_description, og_title, og_description, og_url, theme_color) VALUES (1, ?, ?, ?, ?, ?, ?)`,
    args: [siteMeta.seoTitle ?? '', siteMeta.seoDescription ?? '', siteMeta.ogTitle ?? '', siteMeta.ogDescription ?? '', siteMeta.ogUrl ?? '', siteMeta.themeColor ?? '#0a0a0a'],
  });
  return out;
}

if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) {
  console.error('Turso credentials not found in environment.');
  process.exit(1);
}

const client = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });

await client.batch(statements(), 'write');
console.log(`Turso journey tables updated: ${statements().length} statements applied.`);
