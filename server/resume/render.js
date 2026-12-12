/**
 * PDF rendering entry point. The composition layer produces a plain document;
 * this module picks the template, renders it with pdfkit and resolves the PDF
 * bytes. Swap the renderer here without touching composition or the API.
 */
import PDFDocument from 'pdfkit';
import { createDocument } from './layout.js';
import { TEMPLATES } from './templates/registry.js';

export function renderResumePdf(resume) {
  const template = TEMPLATES[resume.type.templateKey];
  if (!template) {
    return Promise.reject(new Error(`No template registered for "${resume.type.templateKey}"`));
  }

  return new Promise((resolve, reject) => {
    let doc;
    try {
      doc = createDocument(
        { ...(resume.settings ?? {}), PDFDocument },
        {
          Title: `${resume.profile.name} \u2014 ${resume.type.label}`,
          Author: resume.profile.name,
          Subject: resume.type.description,
          Creator: 'PortfolioAI',
          Producer: 'PortfolioAI (pdfkit)',
          Keywords: 'resume, curriculum vitae, software engineer, AI engineer',
        }
      );
    } catch (error) {
      reject(error);
      return;
    }

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      template.render(doc, resume, { ...(resume.settings ?? {}), PDFDocument });
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
