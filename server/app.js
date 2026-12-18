import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { execute, getJourneyData, getSiteData, saveMessage } from './db.js';
import { createAvatarRouter } from './avatar.js';
import { createResumeRouter } from './resume-pdf.js';
import { createResumeApiRouter } from './resume/api.js';
import { projectNarration } from './avatar-knowledge.js';

/**
 * Build the Express application.
 *
 * Passing `distDir` adds the local static frontend and SPA fallback used by the
 * Node server. The Vercel entrypoint imports the API-only app; Vercel serves
 * the Vite build from its CDN and routes /api/* to this function.
 */
export function createApp({ distDir } = {}) {
  const app = express();

  app.use(express.json());

  app.get('/api/site-data', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const data = await getSiteData();
    if (!data) {
      res
        .status(503)
        .json({ error: 'The configured database has no profile row. Check the database connection and contents.' });
      return;
    }
    // The avatar reads each card's narration aloud; build it here so the spoken
    // summary and the avatar's own answers come from the same code.
    const projects = data.projects.map((project) => ({ ...project, narration: projectNarration(project) }));
    const personalProjects = data.personalProjects.map((project) => ({
      ...project,
      narration: projectNarration(project),
    }));
    res.json({ ...data, projects, personalProjects });
  });

  app.get('/api/journey', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const data = await getJourneyData();
    if (!data) {
      res
        .status(503)
        .json({ error: 'The configured database has no Journey content.' });
      return;
    }
    res.json(data);
  });

  app.use('/api/avatar', createAvatarRouter());

  // Resume-style PDF for the Experience, Projects and Personal views.
  app.use('/api/resume', createResumeRouter());

  // Database-driven resume documents: list, inline preview and download.
  app.use('/api/resumes', createResumeApiRouter());

  app.post('/api/contact', async (req, res) => {
    const { name, email, message } = req.body ?? {};
    if (!name || !email || !message) {
      res.status(400).json({ error: 'All fields are required.' });
      return;
    }
    await saveMessage({ name, email, message });
    res.json({ ok: true });
  });

  app.get('/api/health', async (_req, res) => {
    await execute('SELECT 1');
    res.json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  if (distDir && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  app.use((error, _req, res, next) => {
    console.error('[api] request failed:', error);
    if (res.headersSent) {
      next(error);
      return;
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
