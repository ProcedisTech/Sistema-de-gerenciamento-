import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarAvisosFalsos } from '../../test/avisosFalsos.jsx';
import {
  esquecerMarcaDeRemocao,
  itensMarcadosParaRemover,
  marcarItemRemovidoPelaPessoa,
} from '../consulta/consultaServidor.js';
import { useAtendimentoServidor } from './useAtendimentoServidor.js';

vi.mock('../../services/api', () => ({
  atendimentosApi: {
    abrir: vi.fn(),
    minhas: vi.fn(),
    detalhe: vi.fn(),
    trocarModulo: vi.fn(),
    novoItem: vi.fn(),
    alterarItem: vi.fn(),
    removerItem: vi.fn(),
    substituirPeloPlano: vi.fn(),
    encerrar: vi.fn(),
  },
}));

const { atendimentosApi } = await import('../../services/api');

const catA = '11111111-1111-4111-8111-111111111111';
const catB = 'ae05fd5a-3362-46ff-9c0f-2846190ccb87';
const catC = '33333333-3333-4333-8333-333333333333';
const itemSrv = (id, ordem, cat) => ({
  id, ordem, agendaId: null, catalogoProcedimentoSaudeId: cat, nomeLivre: null, observacaoExecucao: '', orientacoes: null,
});
const linha = (id, uid, cat) => ({ itemId: id, _uid: uid, catalogoProcedimentoSaudeId: cat, nomeProcedimento: uid, observacoesExecucao: '' });

const esperar = (ms) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });

async function montar() {
  const consulta = {
    id: 'c-1', pacienteId: 'pac-1', status: 'aberto', modulo: 'procedimento',
    itens: [itemSrv('srv-a', 0, catA), itemSrv('srv-b', 1, catB)],
  };
  vi.mocked(atendimentosApi.detalhe).mockResolvedValue(consulta);
  const props = {
    habilitado: true, orgId: 'org-1', userId: 'u-1', emConsulta: true, pacienteId: 'pac-1',
    procedimentosSessao: [linha('srv-a', 'uid-a', catA), linha('srv-b', 'uid-b', catB)],
    aparelho: { setProcedimentosSessao: vi.fn() },
  };
  const { result, rerender } = renderHook((p) => useAtendimentoServidor(p), {
    initialProps: props, wrapper: criarAvisosFalsos().Wrapper,
  });
  await act(async () => { result.current.adotar(consulta); });
  await esperar(50);
  return { props, rerender };
}

describe('useAtendimentoServidor — remoção só com marca da pessoa', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    vi.mocked(atendimentosApi.minhas).mockResolvedValue([]);
    vi.mocked(atendimentosApi.removerItem).mockResolvedValue({});
    vi.mocked(atendimentosApi.alterarItem).mockResolvedValue({});
    vi.mocked(atendimentosApi.novoItem).mockResolvedValue(itemSrv('srv-c', 2, catC));
  });
  afterEach(() => esquecerMarcaDeRemocao());

  it('(a) linha some da tela sem marca: não apaga no servidor', async () => {
    const { props, rerender } = await montar();
    // Uma linha nova no mesmo render: o PATCH que a linha nova gera (ela assume o item sem linha) é o sinal positivo de que o espelho rodou nesta passada.
    props.procedimentosSessao = [linha('srv-b', 'uid-b', catB), { _uid: 'uid-c', catalogoProcedimentoSaudeId: catC, nomeProcedimento: 'C', observacoesExecucao: '' }];
    rerender({ ...props });
    await waitFor(() => expect(atendimentosApi.alterarItem).toHaveBeenCalled(), { timeout: 3000 });
    await esperar(300);
    expect(atendimentosApi.removerItem).not.toHaveBeenCalled();
  });

  it('(b) com marca antes de tirar a linha: remove 1 vez e a marca é consumida', async () => {
    const { props, rerender } = await montar();
    marcarItemRemovidoPelaPessoa('srv-a');
    props.procedimentosSessao = [linha('srv-b', 'uid-b', catB)];
    rerender({ ...props });
    await esperar(900);
    expect(atendimentosApi.removerItem).toHaveBeenCalledTimes(1);
    expect(atendimentosApi.removerItem).toHaveBeenCalledWith('c-1', 'srv-a');
    expect(itensMarcadosParaRemover().size).toBe(0);
  });

  it('(c) marca de item que continua na tela: não remove e a marca some na passada seguinte', async () => {
    const { props, rerender } = await montar();
    marcarItemRemovidoPelaPessoa('srv-a');
    // nova passada do espelho com as duas linhas ainda presentes
    props.procedimentosSessao = [...props.procedimentosSessao];
    rerender({ ...props });
    await esperar(900);
    expect(itensMarcadosParaRemover().size).toBe(0);
    props.procedimentosSessao = [linha('srv-b', 'uid-b', catB)];
    rerender({ ...props });
    await esperar(900);
    expect(atendimentosApi.removerItem).not.toHaveBeenCalled();
  });
});
