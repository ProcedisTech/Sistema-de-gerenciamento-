import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarAvisosFalsos } from '../../test/avisosFalsos.jsx';
import { useAtendimentoServidor } from './useAtendimentoServidor.js';

vi.mock('../../services/api', () => ({
  atendimentosApi: {
    abrir: vi.fn(),
    minhas: vi.fn(),
    detalhe: vi.fn(),
    substituirPeloPlano: vi.fn(),
    encerrar: vi.fn(),
  },
}));

const { atendimentosApi } = await import('../../services/api');

const consulta = { id: 'c-1', pacienteId: 'p-maria', status: 'aberto', modulo: 'hub', itens: [] };

async function assentar() {
  await act(async () => {
    for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0));
  });
}

async function comConsultaAberta(pacienteDaTela) {
  const avisos = criarAvisosFalsos();
  const base = {
    habilitado: true,
    orgId: 'org-1',
    userId: 'u-1',
    emConsulta: true,
    pacienteId: 'p-maria',
    procedimentosSessao: [],
    aparelho: { setProcedimentosSessao: vi.fn() },
  };
  const r = renderHook((p) => useAtendimentoServidor(p), { initialProps: base, wrapper: avisos.Wrapper });
  await assentar();
  await act(async () => {
    await r.result.current.abrir({ pacienteId: 'p-maria' });
  });
  await assentar();
  r.rerender({ ...base, pacienteId: pacienteDaTela, emConsulta: pacienteDaTela === 'p-maria' });
  await assentar();
  return r;
}

describe('useAtendimentoServidor · substituirPeloPlano com a consulta de outro paciente', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.mocked(atendimentosApi.minhas).mockResolvedValue([]);
    vi.mocked(atendimentosApi.abrir).mockResolvedValue(consulta);
    vi.mocked(atendimentosApi.substituirPeloPlano).mockResolvedValue({ ...consulta, itens: [] });
  });
  afterEach(() => vi.clearAllMocks());

  it('paciente da tela diferente da consulta: não grava', async () => {
    const { result } = await comConsultaAberta('p-outro');
    expect(result.current.atual?.id).toBe('c-1');
    let r;
    await act(async () => {
      r = await result.current.substituirPeloPlano({ planejamentoId: 'pl-1' });
    });
    expect(r).toBeNull();
    expect(atendimentosApi.substituirPeloPlano).not.toHaveBeenCalled();
  });

  it('mesmo paciente: grava', async () => {
    const { result } = await comConsultaAberta('p-maria');
    await act(async () => {
      await result.current.substituirPeloPlano({ planejamentoId: 'pl-1' });
    });
    expect(atendimentosApi.substituirPeloPlano).toHaveBeenCalledWith('c-1', { planejamentoId: 'pl-1' });
  });
});
