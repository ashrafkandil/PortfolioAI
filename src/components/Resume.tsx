import { useState } from 'react';
import { useResumeTypes } from '../hooks/useResumeTypes';
import type { ResumeTypeSummary } from '../types';
import FadeIn from './FadeIn';

/** The download endpoint; the server names the file. */
function downloadUrl(slug: string): string {
  return `/api/resumes/${encodeURIComponent(slug)}/download`;
}

/** The inline preview endpoint shown in the page's embedded viewer. */
function previewUrl(slug: string): string {
  return `/api/resumes/${encodeURIComponent(slug)}/preview`;
}

/** Icons for the sidebar explanations, with a fallback for unknown formats. */
const TYPE_ICONS: Record<string, string> = {
  ats: 'fa-solid fa-robot',
  full: 'fa-solid fa-file-lines',
  direct: 'fa-solid fa-share-nodes',
};
const FALLBACK_ICON = 'fa-solid fa-file';

function iconFor(resume: ResumeTypeSummary): string {
  return TYPE_ICONS[resume.template] ?? FALLBACK_ICON;
}

function ResumeCard({ resume }: { resume: ResumeTypeSummary }) {
  return (
    <article className="resume-card">
      <header className="resume-card-header">
        <h3 className="resume-card-title">{resume.label}</h3>
        <a className="resume-card-download" href={downloadUrl(resume.slug)}>
          <i className="fa-solid fa-file-arrow-down" aria-hidden="true" />
          <span>Download PDF</span>
        </a>
      </header>
      <p className="resume-card-description">{resume.description}</p>
      <div className="resume-mobile-actions">
        <a className="resume-card-download" href={previewUrl(resume.slug)} target="_blank" rel="noopener noreferrer">
          <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
          <span>Open PDF</span>
        </a>
      </div>
      <div className="resume-card-preview">
        <iframe
          src={previewUrl(resume.slug)}
          title={`${resume.label} preview`}
          loading="lazy"
        />
      </div>
    </article>
  );
}

/**
 * The Resume page. The docked sidebar (same rail as the home page) explains
 * the three formats and holds the dropdown; the document itself only appears
 * in the main area once a format is selected.
 */
export default function Resume() {
  const { data: resumes, loading, error } = useResumeTypes();
  const [selectedSlug, setSelectedSlug] = useState('');
  const selected = resumes.find((resume) => resume.slug === selectedSlug) ?? null;

  return (
    <section id="resume" className="resume">
      <aside className="resume-sidebar">
        <h2 className="resume-sidebar-title">Resume</h2>
        <p className="resume-sidebar-intro">
          One story, three formats. Choose the version that fits where you are
          sending it, preview it here and download it as a PDF.
        </p>

        {loading && <p className="resume-sidebar-status">Loading resumes&hellip;</p>}
        {!loading && error && (
          <p className="data-status error" role="alert">
            Could not load resumes: {error}
          </p>
        )}

        {!loading && !error && (
          <>
            <div className="resume-picker">
              <label className="resume-picker-label" htmlFor="resume-type">
                Choose a resume type
              </label>
              <select
                id="resume-type"
                className="resume-picker-select"
                value={selectedSlug}
                onChange={(event) => setSelectedSlug(event.target.value)}
                disabled={resumes.length === 0}
              >
                <option value="">Select a resume&hellip;</option>
                {resumes.map((resume) => (
                  <option key={resume.slug} value={resume.slug}>
                    {resume.label}
                  </option>
                ))}
              </select>
            </div>

            {resumes.length === 0 && (
              <p className="resume-sidebar-status">No resume documents are published yet.</p>
            )}

            <ul className="resume-type-list">
              {resumes.map((resume) => (
                <li key={resume.slug}>
                  <i className={iconFor(resume)} aria-hidden="true" />
                  <span>
                    <strong className="resume-type-name">{resume.label}</strong>
                    <span className="resume-type-desc">{resume.description}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>

      <div className="resume-body">
        <div className="container">
          {/* Deliberately empty until a format is picked: the visitor chooses
              first, then the one document they asked for appears. */}
          {selected && (
            <FadeIn>
              <ResumeCard resume={selected} />
            </FadeIn>
          )}
        </div>
      </div>
    </section>
  );
}
