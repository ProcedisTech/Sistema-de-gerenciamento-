/** Tela de erro do contexto da clínica no app real: "Sair" leva ao login; sessão vencida de vez também. */
import { screen, waitFor } from '@testing-library/react';
import { AuthApiError } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { limparAmbienteSnapshot } from '../test/snapshotConsulta.jsx';
import { TIMEOUT, assentarMuito, clicarBotao, montarApp } from '../test/consulta/appConsulta.jsx';
import { ORG_ID, ROLE_USER_ID } from '../test/encerrar/servidorEncerrarFalso.js';
import { ultimoRoteador } from '../test/rotas/montarComRoteador.jsx';
import { sessaoFalsa } from '../test/rotas/supabaseComEstado.js';
import { supabase } from '../lib/supabaseClient.js';
import { MENSAGEM_SESSAO_EXPIRADA } from '../services/api.js';
import { caminhos } from '../rotas/caminhos.js';

vi.mock('../lib/supabaseClient.js', async () => (await import('../test/rotas/supabaseComEstado.js')).supabaseComEstado());
vi.mock('../contexts/AvisosProvider.jsx', async () => (await import('../test/consulta/canalAvisosTeste.jsx')).avisosProviderFalso());

const ME_OK = {
  id: 'usr-1',
  nomeCompleto: 'Beatriz Lima',
  organizacaoId: ORG_ID,
  roleUserId: ROLE_USER_ID,
  perfilAcessoCodigo: 'DONO',
  permissoes: [],
  fusoHorario: 'America/Sao_Paulo',
};

/** O /me da entrada (sem X-Org-Id) passa; o do contexto da clínica (com X-Org-Id) falha com `status`. */
async function montarComContextoFalhando(status) {
  const doContexto = vi.fn();
  await montarApp({
    rotas: [['GET', /^\/api\/auth\/me$/, ({ headers }) => {
      if (!headers['x-org-id']) return ME_OK;
      doContexto();
      return { status, corpo: { message: 'x' } };
    }]],
  });
  await assentarMuito(4);
  return doContexto;
}

async function esperarLogin() {
  expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
}

describe('AppRefactored — saída pela tela de erro do contexto', () => {
  beforeEach(() => sessaoFalsa.definir('usr-1'));
  afterEach(() => {
    limparAmbienteSnapshot();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('/me do contexto com 500: o clique em "Sair" encerra a sessão e leva ao login', async () => {
    await montarComContextoFalhando(500);
    expect(screen.getByText('Não foi possível carregar os dados da clínica.')).toBeTruthy();
    clicarBotao('Sair');
    await assentarMuito(8);
    await esperarLogin();
    await waitFor(() => expect(ultimoRoteador().state.location.pathname).toBe(caminhos.entrar()));
    expect(sessionStorage.getItem('procedi_saida_manual')).toBe('1');
    expect((await supabase.auth.getSession()).data.session).toBeNull();
  }, TIMEOUT);

  it('/me do contexto com 401 e renovação recusada: renova 1 vez e cai no login com "sessão expirada"', async () => {
    const renovar = vi.fn(async () => ({
      data: { session: null },
      error: new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found'),
    }));
    supabase.auth.refreshSession = renovar;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const doContexto = await montarComContextoFalhando(401);
    await assentarMuito(8);
    await esperarLogin();
    expect(screen.getByText(MENSAGEM_SESSAO_EXPIRADA)).toBeTruthy();
    expect(renovar).toHaveBeenCalledTimes(1);
    expect(doContexto).toHaveBeenCalledTimes(1);
  }, TIMEOUT);
});
