/**
 * Item sem agenda no F5: consulta aberta no servidor com 2 procedimentos (um adicionado dentro da consulta, sem agenda).
 * Depois de recarregar e reabrir, a tela NAO pode apagar nem recriar o item que a pessoa nao mexeu.
 * O servidor simulado responde 204 a qualquer DELETE; por isso a prova esta nas escritas registradas, nao so na tela.
 */
import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { limparAmbienteSnapshot } from '../snapshotConsulta.jsx';
import { IDS, agendaDto } from '../encerrar/cenariosEncerrar.js';
import { ATENDIMENTO_ID, TIMEOUT, assentarMuito, clicarBotao, consultaDto, iniciarPeloPaciente, montarApp, resumoDto } from './appConsulta.jsx';

vi.mock('../../lib/supabaseClient.js', async () => (await import('../encerrar/servidorEncerrarFalso.js')).supabaseFalso());
vi.mock('../../contexts/AvisosProvider.jsx', async () => (await import('./canalAvisosTeste.jsx')).avisosProviderFalso());

const DETALHE = new RegExp(`^/api/v1/atendimentos/${ATENDIMENTO_ID}$`);
const ITEM_DO_SERVIDOR = /^\/api\/v1\/atendimentos\/[^/]+\/itens(\/[^/]+)?$/;

const item = (id, ordem, extras) => ({
  id,
  ordem,
  agendaId: null,
  agendaTipoProcedimentoCodigo: null,
  agendaProcedimentoFeitoOrigemId: null,
  catalogoProcedimentoSaudeId: null,
  procedimentoNome: null,
  planejamentoItemId: null,
  nomeLivre: null,
  observacaoExecucao: null,
  ...extras,
});
const LIVRE = item('i-livre', 1, { nomeLivre: 'Limpeza de pele' });

const rotasDe = (estado, comAbrir = false) => [
  ['GET', /^\/api\/v1\/atendimentos\/minhas$/, () => (comAbrir ? [] : [resumoDto(estado.dto)])],
  ['GET', DETALHE, () => estado.dto],
  ...(comAbrir ? [['POST', /^\/api\/v1\/atendimentos$/, () => estado.dto]] : []),
];

/** Deixa o defeito se manifestar: DELETE com espera 0 na entrada e POST fantasma com 700 ms (janela real de 1,3 s). */
async function deixarAssentar() {
  await assentarMuito(4);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1300));
  });
  await assentarMuito(2);
}

async function conferir(srv, itemNaTela = true) {
  // 1) sinal positivo: tela de pe e detalhe lido
  // (entrando pelo cartao a consulta abre no hub, que nao lista os itens: la o sinal da tela e o botao "Encerrar consulta")
  if (itemNaTela) expect(screen.queryAllByText(/Limpeza de pele/).length, 'a tela da consulta deveria estar aberta com os itens').toBeGreaterThan(0);
  else expect(screen.queryAllByRole('button', { name: /Encerrar consulta/ }).length, 'a tela da consulta deveria estar aberta').toBeGreaterThan(0);
  const leuDetalhe = srv.leituras.some((l) => DETALHE.test(l.path.split('?')[0]));
  const abriu = srv.escritasConsulta.some((e) => e.method === 'POST' && /^\/api\/v1\/atendimentos$/.test(e.path));
  expect(leuDetalhe || abriu, 'o detalhe da consulta deveria ter sido lido (ou o abrir chamado)').toBe(true);
  // 2) assentar
  await deixarAssentar();
  // 3) ausencia de escritas de item
  const escritas = srv.escritasConsulta.filter((e) => ITEM_DO_SERVIDOR.test(e.path.split('?')[0]));
  const apagou = escritas.filter((e) => e.method === 'DELETE');
  const criou = escritas.filter((e) => e.method === 'POST');
  expect(apagou, `nenhum DELETE de item deveria sair; saiu: ${JSON.stringify(apagou)}`).toEqual([]);
  expect(criou, `nenhum POST de criacao de item deveria sair; saiu: ${JSON.stringify(criou)}`).toEqual([]);
  // 4) o item continua na tela
  if (itemNaTela) expect(screen.queryAllByText(/Limpeza de pele/).length, '"Limpeza de pele" deveria continuar na tela').toBeGreaterThan(0);
}

describe('item sem agenda depois do F5 (nao pode ser apagado nem recriado)', () => {
  afterEach(() => {
    limparAmbienteSnapshot();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('A1: principal COM agenda + "Limpeza de pele" sem agenda; reabre por "Voltar a consulta"', async () => {
    const principal = item('i-principal', 0, {
      agendaId: IDS.AGENDA_1,
      catalogoProcedimentoSaudeId: IDS.CATALOGO_1,
      procedimentoNome: 'Toxina botulínica',
    });
    const estado = { dto: consultaDto({ modulo: 'procedimento', agendaPrincipalId: IDS.AGENDA_1, itens: [principal, LIVRE] }) };
    const srv = await montarApp({ view: 'consulta', agendas: [agendaDto({ id: IDS.AGENDA_1 })], rotas: rotasDe(estado) });
    clicarBotao('Voltar à consulta de Maria Souza');
    await assentarMuito(4);
    await conferir(srv);
  }, TIMEOUT);

  it('A2: os 2 itens sem agenda (principal avulso + "Limpeza de pele"); reabre por "Voltar a consulta"', async () => {
    const avulso = item('i-avulso', 0, { nomeLivre: 'Peeling químico' });
    const estado = { dto: consultaDto({ modulo: 'procedimento', itens: [avulso, LIVRE] }) };
    const srv = await montarApp({ view: 'consulta', rotas: rotasDe(estado) });
    clicarBotao('Voltar à consulta de Maria Souza');
    await assentarMuito(4);
    await conferir(srv);
  }, TIMEOUT);

  it('B: entrada pelo cartao do paciente, abrir devolve o dto com os 2 itens', async () => {
    const avulso = item('i-avulso', 0, { nomeLivre: 'Peeling químico' });
    const estado = { dto: consultaDto({ modulo: 'procedimento', itens: [avulso, LIVRE] }) };
    const srv = await montarApp({ rotas: rotasDe(estado, true) });
    await iniciarPeloPaciente();
    await conferir(srv, false);
  }, TIMEOUT);
});
