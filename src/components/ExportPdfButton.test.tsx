// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExportPdfButton from './ExportPdfButton';

// jsdom has no blob URLs, so the download step is stubbed and asserted instead.
const createObjectURL = vi.fn(() => 'blob:portfolio-pdf');
const revokeObjectURL = vi.fn();
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

function stubBlobUrls() {
  Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true, writable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true, writable: true });
}

beforeEach(() => {
  createObjectURL.mockClear();
  revokeObjectURL.mockClear();
  stubBlobUrls();
});

afterEach(() => {
  cleanup();
  Object.defineProperty(URL, 'createObjectURL', { value: originalCreateObjectURL, configurable: true, writable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: originalRevokeObjectURL, configurable: true, writable: true });
});

function respondWith(status: number) {
  return vi.fn(async (_input: string) =>
    new Response('%PDF-1.4 placeholder', {
      status,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="Ashraf-Kandil-Featured-Projects.pdf"',
      },
    })
  );
}

describe('ExportPdfButton', () => {
  it('names the button after its section', () => {
    render(<ExportPdfButton section="experience" label="work experience" />);
    expect(screen.getByRole('button', { name: 'Download the work experience page as a PDF resume' })).toBeTruthy();
  });

  it('asks the server for the section and hands the PDF to the browser as a download', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const fetchMock = respondWith(200);
    vi.stubGlobal('fetch', fetchMock);

    render(<ExportPdfButton section="projects" label="featured projects" />);
    fireEvent.click(screen.getByRole('button', { name: 'Download the featured projects page as a PDF resume' }));

    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe('/api/resume/projects');

    const anchor = click.mock.instances[0] as HTMLAnchorElement;
    expect(anchor.download).toBe('Ashraf-Kandil-Featured-Projects.pdf');
    expect(anchor.href).toBe('blob:portfolio-pdf');

    click.mockRestore();
    vi.unstubAllGlobals();
  });

  it('reports a failure instead of silently doing nothing', async () => {
    vi.stubGlobal('fetch', respondWith(503));

    render(<ExportPdfButton section="personal" label="personal projects" />);
    const button = screen.getByRole('button', { name: 'Download the personal projects page as a PDF resume' });
    fireEvent.click(button);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/Could not create the PDF/);
    expect(createObjectURL).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
  });
});
