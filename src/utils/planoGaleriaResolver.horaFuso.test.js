// Regressão: a aba "Atendimentos Sem Plano" mostrava a hora 3h à frente porque a hora era
// recortada do texto UTC (slice(11, 16)) enquanto a data já usava o fuso da clínica.
import { describe, it, expect } from 'vitest';
import { resolverFotosEPlanos } from './planoGaleriaResolver.js';

describe('planoGaleriaResolver — hora do atendimento avulso no fuso da clínica', () => {
  it('procedimento avulso: hora de criadoEm convertida para o fuso', () => {
    const pfs = [{ id: 'pf-1', atendimentoId: 'at-1', procedimentoNome: 'Botox', criadoEm: '2026-12-05T18:30:00Z' }];
    const r = resolverFotosEPlanos([], [], pfs, 'America/Sao_Paulo');
    expect(r.atendimentosAvulsos).toHaveLength(1);
    expect(r.atendimentosAvulsos[0].horaInicio).toBe('15:30');
    expect(r.atendimentosAvulsos[0].dataISO).toBe('2026-12-05');
  });

  it('virada de dia: 01:10Z ainda é o dia anterior às 22:10 na clínica', () => {
    const pfs = [{ id: 'pf-2', atendimentoId: 'at-2', procedimentoNome: 'Peeling', criadoEm: '2026-12-06T01:10:00Z' }];
    const r = resolverFotosEPlanos([], [], pfs, 'America/Sao_Paulo');
    expect(r.atendimentosAvulsos[0].horaInicio).toBe('22:10');
    expect(r.atendimentosAvulsos[0].dataISO).toBe('2026-12-05');
  });

  it('foto avulsa: hora de registradoEm convertida para o fuso', () => {
    const fotos = [{ id: 'f-1', categoria: 'avaliacao', agendaId: 'ag-1', dataReferencia: '2026-12-05', registradoEm: '2026-12-05T13:05:00Z' }];
    const r = resolverFotosEPlanos([], fotos, [], 'America/Sao_Paulo');
    expect(r.atendimentosAvulsos[0].horaInicio).toBe('10:05');
  });

  it('texto sem fuso (hora local) é mantido como está', () => {
    const pfs = [{ id: 'pf-3', atendimentoId: 'at-3', procedimentoNome: 'X', horaInicio: '2026-12-05T09:45:00' }];
    const r = resolverFotosEPlanos([], [], pfs, 'America/Sao_Paulo');
    expect(r.atendimentosAvulsos[0].horaInicio).toBe('09:45');
  });
});
