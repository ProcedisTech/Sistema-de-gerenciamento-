/**
 * Hub da consulta (AppRefactored real): o GET /termos/resolucao leva o id do item do plano na mesma posição do
 * catálogo; item avulso vai como "null", e consulta só com avulso não leva o parâmetro.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { limparAmbienteSnapshot } from '../snapshotConsulta.jsx';
import { IDS, agendaDto } from '../encerrar/cenariosEncerrar.js';
import { limparMidia } from '../encerrar/ambienteMidia.js';
import {
  ATENDIMENTO_ID,
  TIMEOUT,
  assentarMuito,
  consultaDto,
  iniciarPeloPaciente,
  montarApp,
} from './appConsulta.jsx';

vi.mock('../../lib/supabaseClient.js', async () => (await import('../encerrar/servidorEncerrarFalso.js')).supabaseFalso());
vi.mock('../../contexts/AvisosProvider.jsx', async () => (await import('./canalAvisosTeste.jsx')).avisosProviderFalso());

const ITEM_DO_PLANO = 'e0000000-0000-4000-8000-000000000002';
const itemConsulta = (ordem, catalogoProcedimentoSaudeId, planejamentoItemId) => ({
  id: `i-${ordem + 1}`,
  ordem,
  agendaId: null,
  agendaTipoProcedimentoCodigo: null,
  agendaProcedimentoFeitoOrigemId: null,
  catalogoProcedimentoSaudeId,
  procedimentoNome: `Procedimento ${ordem + 1}`,
  planejamentoItemId,
  nomeLivre: null,
  observacaoExecucao: null,
  orientacoes: null,
});

async function resolucoesNoHub(itens) {
  const consultas = [];
  const estado = { dto: consultaDto({ agendaPrincipalId: IDS.AGENDA_1, itens, termos: [] }) };
  await montarApp({
    agendas: [agendaDto({ id: IDS.AGENDA_1 })],
    rotas: [
      ['POST', /^\/api\/v1\/atendimentos$/, () => estado.dto],
      ['GET', new RegExp(`^/api/v1/atendimentos/${ATENDIMENTO_ID}$`), () => estado.dto],
      ['GET', /^\/api\/v1\/termos\/resolucao$/, ({ query }) => {
        consultas.push(new URLSearchParams(query));
        return { faltantes: [], termosExigidos: [], procedimentosSemVinculo: [] };
      }],
    ],
  });
  await iniciarPeloPaciente();
  await assentarMuito();
  return consultas.filter((q) => q.get('atendimentoId') === ATENDIMENTO_ID);
}

/** catálogo -> valor na mesma posição de planejamentoItemIds. */
const pares = (q) => {
  const ids = q.get('planejamentoItemIds').split(',');
  return Object.fromEntries(q.getAll('catalogoProcedimentoSaudeIds').map((cat, i) => [cat, ids[i]]));
};

describe('hub da consulta: resolução de termos leva o id do item do plano', () => {
  afterEach(() => {
    limparMidia();
    limparAmbienteSnapshot();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('avulso + item do plano: o id do item vai na posição do catálogo dele', async () => {
    const consultas = await resolucoesNoHub([
      itemConsulta(0, IDS.CATALOGO_1, null),
      itemConsulta(1, IDS.CATALOGO_2, ITEM_DO_PLANO),
    ]);
    const comItem = consultas.filter((q) => q.has('planejamentoItemIds'));
    expect(comItem.length).toBeGreaterThan(0);
    expect(pares(comItem.at(-1))).toEqual({ [IDS.CATALOGO_1]: 'null', [IDS.CATALOGO_2]: ITEM_DO_PLANO });
  }, TIMEOUT);

  it('só avulso: nenhum pedido leva planejamentoItemIds', async () => {
    const consultas = await resolucoesNoHub([itemConsulta(0, IDS.CATALOGO_1, null)]);
    expect(consultas.length).toBeGreaterThan(0);
    expect(consultas.filter((q) => q.has('planejamentoItemIds'))).toHaveLength(0);
  }, TIMEOUT);
});
