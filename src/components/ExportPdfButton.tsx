import { useState } from 'react';

/** Views that can be exported as a PDF resume. */
export type ResumeSection = 'experience' | 'projects' | 'personal';

interface ExportPdfButtonProps {
  section: ResumeSection;
  /** Plain-English section name used in the accessible label. */
  label: string;
}

/** The server names the file; fall back to the section if the header is absent. */
function fileNameFrom(disposition: string | null, section: ResumeSection): string {
  const match = disposition?.match(/filename="?([^";]+)"?/);
  return match?.[1] ?? `resume-${section}.pdf`;
}

/**
 * Sends the browser to the PDF endpoint and hands the bytes back as a download,
 * which is what makes the browser's save dialog appear. Doing it through fetch
 * (rather than a plain link) lets the button show progress and report failure.
 */
export default function ExportPdfButton({ section, label }: ExportPdfButtonProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/resume/${section}`);
      if (!response.ok) throw new Error(`Request failed with status ${response.status}`);

      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = fileNameFrom(response.headers.get('content-disposition'), section);
      document.body.appendChild(link);
      link.click();
      link.remove();
      // Revoke on the next tick so the download has definitely started.
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      setError('Could not create the PDF. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="export-pdf">
      <button
        type="button"
        className="export-pdf-button"
        onClick={download}
        disabled={busy}
        aria-label={`Download the ${label} page as a PDF resume`}
      >
        <i className={busy ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-file-arrow-down'} aria-hidden="true" />
        <span>{busy ? 'Preparing…' : 'Download PDF'}</span>
      </button>
      {error && (
        <p className="export-pdf-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
