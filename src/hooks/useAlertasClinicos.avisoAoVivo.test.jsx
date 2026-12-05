import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/api', () => ({
  perfilClinicoApi: { resumo: vi.fn() },
}));

import { perfilClinicoApi } from '../services/api';
import { clearResumoClinicoCache, useAlertasClinicos } from './useAlertasClinicos.js';
import { criarAvisosFalsos } from '../test/avisosFalsos.jsx';
import { AVISO } from '../services/avisos/tiposAviso.js';

const semAnamnese = { temVigente: false, pendenteAssinaturaId: 'e1' };
const comAnamnese = { temVigente: true, vigenteAssinada: true, pendenteAssinaturaId: null };

async function passar(ms) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function montar(pacienteId) {
  const canal = criarAvisosFalsos();
  const historicoLoading = [];
  const utils = renderHook(
    () => {
      const r = useAlertasClinicos(pacienteId);
      historicoLoading.push(r.isLoading);
      return r;
    },
    { wrapper: canal.Wrapper },
  );
  return { ...utils, canal, historicoLoading };
}

describe('useAlertasClinicos: aviso ao vivo da anamnese', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    clearResumoClinicoCache();
    perfilClinicoApi.resumo.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('aviso ANAMNESE rebusca o resumo depois do debounce e troca o que está na tela', async () => {
    perfilClinicoApi.resumo.mockResolvedValueOnce(semAnamnese).mockResolvedValueOnce(comAnamnese);
    const { result, canal } = montar('p1');
    await passar(0);
    expect(result.current.temAnamneseVigente).toBe(false);
    expect(result.current.resumo.pendenteAssinaturaId).toBe('e1');
    expect(perfilClinicoApi.resumo).toHaveBeenCalledTimes(1);

    canal.emitirAviso(AVISO.ANAMNESE.ENVIO_ALTERADO, 'e1');
    await passar(299);
    expect(perfilClinicoApi.resumo).toHaveBeenCalledTimes(1);
    await passar(1);

    expect(perfilClinicoApi.resumo).toHaveBeenCalledTimes(2);
    expect(perfilClinicoApi.resumo).toHaveBeenLastCalledWith('p1');
    expect(result.current.temAnamneseVigente).toBe(true);
    expect(result.current.resumo.pendenteAssinaturaId).toBeNull();
  });

  it('a rebusca é em silêncio: isLoading nunca volta a true', async () => {
    perfilClinicoApi.resumo.mockResolvedValueOnce(semAnamnese).mockResolvedValueOnce(comAnamnese);
    const { canal, historicoLoading, result } = montar('p1');
    await passar(0);
    expect(result.current.isLoading).toBe(false);
    const antes = historicoLoading.length;

    canal.emitirAviso(AVISO.ANAMNESE.ENVIO_ALTERADO, 'e1');
    await passar(300);

    expect(perfilClinicoApi.resumo).toHaveBeenCalledTimes(2);
    expect(result.current.temAnamneseVigente).toBe(true);
    expect(historicoLoading.length).toBeGreaterThan(antes);
    expect(historicoLoading.slice(antes).every((v) => v === false)).toBe(true);
  });

  it('aviso de outro assunto não rebusca', async () => {
    perfilClinicoApi.resumo.mockResolvedValue(semAnamnese);
    const { canal, result } = montar('p1');
    await passar(0);

    canal.emitirAviso(AVISO.TERMOS.ASSINATURA_REMOTA_ALTERADA, 's1');
    await passar(1000);

    expect(perfilClinicoApi.resumo).toHaveBeenCalledTimes(1);
    expect(result.current.resumo.pendenteAssinaturaId).toBe('e1');
  });

  it('se a rebusca falha, continua o resumo anterior', async () => {
    perfilClinicoApi.resumo.mockResolvedValueOnce(semAnamnese).mockRejectedValueOnce(new Error('rede'));
    const { canal, result } = montar('p1');
    await passar(0);

    canal.emitirAviso(AVISO.ANAMNESE.ENVIO_ALTERADO, 'e1');
    await passar(300);

    expect(perfilClinicoApi.resumo).toHaveBeenCalledTimes(2);
    expect(result.current.temAnamneseVigente).toBe(false);
    expect(result.current.resumo.pendenteAssinaturaId).toBe('e1');
    expect(result.current.isLoading).toBe(false);
  });

  it('sem paciente, o aviso não chama o resumo', async () => {
    const { canal } = montar(null);
    await passar(0);

    canal.emitirAviso(AVISO.ANAMNESE.ENVIO_ALTERADO, 'e1');
    await passar(1000);

    expect(perfilClinicoApi.resumo).not.toHaveBeenCalled();
  });
});
