/**
 * Ponta a ponta: a pessoa REMOVE "Limpeza de pele" pela tela (depois de reabrir a consulta como no F5)
 * e o DELETE /itens/i-livre tem de sair. Cadeia: executor marca -> espelho -> fila -> DELETE.
 * Par do teste itemSemAgendaNoF5 (la nada pode sair; aqui exatamente um DELETE tem de sair).
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { limparAmbienteSnapshot } from '../snapshotConsulta.jsx';
import { IDS, agendaDto } from '../encerrar/cenariosEncerrar.js';
import { ATENDIMENTO_ID, TIMEOUT, assentarMuito, clicarBotao, consultaDto, resumoDto, montarApp } from './appConsulta.jsx';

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

describe('a pessoa remove "Limpeza de pele": o DELETE sai', () => {
  afterEach(() => {
    limparAmbienteSnapshot();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('remove pela tela e sai exatamente um DELETE em /itens/i-livre', async () => {
    const principal = item('i-principal', 0, {
      agendaId: IDS.AGENDA_1,
      catalogoProcedimentoSaudeId: IDS.CATALOGO_1,
      procedimentoNome: 'Toxina botulínica',
    });
    const livre = item('i-livre', 1, { nomeLivre: 'Limpeza de pele' });
    const dto = consultaDto({ modulo: 'procedimento', agendaPrincipalId: IDS.AGENDA_1, itens: [principal, livre] });
    const srv = await montarApp({
      view: 'consulta',
      agendas: [agendaDto({ id: IDS.AGENDA_1 })],
      rotas: [
        ['GET', /^\/api\/v1\/atendimentos\/minhas$/, () => [resumoDto(dto)]],
        ['GET', DETALHE, () => dto],
      ],
    });
    clicarBotao('Voltar à consulta de Maria Souza');
    await assentarMuito(4);
    // sinal positivo: tela assentada com os dois itens
    expect(screen.queryAllByText(/Limpeza de pele/).length, 'a tela deveria listar "Limpeza de pele"').toBeGreaterThan(0);

    expect(screen.queryAllByText(/Toxina botulínica/).length, 'o principal deveria estar na tela').toBeGreaterThan(0);

    // a pessoa remove "Limpeza de pele"; se a tela pedir confirmacao, confirma
    fireEvent.click(screen.getAllByRole('button', { name: 'Remover Limpeza de pele' })[0]);
    const dialogo = screen.queryByRole('dialog');
    if (dialogo) {
      await act(async () => {
        fireEvent.click(within(dialogo).getByRole('button', { name: /Apagar|Remover|Confirmar|Excluir/i }));
      });
    }

    const escritasDeItem = () => srv.escritasConsulta.filter((e) => ITEM_DO_SERVIDOR.test(e.path.split('?')[0]));
    // (1) exatamente um DELETE em /itens/i-livre
    await waitFor(
      () => {
        assentarMuito(1);
        expect(escritasDeItem().filter((e) => e.method === 'DELETE' && /\/itens\/i-livre$/.test(e.path.split('?')[0]))).toHaveLength(1);
      },
      { timeout: 15000, interval: 200 },
    );
    await assentarMuito(2);
    const apagou = escritasDeItem().filter((e) => e.method === 'DELETE');
    // (2) nenhum DELETE de outro item (e nenhum repetido)
    expect(apagou, `so o i-livre podia ser apagado; saiu: ${JSON.stringify(apagou)}`).toHaveLength(1);
    // (3) "Limpeza de pele" saiu da tela e o principal continua
    expect(screen.queryAllByText(/Limpeza de pele/), '"Limpeza de pele" deveria ter saido da tela').toHaveLength(0);
    expect(screen.queryAllByText(/Toxina botulínica/).length, 'o principal deveria continuar').toBeGreaterThan(0);
    // (4) nenhum POST de criacao de item
    const criou = escritasDeItem().filter((e) => e.method === 'POST');
    expect(criou, `nenhum POST de criacao de item deveria sair; saiu: ${JSON.stringify(criou)}`).toEqual([]);
  }, TIMEOUT);
});
