/**
 * Public resume API tests: routing, headers, freshness and the security
 * posture (metadata-only listing, no write surface, no path traversal).
 *
 * The freshness proof uses a stub composer so the test shows the *router*
 * recomposes on every request; the database-level freshness is covered by the
 * composition tests.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import { createResumeTestDb } from './test-db.mjs';

let createResumeApiRouter;
let cleanup;

beforeAll(async () => {
  const fixture = createResumeTestDb();
  cleanup = fixture.cleanup;
  process.env.DB_PATH = fixture.dbPath;
  await import('../db.js');
  ({ createResumeApiRouter } = await import('./api.js'));
});

afterAll(() => cleanup());

let server;
let base;

/** Start one router against the real temp DB. */
async function startReal() {
  const app = express();
  app.use('/api/resumes', createResumeApiRouter());
  server = await new Promise((resolve) => {
    const created = app.listen(0, () => resolve(created));
  });
  base = `http://127.0.0.1:${server.address().port}/api/resumes`;
}

afterAll(() => server?.close());

describe('GET /api/resumes', () => {
  beforeAll(startReal);

  it('lists the published resumes', async () => {
    const response = await fetch(base);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/application\/json/);
    const body = await response.json();
    expect(body.resumes.map((resume) => resume.slug)).toEqual(['ats', 'full', 'direct']);
  });

  it('exposes approved metadata only', async () => {
    const { resumes } = await (await fetch(base)).json();
    for (const resume of resumes) {
      expect(Object.keys(resume).sort()).toEqual(['description', 'fileStem', 'label', 'slug', 'template']);
      // No contact details, no internal database identifiers.
      expect(JSON.stringify(resume)).not.toMatch(/@|416|gmail/i);
      expect(JSON.stringify(resume)).not.toMatch(/"(id|email|phone)"/);
    }
  });
});

describe('GET /api/resumes/:type/preview', () => {
  beforeAll(startReal);

  it('sends a PDF meant for the inline viewer', async () => {
    const response = await fetch(`${base}/ats/preview`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('content-disposition')).toMatch(/^inline; /);
    // Edits must never hide behind a cached copy.
    expect(response.headers.get('cache-control')).toBe('no-store');
    const pdf = Buffer.from(await response.arrayBuffer());
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(Number(response.headers.get('content-length'))).toBe(pdf.length);
  });

  it('regenerates on every request (freshness)', async () => {
    // A stub composer hands back two different documents; the second response
    // must differ from the first, proving no caching layer sits between the
    // database and the visitor.
    let call = 0;
    const router = createResumeApiRouter({
      compose: () => ({ type: { fileStem: 'Stub_Resume' }, stub: call++ }),
      render: (resume) => Promise.resolve(Buffer.from(`pdf-for-${resume.stub}`)),
    });
    const app = express();
    app.use('/api/resumes', router);
    const stubServer = await new Promise((resolve) => {
      const created = app.listen(0, () => resolve(created));
    });
    try {
      const stubBase = `http://127.0.0.1:${stubServer.address().port}/api/resumes`;
      const first = await (await fetch(`${stubBase}/ats/preview`)).text();
      const second = await (await fetch(`${stubBase}/ats/preview`)).text();
      expect(first).toBe('pdf-for-0');
      expect(second).toBe('pdf-for-1');
    } finally {
      stubServer.close();
    }
  });
});

describe('GET /api/resumes/:type/download', () => {
  beforeAll(startReal);

  it('sends every type as an attachment named from the database', async () => {
    const response = await fetch(`${base}/full/download`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="Ashraf_Kandil_Full_Resume.pdf"'
    );
  });

  it('reports unknown types as 404 JSON', async () => {
    const response = await fetch(`${base}/bogus/preview`);
    expect(response.status).toBe(404);
    expect((await response.json()).error).toMatch(/Unknown resume type/);
  });
});

describe('security posture', () => {
  beforeAll(startReal);

  it('offers no write surface', async () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const response = await fetch(base, { method });
      expect(response.status, `${method} /api/resumes`).toBe(404);
      const body = await response.text();
      expect(body).not.toMatch(/%PDF-/);
    }
  });

  it('does not leak files through traversal in the type slug', async () => {
    const response = await fetch(`${base}/..%2F..%2Fdb/preview`);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toMatch(/application\/json/);
  });

  it('rejects override fields that are not whitelisted (fail loudly)', async () => {
    // Composition throws on unknown fields rather than silently rendering
    // them; the API maps that to a 500 without leaking the database text.
    const { db } = await import('../db.js');
    db.prepare(
      "INSERT INTO resume_overrides (entity_kind, entity_id, resume_type_id, field, text) VALUES ('profile', 1, 1, 'secret_note', 'internal only')"
    ).run();
    const response = await fetch(`${base}/ats/download`);
    expect(response.status).toBe(500);
    const body = await response.text();
    expect(body).not.toContain('internal only');
    db.prepare("DELETE FROM resume_overrides WHERE field = 'secret_note'").run();
    expect((await fetch(`${base}/ats/download`)).status).toBe(200);
  });
});
