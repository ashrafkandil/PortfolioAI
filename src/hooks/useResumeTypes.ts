import { useEffect, useState } from 'react';
import type { ResumeTypeSummary } from '../types';

interface ResumeTypesState {
  data: ResumeTypeSummary[];
  loading: boolean;
  error: string | null;
}

/**
 * The list of resume documents behind the Resume page. Unlike site data this
 * list is small and effectively static (types come and go with template
 * releases), so one fetch on mount is enough; the PDFs themselves are always
 * regenerated server-side on request.
 */
export function useResumeTypes(): ResumeTypesState {
  const [state, setState] = useState<ResumeTypesState>({
    data: [],
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    (async () => {
      try {
        const response = await fetch('/api/resumes', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Failed to load resumes (HTTP ${response.status})`);
        const body = (await response.json()) as { resumes: ResumeTypeSummary[] };
        if (active) setState({ data: body.resumes ?? [], loading: false, error: null });
      } catch (error) {
        if (!active || (error instanceof Error && error.name === 'AbortError')) return;
        const message = error instanceof Error ? error.message : String(error);
        if (active) setState({ data: [], loading: false, error: message });
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return state;
}
