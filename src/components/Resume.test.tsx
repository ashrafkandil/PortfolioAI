// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Resume from './Resume';

// FadeIn uses IntersectionObserver, which jsdom does not implement.
class FakeIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
});

const RESUMES = {
  resumes: [
    {
      slug: 'ats',
      label: 'ATS Resume',
      description: 'A clean, single-column version optimized for applicant tracking systems.',
      template: 'ats',
      fileStem: 'Ashraf_Kandil_ATS_Resume',
    },
    {
      slug: 'direct',
      label: 'Direct Resume',
      description: 'A concise two-column version intended for direct professional sharing.',
      template: 'direct',
      fileStem: 'Ashraf_Kandil_Direct_Resume',
    },
  ],
};

function respondWith(body: unknown, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

async function renderLoadedResumes() {
  vi.stubGlobal('fetch', respondWith(RESUMES));
  render(<Resume />);
  // Wait until the dropdown lists every type.
  await screen.findByRole('combobox');
  await waitFor(() =>
    expect(screen.getAllByRole('option', { name: 'ATS Resume' }).length).toBeGreaterThan(0)
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Resume page', () => {
  it('explains each type in the sidebar and offers the dropdown', async () => {
    await renderLoadedResumes();

    // Sidebar explanations: one block per resume type (the names also appear
    // as <option>s, so scope to the sidebar's type entries).
    const names = screen.getAllByText(/^(ATS|Direct) Resume$/);
    expect(names.length).toBe(4); // 2 sidebar entries + 2 dropdown options
    expect(screen.getByText(/single-column version optimized/)).toBeTruthy();
    expect(screen.getByText(/two-column version intended/)).toBeTruthy();

    const select = screen.getByLabelText(/choose a resume type/i) as HTMLSelectElement;
    expect(select.value).toBe('');
    expect(select.options.length).toBe(3); // placeholder + two types
  });

  it('keeps the document area empty until a type is chosen', async () => {
    await renderLoadedResumes();

    expect(screen.queryByRole('link', { name: /download pdf/i })).toBeNull();
    expect(screen.queryByTitle(/resume preview/i)).toBeNull();
  });

  it('shows only the selected resume, in the same card format', async () => {
    await renderLoadedResumes();

    const select = screen.getByLabelText(/choose a resume type/i) as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'direct' } });

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Direct Resume' })).toBeTruthy()
    );
    expect(select.value).toBe('direct');

    // Only the chosen document: one preview, one download, no other card.
    const frames = screen.getAllByTitle(/resume preview/i);
    expect(frames.length).toBe(1);
    expect(frames[0].getAttribute('src')).toBe('/api/resumes/direct/preview');

    const download = screen.getByRole('link', { name: /download pdf/i });
    expect(download.getAttribute('href')).toBe('/api/resumes/direct/download');
  });

  it('swaps the document when another type is selected', async () => {
    await renderLoadedResumes();

    const select = screen.getByLabelText(/choose a resume type/i) as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'ats' } });
    await waitFor(() =>
      expect(
        (screen.getAllByTitle(/resume preview/i)[0] as HTMLIFrameElement).src
      ).toContain('/api/resumes/ats/preview')
    );

    fireEvent.change(select, { target: { value: 'direct' } });
    await waitFor(() =>
      expect(
        (screen.getAllByTitle(/resume preview/i)[0] as HTMLIFrameElement).src
      ).toContain('/api/resumes/direct/preview')
    );
    expect(screen.queryByTitle('ATS Resume preview')).toBeNull();
  });

  it('reports a failed request instead of showing an empty page', async () => {
    vi.stubGlobal('fetch', respondWith({ error: 'boom' }, 503));

    render(<Resume />);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/Could not load resumes/);
  });

  it('says so when no resumes are published', async () => {
    vi.stubGlobal('fetch', respondWith({ resumes: [] }));

    render(<Resume />);

    await waitFor(() =>
      expect(screen.getByText(/No resume documents are published yet/)).toBeTruthy()
    );
    expect((screen.getByRole('combobox') as HTMLSelectElement).disabled).toBe(true);
  });
});
