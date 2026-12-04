import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useTermosPendentes } from './useTermosPendentes.js';

vi.mock('../services/api', () => ({
  termosApi: {
    resolver: vi.fn(),
  },
}));

import { termosApi } from '../services/api';

const montar = (planejamentoItemIds) =>
  renderHook((props) => useTermosPendentes('pac-1', { catalogoIds: ['cat-a', 'cat-b'], ...props }), {
    initialProps: { planejamentoItemIds },
  });

describe('useTermosPendentes — planejamentoItemIds', () => {
  beforeEach(() => {
    termosApi.resolver.mockReset();
    termosApi.resolver.mockResolvedValue({ faltantes: [] });
  });

  it('leva os ids ao resolver; array novo igual não refaz; conteúdo novo refaz', async () => {
    const { result, rerender } = montar(['', 'item-b']);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(termosApi.resolver).toHaveBeenLastCalledWith({
      pacienteId: 'pac-1',
      catalogoIds: ['cat-a', 'cat-b'],
      planejamentoItemIds: ['', 'item-b'],
    });

    rerender({ planejamentoItemIds: ['', 'item-b'] });
    rerender({ planejamentoItemIds: ['item-a', 'item-b'] });
    await waitFor(() =>
      expect(termosApi.resolver).toHaveBeenLastCalledWith(
        expect.objectContaining({ planejamentoItemIds: ['item-a', 'item-b'] }),
      ),
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    // 1a carga + conteúdo novo; o array novo de mesmo conteúdo não pediu de novo.
    expect(termosApi.resolver).toHaveBeenCalledTimes(2);
  });

  it('avulso ([]): o pedido sai sem a chave planejamentoItemIds', async () => {
    const { result } = montar([]);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(termosApi.resolver.mock.calls).toEqual([[{ pacienteId: 'pac-1', catalogoIds: ['cat-a', 'cat-b'] }]]);
  });
});
