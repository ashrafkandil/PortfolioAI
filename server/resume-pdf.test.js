import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import express from 'express';
import seed from './seed-data.json' with { type: 'json' };

// Render from the seed file rather than whatever is in the local database.
vi.mock('./db.js', () => ({ getSiteData: () => seed }));

const { RESUME_SECTIONS, createResumeRouter, renderResumePdf, resumeFileName } = await import('./resume-pdf.js');

describe('resume pdf renderer', () => {
  it('writes a valid PDF for every exportable section', async () => {
    for (const section of Object.keys(RESUME_SECTIONS)) {
      const pdf = await renderResumePdf(seed, section);
      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
      expect(pdf.toString().trimEnd().endsWith('%%EOF')).toBe(true);
    }
  });

  it('paginates long sections instead of overflowing the page', async () => {
    // The seed holds ten jobs, which cannot fit on one A4 page.
    const pdf = await renderResumePdf(seed, 'experience');
    const pages = (pdf.toString('latin1').match(/\/Type \/Page[^s]/g) ?? []).length;
    expect(pages).toBeGreaterThanOrEqual(2);
  });

  it('names the download after the profile and the section', () => {
    expect(resumeFileName(seed, 'experience')).toBe('Ashraf-Kandil-Work-Experience.pdf');
    expect(resumeFileName(seed, 'personal')).toBe('Ashraf-Kandil-Personal-Projects.pdf');
  });
});

describe('resume pdf routes', () => {
  let server;
  let base;

  beforeAll(async () => {
    const app = express();
    app.use('/api/resume', createResumeRouter());
    await new Promise((resolve) => {
      server = app.listen(0, resolve);
    });
    base = `http://127.0.0.1:${server.address().port}/api/resume`;
  });

  afterAll(() => server?.close());

  it('sends each section as a downloadable PDF', async () => {
    for (const section of Object.keys(RESUME_SECTIONS)) {
      const response = await fetch(`${base}/${section}`);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('application/pdf');
      // "attachment" is what makes the browser pop up its save dialog.
      expect(response.headers.get('content-disposition')).toBe(
        `attachment; filename="${resumeFileName(seed, section)}"`,
      );

      const pdf = Buffer.from(await response.arrayBuffer());
      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
      expect(Number(response.headers.get('content-length'))).toBe(pdf.length);
    }
  });

  it('rejects sections that cannot be exported', async () => {
    const response = await fetch(`${base}/contact`);
    expect(response.status).toBe(404);
    expect((await response.json()).error).toMatch(/Unknown resume section/);
  });

  it('reports a missing database profile instead of sending a broken file', async () => {
    const app = express();
    app.use('/api/resume', createResumeRouter({ getData: () => null }));
    let emptyServer;
    await new Promise((resolve) => {
      emptyServer = app.listen(0, resolve);
    });
    try {
      const response = await fetch(`http://127.0.0.1:${emptyServer.address().port}/api/resume/projects`);
      expect(response.status).toBe(503);
      expect((await response.json()).error).toMatch(/configured database has no profile row/i);
    } finally {
      emptyServer.close();
    }
  });
});
