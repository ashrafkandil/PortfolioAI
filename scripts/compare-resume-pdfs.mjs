/**
 * Reference comparison: renders the three resumes from the database and
 * compares extracted text against the reference PDFs page by page.
 *
 * Usage: node scripts/compare-resume-pdfs.mjs [--out <markdown path>]
 *
 * The comparison normalizes whitespace (extraction inserts spaces and line
 * breaks differently than the original authoring tool) and reports a
 * similarity score plus the first differing region per page.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { diffChars } from 'diff';
import { db } from '../server/db.js';
import { composeResume } from '../server/resume/compose.js';
import { renderResumePdf } from '../server/resume/render.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const refDir = process.env.REFERENCE_DIR ?? 'C:/Users/a_kan/Documents/Resume and Site/New Resume/Final';
const refs = {
  ats: path.join(refDir, 'Ashraf_Kandil_ATS_Resume.pdf'),
  full: path.join(refDir, 'Ashraf_Kandil_Full_Resume.pdf'),
  direct: path.join(refDir, 'Ashraf_Kandil_Direct_Resume.pdf'),
};

const normalize = (text) =>
  text
    .replace(/\s+/g, ' ')
    .replace(/\u00ad/g, '')
    .trim()
    .toLowerCase();

async function pagesText(file) {
  const data = new Uint8Array(Buffer.isBuffer(file) ? file : fs.readFileSync(file));
  const pdf = await getDocument({ data, useSystemFonts: true, disableFontFace: true }).promise;
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const page = await pdf.getPage(number);
    const content = await page.getTextContent();
    pages.push(normalize(content.items.map((item) => item.str).join(' ')));
  }
  return pages;
}

function similarity(a, b) {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  const distance = diffChars(a, b).reduce(
    (total, part) => (part.added || part.removed ? total + part.value.length : total),
    0
  );
  return 1 - distance / Math.max(a.length, b.length);
}

/**
 * Order-independent content coverage: how much of the reference's wording
 * appears in ours (and vice versa), as multiset overlap of words. Extraction
 * order differs between tools - especially for the two-column Direct layout -
 * so this metric measures content parity rather than layout order.
 */
function wordCoverage(a, b) {
  const words = (text) => {
    const counts = new Map();
    for (const word of text.split(/\s+/).filter(Boolean)) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
    return counts;
  };
  const overlap = (from, to) => {
    const fromCounts = words(from);
    const toCounts = words(to);
    let shared = 0;
    let total = 0;
    for (const [word, count] of fromCounts) {
      total += count;
      shared += Math.min(count, toCounts.get(word) ?? 0);
    }
    for (const count of toCounts.values()) total += count;
    return total === 0 ? 1 : (2 * shared) / total;
  };
  return overlap(a, b);
}

/** First differing region, widened a little for context. */
function firstDiff(a, b) {
  for (const part of diffChars(a, b)) {
    if (part.added || part.removed) return part;
  }
  return null;
}

const outPathArg = process.argv.indexOf('--out');
const outPath = outPathArg > -1 ? path.resolve(process.argv[outPathArg + 1]) : null;
const lines = ['# Resume PDF text comparison', '', `Generated ${new Date().toISOString()}`, ''];

for (const [slug, refFile] of Object.entries(refs)) {
  const ours = await pagesText(await renderResumePdf(composeResume(slug)));
  const reference = await pagesText(refFile);
  lines.push(`## ${slug}`, '', `Pages: ours ${ours.length}, reference ${reference.length}`, '');
  const count = Math.min(ours.length, reference.length);
  for (let index = 0; index < count; index += 1) {
    const score = similarity(ours[index], reference[index]);
    const coverage = wordCoverage(ours[index], reference[index]);
    lines.push(
      `- page ${index + 1}: ordered similarity ${(score * 100).toFixed(1)}%, word coverage ${(coverage * 100).toFixed(1)}%`
    );
    if (score < 1) {
      const diff = firstDiff(ours[index], reference[index]);
      const excerpt = diff ? diff.value.slice(0, 120) : '';
      lines.push(`  - first difference: ${JSON.stringify(excerpt)}`);
    }
  }
  if (ours.length !== reference.length) {
    lines.push(`  - page count differs by ${Math.abs(ours.length - reference.length)}`);
  }
  const wholeCoverage = wordCoverage(ours.join(' '), reference.join(' '));
  lines.push(`- whole document word coverage: ${(wholeCoverage * 100).toFixed(1)}%`, '');
}

const report = lines.join('\n');
if (outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, report);
  console.log(`Report written to ${outPath}`);
}
console.log(report);
db.close?.();
