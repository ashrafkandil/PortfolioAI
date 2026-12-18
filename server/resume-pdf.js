/**
 * Resume-style PDF export for the Experience, Projects and Personal views.
 *
 * The layout is drawn here rather than captured from the browser so the result
 * is the same in every browser: a clean A4 document with a contact header,
 * one block per entry, bullets for duties and features, and page numbers.
 * Only the standard PDF fonts are used, so no font files are bundled.
 */
import express from 'express';
import PDFDocument from 'pdfkit';
import { getSiteData } from './db.js';

/** Sections a visitor can export, in the order the nav lists them. */
export const RESUME_SECTIONS = {
  experience: { heading: 'Work Experience', fileLabel: 'Work-Experience' },
  projects: { heading: 'Featured Projects', fileLabel: 'Featured-Projects' },
  personal: { heading: 'Personal Projects', fileLabel: 'Personal-Projects' },
};

const LEFT = 46;
const RIGHT = 46;
const TOP = 46;
// Extra bottom room so the stamped footer never collides with the content.
const BOTTOM = 62;

const INK = '#16181d';
const MUTED = '#5f6b7a';
const ACCENT = '#1f6feb';
const RULE = '#c8d1da';

// Width reserved on the right of an entry heading for the dates.
const DATE_WIDTH = 132;
// Indent of bullet text, leaving a column for the bullet itself.
const BULLET_INDENT = 16;

export function isResumeSection(section) {
  return Object.prototype.hasOwnProperty.call(RESUME_SECTIONS, section);
}

/** ASCII-only download name so no browser has to guess at the encoding. */
export function resumeFileName(data, section) {
  const slug = (value) =>
    String(value)
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-');
  const name = slug(data.profile.name) || 'resume';
  return `${name}-${RESUME_SECTIONS[section].fileLabel}.pdf`;
}

/** The list a section exports, in the same order the view renders it. */
function entriesFor(data, section) {
  if (section === 'experience') return data.experience;
  if (section === 'projects') return data.projects;
  return data.personalProjects;
}

function contentWidth(doc) {
  return doc.page.width - LEFT - RIGHT;
}

function rule(doc) {
  doc
    .strokeColor(RULE)
    .lineWidth(0.8)
    .moveTo(LEFT, doc.y)
    .lineTo(doc.page.width - RIGHT, doc.y)
    .stroke();
}

/** Start a new page when the next block would not fit on the current one. */
function ensureSpace(doc, needed) {
  // addPage() already puts `y` back at the top margin, so nothing to reset here.
  if (doc.y + needed > doc.page.maxY()) doc.addPage();
}

function paragraph(doc, text, { size = 9.5, color = INK, font = 'Helvetica', lineGap = 2.4, gapAfter = 5 } = {}) {
  if (!text) return;
  const width = contentWidth(doc);
  ensureSpace(doc, doc.heightOfString(text, { width }) + gapAfter);
  doc.fillColor(color).font(font).fontSize(size).text(text, LEFT, doc.y, { width, lineGap });
  doc.y += gapAfter;
}

function bulletList(doc, lines) {
  const width = contentWidth(doc) - BULLET_INDENT;
  for (const line of lines) {
    const height = doc.heightOfString(line, { width });
    ensureSpace(doc, height + 4);
    const top = doc.y;
    doc.fillColor(ACCENT).font('Helvetica').fontSize(9.5).text('\u2022', LEFT, top, { width: BULLET_INDENT - 5 });
    doc.fillColor(INK).text(line, LEFT + BULLET_INDENT, top, { width, lineGap: 2.4 });
    doc.y += 3;
  }
}

function techLine(doc, tech) {
  if (!tech || tech.length === 0) return;
  paragraph(doc, `Technologies: ${tech.join(', ')}`, {
    size: 8.8,
    color: MUTED,
    font: 'Helvetica-Oblique',
  });
}

/** A heading with the dates pushed to the right margin, on the same line. */
function entryHeading(doc, heading, right) {
  const top = doc.y;
  const headingWidth = contentWidth(doc) - (right ? DATE_WIDTH + 8 : 0);
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(11.5).text(heading, LEFT, top, { width: headingWidth, lineGap: 1 });
  const afterHeading = doc.y;
  if (right) {
    doc
      .fillColor(MUTED)
      .font('Helvetica')
      .fontSize(8.8)
      .text(right, doc.page.width - RIGHT - DATE_WIDTH, top, { width: DATE_WIDTH, align: 'right' });
  }
  doc.y = Math.max(afterHeading, doc.y);
}



/** The divider between entries, with a page break if it would dangle. */
function entryFooterRule(doc) {
  doc.y += 8;
  ensureSpace(doc, 24);
  rule(doc);
  doc.y += 12;
}

/** Name, role, tagline and contact details, then the section heading. */
function addHeader(doc, data, heading) {
  const { profile } = data;
  const width = contentWidth(doc);

  doc.fillColor(INK).font('Helvetica-Bold').fontSize(22).text(profile.name, LEFT, doc.y, { width });
  doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(11).text(profile.role, LEFT, doc.y + 3, { width });
  if (profile.tagline) {
    doc.fillColor(MUTED).font('Helvetica').fontSize(9.2).text(profile.tagline, LEFT, doc.y + 4, { width, lineGap: 2 });
  }

  const contact = [profile.email, profile.phone, profile.location].filter(Boolean);
  if (contact.length > 0) {
    doc.y += 6;
    doc.fillColor(INK).font('Helvetica').fontSize(9).text(contact.join('   |   '), LEFT, doc.y, { width });
  }

  doc.y += 10;
  rule(doc);
  doc.y += 14;
  doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(12.5).text(heading.toUpperCase(), LEFT, doc.y, { width });
  doc.y += 7;
  rule(doc);
  doc.y += 14;
}

function addExperience(doc, item) {
  ensureSpace(doc, 64);
  entryHeading(doc, item.title, item.period);
  doc.fillColor(ACCENT).font('Helvetica-Oblique').fontSize(10).text(item.company, LEFT, doc.y + 2, { width: contentWidth(doc) });
  doc.y += 5;
  bulletList(doc, item.duties);
  techLine(doc, item.tech);
  entryFooterRule(doc);
}

function addProject(doc, project) {
  ensureSpace(doc, 70);
  entryHeading(doc, project.title);
  if (project.experiences && project.experiences.length > 0) {
    const context = project.experiences
      .map((experience) => `${experience.title} @ ${experience.company} (${experience.period})`)
      .join('  -  ');
    paragraph(doc, context, { size: 8.8, color: MUTED, font: 'Helvetica-Oblique', gapAfter: 4 });
  }
  paragraph(doc, project.description, { gapAfter: 6 });
  if (project.features && project.features.length > 0) {
    paragraph(doc, 'Key Features:', { size: 9.5, color: INK, font: 'Helvetica-Bold', gapAfter: 3 });
    bulletList(doc, project.features);
  }
  techLine(doc, project.tech);
  if (project.links && project.links.length > 0) {
    const links = project.links.map((link) => `${link.label}: ${link.url}`).join('   |   ');
    paragraph(doc, links, { size: 8.6, color: MUTED });
  }
  entryFooterRule(doc);
}

/**
 * Page footer on every page. The bottom margin is relaxed while stamping so
 * pdfkit does not treat the footer as content that no longer fits and add a
 * page of its own; the content was already laid out, so nothing moves.
 */
function stampFooters(doc, data, heading) {
  const range = doc.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index += 1) {
    doc.switchToPage(index);
    doc.page.margins.bottom = 0;
    const y = doc.page.height - 38;
    const width = contentWidth(doc) - 46;
    doc
      .fillColor(MUTED)
      .font('Helvetica')
      .fontSize(7.6)
      .text(`${data.profile.name} - ${heading}`, LEFT, y, { width });
    doc.text(`Page ${index + 1} of ${range.count}`, LEFT + width, y, { width: 46, align: 'right' });
  }
}

/** Render one section as a complete PDF. Resolves with the file bytes. */
export function renderResumePdf(data, section) {
  return new Promise((resolve, reject) => {
    const heading = RESUME_SECTIONS[section].heading;
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: TOP, bottom: BOTTOM, left: LEFT, right: RIGHT },
      bufferPages: true,
      info: {
        Title: `${data.profile.name} - ${heading}`,
        Author: data.profile.name,
        Creator: 'PortfolioAI',
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    addHeader(doc, data, heading);
    for (const entry of entriesFor(data, section)) {
      if (section === 'experience') addExperience(doc, entry);
      else addProject(doc, entry);
    }

    stampFooters(doc, data, heading);
    doc.end();
  });
}

/**
 * GET /api/resume/:section - the browser shows its save dialog because the
 * response is sent as an attachment.
 */
export function createResumeRouter({ getData = getSiteData } = {}) {
  const router = express.Router();

  router.get('/:section', async (req, res, next) => {
    const { section } = req.params;
    if (!isResumeSection(section)) {
      res.status(404).json({ error: `Unknown resume section: ${section}` });
      return;
    }

    try {
      const data = await getData();
      if (!data) {
        res
          .status(503)
          .json({ error: 'The configured database has no profile row. Check the database connection and contents.' });
        return;
      }

      const pdf = await renderResumePdf(data, section);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${resumeFileName(data, section)}"`);
      res.setHeader('Content-Length', pdf.length);
      res.end(pdf);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
