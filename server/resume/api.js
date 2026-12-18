/**
 * Public resume API.
 *
 * Three read-only endpoints, all rebuilt from the database on every request so
 * an edit shows up on the next click without a restart:
 *
 *   GET /api/resumes                    metadata for the active resume types
 *   GET /api/resumes/:type/preview      PDF, shown inline in the browser
 *   GET /api/resumes/:type/download     PDF, sent as an attachment
 *
 * There is deliberately no write surface here: resume copy is edited in the
 * database or through the import script, never through this API.
 */
import express from 'express';
import { composeResume, listResumeTypes } from './compose.js';
import { renderResumePdf } from './render.js';

// Rendering a PDF takes tens of milliseconds of CPU; cap it so a crawler
// looping these endpoints cannot starve the rest of the site.
const RATE_LIMIT = { windowMs: 60_000, max: 40 };

function rateLimiter() {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip ?? 'unknown';
    const entry = hits.get(key);
    if (!entry || now > entry.reset) {
      hits.set(key, { count: 1, reset: now + RATE_LIMIT.windowMs });
      // Drop expired entries now and then so the map cannot grow forever.
      if (hits.size > 1000) {
        for (const [ip, value] of hits) if (now > value.reset) hits.delete(ip);
      }
      next();
      return;
    }
    entry.count += 1;
    if (entry.count > RATE_LIMIT.max) {
      res.status(429).json({ error: 'Too many resume requests - please wait a minute.' });
      return;
    }
    next();
  };
}

/** ASCII-only download name so no browser has to guess at the encoding. */
function pdfFileName(type) {
  const stem = String(type.fileStem || type.slug).replace(/[^\w.-]+/g, '-');
  return `${stem}.pdf`;
}

/**
 * Build one resume PDF. Rejects with `{ status, message }` so the route can
 * map composition problems (empty database, unknown type) to clear responses.
 */
export async function buildResumePdf(typeSlug, { compose = composeResume, render = renderResumePdf } = {}) {
  const resume = await Promise.resolve().then(() => compose(typeSlug));
  if (!resume) {
    const error = new Error(`Unknown resume type: ${typeSlug}`);
    error.status = 404;
    throw error;
  }
  const pdf = await Promise.resolve().then(() => render(resume));
  return { resume, pdf };
}

export function createResumeApiRouter({ compose, render } = {}) {
  const router = express.Router();
  const limit = rateLimiter();

  router.get('/', async (_req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ resumes: await listResumeTypes() });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:type/preview', limit, (req, res, next) => {
    buildResumePdf(req.params.type, { compose, render })
      .then(({ resume, pdf }) => {
        res.setHeader('Content-Type', 'application/pdf');
        // "inline" is what makes the browser show the viewer instead of saving.
        res.setHeader('Content-Disposition', `inline; filename="${pdfFileName(resume.type)}"`);
        res.setHeader('Content-Length', pdf.length);
        // Each request reflects the database as of right now; caching a stale
        // copy would hide edits behind a restart.
        res.setHeader('Cache-Control', 'no-store');
        res.end(pdf);
      })
      .catch((error) => {
        if (error?.status === 404) {
          res.status(404).json({ error: error.message });
          return;
        }
        next(error);
      });
  });

  router.get('/:type/download', limit, (req, res, next) => {
    buildResumePdf(req.params.type, { compose, render })
      .then(({ resume, pdf }) => {
        res.setHeader('Content-Type', 'application/pdf');
        // "attachment" is what makes the browser pop up its save dialog.
        res.setHeader('Content-Disposition', `attachment; filename="${pdfFileName(resume.type)}"`);
        res.setHeader('Content-Length', pdf.length);
        res.setHeader('Cache-Control', 'no-store');
        res.end(pdf);
      })
      .catch((error) => {
        if (error?.status === 404) {
          res.status(404).json({ error: error.message });
          return;
        }
        next(error);
      });
  });

  return router;
}
