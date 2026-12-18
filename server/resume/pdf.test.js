/**
 * PDF output tests for the three resume templates.
 *
 * Runs against the same seeded temp database as the composition tests and
 * checks the properties a resume must have to survive real usage: valid file
 * structure, selectable text, embedded fonts, no images, and the geometry
 * guarantees each template promises (ATS is link-free; Direct carries links).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createResumeTestDb } from './test-db.mjs';

let composeResume;
let renderResumePdf;
let cleanup;

beforeAll(async () => {
  const fixture = createResumeTestDb();
  cleanup = fixture.cleanup;
  process.env.DB_PATH = fixture.dbPath;
  await import('../db.js');
  ({ composeResume } = await import('./compose.js'));
  ({ renderResumePdf } = await import('./render.js'));
});

afterAll(() => cleanup());

// Page counts pinned to the reference PDFs these templates reproduce. If a
// content or layout change moves a template off these numbers, that is worth
// noticing, not hiding.
const EXPECTED_PAGES = { ats: 3, full: 8, direct: 3 };

const pdfs = new Map();
async function pdfFor(slug) {
  if (!pdfs.has(slug)) {
    pdfs.set(slug, await renderResumePdf(await composeResume(slug)));
  }
  return pdfs.get(slug);
}

describe('resume PDF structure', () => {
  it('produces a complete PDF file for every type', async () => {
    for (const slug of ['ats', 'full', 'direct']) {
      const pdf = await pdfFor(slug);
      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
      expect(pdf.toString('latin1').trimEnd().endsWith('%%EOF')).toBe(true);
    }
  });

  it('paginates to the reference page counts', async () => {
    for (const [slug, expected] of Object.entries(EXPECTED_PAGES)) {
      const pdf = await pdfFor(slug);
      const pages = (pdf.toString('latin1').match(/\/Type \/Page[^s]/g) ?? []).length;
      expect(pages, `${slug} page count`).toBe(expected);
    }
  });

  it('embeds the bundled fonts instead of relying on viewer defaults', async () => {
    const pdf = (await pdfFor('ats')).toString('latin1');
    expect(pdf).toContain('/FontFile2');
  });

  it('contains no raster or vector images', async () => {
    for (const slug of ['ats', 'full', 'direct']) {
      const pdf = (await pdfFor(slug)).toString('latin1');
      expect(pdf, `${slug} images`).not.toMatch(/\/Subtype\s*\/Image/);
    }
  });
});

describe('template-specific guarantees', () => {
  it('keeps the ATS template free of links and hotspots', async () => {
    const pdf = (await pdfFor('ats')).toString('latin1');
    expect(pdf).not.toContain('/Link');
    expect(pdf).not.toContain('/Rect');
    expect(pdf).not.toMatch(/\/URI/);
  });

  it('carries live links in the Direct template', async () => {
    const pdf = (await pdfFor('direct')).toString('latin1');
    expect(pdf).toContain('/Link');
    expect(pdf).toMatch(/\/URI\s*\((https?:\/\/)?github\.com/i);
  });

  it('stamps page furniture with page numbers', async () => {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const pdf = await getDocument({
      data: new Uint8Array(await pdfFor('full')),
      useSystemFonts: true,
      disableFontFace: true,
    }).promise;
    const page = await pdf.getPage(pdf.numPages);
    const content = await page.getTextContent();
    const text = content.items.map((item) => item.str).join(' ');
    expect(text).toMatch(/8\s*of\s*8/);
  });
});

describe('text extraction (ATS parsing)', () => {
  it('yields selectable, ordered text for every page', async () => {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const pdf = await getDocument({
      data: new Uint8Array(await pdfFor('ats')),
      useSystemFonts: true,
      disableFontFace: true,
    }).promise;
    expect(pdf.numPages).toBe(EXPECTED_PAGES.ats);

    const page = await pdf.getPage(1);
    const content = await page.getTextContent();
    const text = content.items.map((item) => item.str).join(' ').replace(/\s+/g, ' ').trim();

    expect(text).toContain('ASHRAF KANDIL');
    expect(text).toContain('PROFESSIONAL SUMMARY');
    expect(text).toContain('PROFESSIONAL EXPERIENCE');
    // Every glyph run must carry a font reference - text that pdfkit wrote
    // without a font would not extract in parsers.
    for (const item of content.items) {
      expect(item.fontName, 'text run font').toBeTruthy();
    }
  });

  it('keeps unicode characters intact through extraction', async () => {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const pdf = await getDocument({
      data: new Uint8Array(await pdfFor('direct')),
      useSystemFonts: true,
      disableFontFace: true,
    }).promise;
    const page = await pdf.getPage(1);
    const content = await page.getTextContent();
    const text = content.items.map((item) => item.str).join(' ');
    // The en dash and bullet survive the LiberationSans round trip.
    expect(text).toMatch(/\u2013/);
    expect(text).toMatch(/\u2022/);
  });
});
