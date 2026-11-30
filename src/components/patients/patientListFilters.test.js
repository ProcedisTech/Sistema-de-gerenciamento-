import { describe, expect, it, vi } from 'vitest';
import {
  PATIENT_FILTER_DEFINITIONS,
  clearAllPatientFilters,
  resolveActiveKpiCardAfterToggle,
  resolveActiveKpiCardFromFilters,
} from './patientListFilters.js';

const semFiltros = () => ({
  quickFilter: 'todos',
  ehNovoFilter: false, ehAniversarianteFilter: false,
  statusPlanoFilter: '',
  isSearching: false,
  semAgendamentoFuturoFilter: false, anamneseDesatualizadaFilter: false,
  patientListSortBy: 'nome-asc',
  semRetornoFilter: false,
});

const comFiltros = (extra) => ({ ...semFiltros(), ...extra });
const definicaoDoCard = (card) => PATIENT_FILTER_DEFINITIONS.find((d) => d.kpiCardId === card);
const definicaoPorId = (id) => PATIENT_FILTER_DEFINITIONS.find((d) => d.id === id);

describe('card de KPI destacado a partir dos filtros ligados', () => {
  it('nada ligado: nenhum card', () => {
    expect(resolveActiveKpiCardFromFilters(semFiltros())).toBeNull();
  });

  it('só "sem agendamento futuro" ligado: card risco', () => {
    expect(resolveActiveKpiCardFromFilters(comFiltros({ semAgendamentoFuturoFilter: true }))).toBe('risco');
  });

  it('só plano ativo ligado: card planos', () => {
    expect(resolveActiveKpiCardFromFilters(comFiltros({ statusPlanoFilter: 'plano_ativo' }))).toBe('planos');
  });

  it('só novos ligado: card novos', () => {
    expect(resolveActiveKpiCardFromFilters(comFiltros({ ehNovoFilter: true }))).toBe('novos');
  });

  it('só aniversariantes ligado: card aniversariantes', () => {
    expect(resolveActiveKpiCardFromFilters(comFiltros({ ehAniversarianteFilter: true }))).toBe('aniversariantes');
  });

  it('dois filtros com card ligados juntos: nenhum card em destaque', () => {
    const ctx = comFiltros({ semAgendamentoFuturoFilter: true, statusPlanoFilter: 'plano_ativo' });
    expect(resolveActiveKpiCardFromFilters(ctx)).toBeNull();
  });

  it('filtro único que não tem card (sem plano, anamnese, menor): nenhum card', () => {
    expect(resolveActiveKpiCardFromFilters(comFiltros({ statusPlanoFilter: 'sem_plano' }))).toBeNull();
    expect(resolveActiveKpiCardFromFilters(comFiltros({ anamneseDesatualizadaFilter: true }))).toBeNull();
    expect(resolveActiveKpiCardFromFilters(comFiltros({ quickFilter: 'menor' }))).toBeNull();
  });
});

describe('card de KPI logo depois de marcar ou desmarcar um filtro', () => {
  it('desmarcar o único filtro ligado zera o card, mesmo com o ctx ainda desatualizado', () => {
    const ctx = comFiltros({ statusPlanoFilter: 'plano_ativo' });
    expect(resolveActiveKpiCardAfterToggle(ctx, definicaoDoCard('planos'), false)).toBeNull();
  });

  it('marcar um filtro com ctx limpo devolve o card dele', () => {
    expect(resolveActiveKpiCardAfterToggle(semFiltros(), definicaoDoCard('risco'), true)).toBe('risco');
    expect(resolveActiveKpiCardAfterToggle(semFiltros(), definicaoDoCard('novos'), true)).toBe('novos');
  });

  it('marcar um segundo filtro enquanto já há outro ligado: sem card', () => {
    const ctx = comFiltros({ ehNovoFilter: true });
    expect(resolveActiveKpiCardAfterToggle(ctx, definicaoDoCard('risco'), true)).toBeNull();
  });

  it('desmarcar um dos dois ligados deixa o card do que sobrou', () => {
    const ctx = comFiltros({ ehNovoFilter: true, ehAniversarianteFilter: true });
    expect(resolveActiveKpiCardAfterToggle(ctx, definicaoDoCard('novos'), false)).toBe('aniversariantes');
  });

  it('marcar filtro sem card, sozinho, não destaca card', () => {
    expect(resolveActiveKpiCardAfterToggle(semFiltros(), definicaoPorId('sem_plano'), true)).toBeNull();
  });
});

describe('limpar todos os filtros', () => {
  it('chama cada setter com o valor neutro, inclusive o de agendamento futuro', () => {
    const setQuickFilter = vi.fn();
    const setEhNovoFilter = vi.fn();
    const setStatusPlanoFilter = vi.fn();
    const setEhAniversarianteFilter = vi.fn();
    const setSemAgendamentoFuturoFilter = vi.fn();
    const setAnamneseDesatualizadaFilter = vi.fn();
    const ctx = {
      ...semFiltros(),
      setQuickFilter,
      setEhNovoFilter,
      setStatusPlanoFilter,
      setEhAniversarianteFilter,
      setSemAgendamentoFuturoFilter,
      setAnamneseDesatualizadaFilter,
    };
    clearAllPatientFilters(ctx);
    const chamadas = [
      [setQuickFilter, 'todos'],
      [setEhNovoFilter, false],
      [setStatusPlanoFilter, ''],
      [setEhAniversarianteFilter, false],
      [setSemAgendamentoFuturoFilter, false],
      [setAnamneseDesatualizadaFilter, false],
    ];
    chamadas.forEach(([setter, neutro]) => expect(setter.mock.calls).toEqual([[neutro]]));
  });

  it('não quebra quando o ctx não traz setters', () => {
    expect(() => clearAllPatientFilters(semFiltros())).not.toThrow();
  });
});
