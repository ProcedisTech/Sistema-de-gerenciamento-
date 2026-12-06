// Perfil do paciente v3 (S2/R1): lançamento retroativo mostra e ordena pela data do ATENDIMENTO (horaInicio), não pela criação.
import { describe, it, expect } from 'vitest';
import { resolverFotosEPlanos } from './planoGaleriaResolver.js';
import { sortProcedimentosPorCriadoEmDesc, nestProcedimentosTimeline } from '../components/patients/procedureTimelineUtils.js';

const FUSO = 'America/Sao_Paulo';
// Lançado hoje (criadoEm 20/11) para um atendimento de 05/11 às 23:30 de Brasília (06/11 02:30Z).
const retroativo = { id: 'pf-retro', criadoEm: '2026-11-20T15:00:00Z', horaInicio: '2026-11-06T02:30:00Z', procedimentoNome: 'Toxina' };
const recente = { id: 'pf-rec', criadoEm: '2026-11-15T13:00:00Z', horaInicio: '2026-11-15T13:00:00Z', procedimentoNome: 'Peeling' };
const semHora = { id: 'pf-sem', criadoEm: '2026-11-10T13:00:00Z', procedimentoNome: 'Laser' };

describe('Atendimentos Sem Plano — data do atendimento', () => {
  it('usa horaInicio no fuso da clínica, com recuo para criadoEm', () => {
    const { atendimentosAvulsos } = resolverFotosEPlanos([], [], [retroativo, recente, semHora], FUSO);
    const datas = atendimentosAvulsos.map((a) => [a.dataISO, a.horaInicio]);
    expect(datas).toEqual([
      ['2026-11-15', '10:00'],
      ['2026-11-10', '10:00'],
      ['2026-11-05', '23:30'],
    ]);
  });
});

describe('Prontuário — ordem pela data do atendimento', () => {
  it('lançamento retroativo vai para o dia em que aconteceu', () => {
    expect(sortProcedimentosPorCriadoEmDesc([retroativo, recente, semHora]).map((p) => p.id)).toEqual([
      'pf-rec',
      'pf-sem',
      'pf-retro',
    ]);
    expect(nestProcedimentosTimeline([retroativo, recente, semHora]).map((p) => p.id)).toEqual([
      'pf-rec',
      'pf-sem',
      'pf-retro',
    ]);
  });
});
