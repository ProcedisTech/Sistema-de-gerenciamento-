import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAgendaPage } from './useAgendaPage';

const ENVELOPE = {
  seguirHorarioClinica: false,
  turnos: [
    { diaSemana: 1, ativo: true, horaInicio: '09:00', horaFim: '17:00' },
  ],
  gradeClinica: [],
};

const state = vi.hoisted(() => ({
  org: {
    orgId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    roleUserId: 'prof-1',
    roleNome: 'Dra. Ana',
    apareceNaAgenda: true,
    fusoHorario: 'America/Sao_Paulo',
  },
  equipeList: vi.fn(),
  dispBuscar: vi.fn(),
  horariosOrg: vi.fn(),
}));

vi.mock('../../contexts/OrgContext', () => ({ useOrg: () => state.org }));
vi.mock('../../contexts/useDisponibilidadeRevision.js', () => ({
  useDisponibilidadeRevision: () => ({ bumpRevision: vi.fn() }),
}));
vi.mock('../../contexts/useToast.js', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));
vi.mock('../../hooks/usePapel', () => ({
  usePapel: () => ({
    isNivel1: false,
    canEncaixarForaDisp: false,
    canSeeAgendaMulti: true,
    canSeeAgendaPropria: true,
  }),
}));
vi.mock('../../hooks/useProcedimentosOptions', () => ({
  useProcedimentosOptions: () => ({ options: [] }),
}));
vi.mock('./ConfirmacaoForaDispModal', () => ({
  useConfirmacaoForaDisp: () => ({ modal: null, abrirConfirmacao: vi.fn() }),
}));
vi.mock('../../services/api', () => ({
  agendasApi: { byProfissional: vi.fn().mockResolvedValue([]) },
  anamneseApi: {},
  catalogosApi: {},
  confirmacaoApi: {},
  disponibilidadeApi: {
    buscar: (...args) => state.dispBuscar(...args),
  },
  equipeApi: { list: (...args) => state.equipeList(...args) },
  getApiErrorToastMessage: () => 'Erro',
  isAbortError: () => false,
  organizacoesHorariosApi: {
    buscar: (...args) => state.horariosOrg(...args),
  },
  pacientesApi: {},
  planejamentosApi: {},
  procedimentosApi: {},
}));

describe('useAgendaPage · envelope da API', () => {
  beforeEach(() => {
    state.dispBuscar.mockReset();
    state.dispBuscar.mockResolvedValue(ENVELOPE);
    state.horariosOrg.mockResolvedValue([
      { diaSemana: 1, horaInicio: '08:00', horaFim: '18:00', ativo: true },
    ]);
    state.equipeList.mockResolvedValue([
      { roleUserId: 'prof-1', nome: 'Ana', apareceNaAgenda: true },
    ]);
  });

  it('exporta disponibilidades normalizadas (lista), não o envelope cru', async () => {
    const { result } = renderHook(() => useAgendaPage({ authEnabled: true }));
    await waitFor(() => expect(result.current.equipeList).toHaveLength(1));

    await act(async () => {
      await result.current.invalidateDisponibilidade({ roleUserId: 'prof-1' });
    });

    await waitFor(() => {
      const lista = result.current.disponibilidades['prof-1'];
      expect(Array.isArray(lista)).toBe(true);
      expect(lista).toEqual(ENVELOPE.turnos);
    });
  });
});