import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SelecionarClinica } from './SelecionarClinica';

vi.mock('../../config/apiEnv', () => ({
  resolveApiUrl: (p) => p,
}));
vi.mock('../../services/api', () => ({
  authHeadersForFetch: vi.fn().mockResolvedValue({}),
}));

describe('SelecionarClinica', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          { id: 'org-1', nome: 'Clínica A' },
          { id: 'org-2', nome: 'Clínica B' },
        ],
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('re-render com onComplete novo não dispara segunda carga', async () => {
    const setOrgId = vi.fn();
    const onComplete1 = vi.fn();
    const { rerender } = render(
      <SelecionarClinica setOrgId={setOrgId} onComplete={onComplete1} />,
    );
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    rerender(<SelecionarClinica setOrgId={setOrgId} onComplete={vi.fn()} />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  });
});