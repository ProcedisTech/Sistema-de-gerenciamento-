import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Sessão vencida no /me do contexto: renova o acesso no máximo 1 vez e nunca entra em loop.
 * O api.js é o real (é ele que classifica a renovação e avisa na falha definitiva); só o supabase é falso.
 */
const sessao = vi.hoisted(() => ({ token: 'tok-velho' }));

vi.mock('../../lib/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: { access_token: sessao.token } }, error: null })),
      refreshSession: vi.fn(),
    },
  },
}));

import { supabase } from '../../lib/supabaseClient';
import { setOrgId } from '../../services/api.js';
import { OrgProvider, useOrg } from '../../contexts/OrgContext';
import { useContextoOrgMe, TIMEOUT_ME_MS } from './useContextoOrgMe';
import { ContextoClinicaTela } from '../system/ContextoClinicaGate.jsx';
import { estadoGateContexto } from '../system/estadoGateContexto.js';

const ORG = '330e8b5c-8687-48dd-a534-d12aea1d5cd7';
const AVISO = { scope: 'local', motivo: 'renovacao' };

let org;
const guardar = (atual) => { org = atual; };

function Hook() {
  useContextoOrgMe({ authReady: true, isLoggedIn: true });
  return null;
}

function Tela() {
  const atual = useOrg();
  React.useLayoutEffect(() => guardar(atual));
  const estado = estadoGateContexto({ orgId: atual.orgId, contextStatus: atual.contextStatus });
  if (!estado) return <div data-testid="shell">{atual.permissoes.join(',')}</div>;
  return <ContextoClinicaTela estado={estado} onTentarDeNovo={atual.recarregarContextoOrg} onSair={() => {}} />;
}

const arvore = (comHook) => (
  <OrgProvider>
    {comHook ? <Hook /> : null}
    <Tela />
  </OrgProvider>
);

const resposta = (status, corpo = {}) => ({ ok: status === 200, status, json: async () => corpo });
const contexto = () => resposta(200, { organizacaoId: ORG, fusoHorario: 'America/Sao_Paulo', permissoes: ['PACIENTE_VER'] });

const renovacaoOk = () => {
  sessao.token = 'tok-novo';
  return { data: { session: { access_token: 'tok-novo' } }, error: null };
};
const renovacaoFalha = (error) => ({ data: { session: null }, error });
const recusada = () => new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found');

function adiada() {
  let resolver;
  const promise = new Promise((r) => { resolver = r; });
  return { promise, resolver };
}

const passar = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe('useContextoOrgMe — sessão vencida', () => {
  let fetchMe;
  const expirou = vi.fn();
  const avisos = () => expirou.mock.calls.map(([e]) => e.detail);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.clear();
    localStorage.setItem('procedi_org_id', ORG);
    setOrgId(ORG);
    sessao.token = 'tok-velho';
    supabase.auth.refreshSession.mockReset();
    expirou.mockClear();
    window.addEventListener('auth:expired', expirou);
    fetchMe = vi.fn(async () => resposta(401));
    vi.stubGlobal('fetch', fetchMe);
  });

  afterEach(() => {
    cleanup();
    window.removeEventListener('auth:expired', expirou);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  /** Um minuto depois nada novo saiu: nem outro /me, nem outra renovação, nem outro aviso. */
  async function semLoop({ me, renovacoes, eventos }) {
    for (const ms of [0, 60000]) {
      await passar(ms);
      expect(fetchMe).toHaveBeenCalledTimes(me);
      expect(supabase.auth.refreshSession).toHaveBeenCalledTimes(renovacoes);
      expect(avisos()).toEqual(Array(eventos).fill(AVISO));
    }
  }

  it('401 e renovação recusada: renova 1 vez, avisa a saída e não pede o /me de novo', async () => {
    supabase.auth.refreshSession.mockImplementation(async () => renovacaoFalha(recusada()));
    render(arvore(true));
    await semLoop({ me: 1, renovacoes: 1, eventos: 1 });
    expect(org.contextStatus).toBe('error');
  });

  it('401, renovou e 401 de novo: avisa a saída, com 1 renovação só e 2 /me', async () => {
    supabase.auth.refreshSession.mockImplementation(async () => renovacaoOk());
    render(arvore(true));
    await semLoop({ me: 2, renovacoes: 1, eventos: 1 });
    expect(fetchMe.mock.calls.map(([, init]) => init.headers.Authorization)).toEqual(['Bearer tok-velho', 'Bearer tok-novo']);
    expect(org.contextStatus).toBe('error');
  });

  it('401, renovou e 200: o contexto carrega sem sair', async () => {
    supabase.auth.refreshSession.mockImplementation(async () => renovacaoOk());
    fetchMe.mockImplementation(async (_url, init) => (
      init.headers.Authorization === 'Bearer tok-novo' ? contexto() : resposta(401)
    ));
    render(arvore(true));
    await semLoop({ me: 2, renovacoes: 1, eventos: 0 });
    expect(org.contextStatus).toBe('ready');
    expect(screen.getByTestId('shell').textContent).toBe('PACIENTE_VER');
  });

  it('500 no /me: não renova e fica no "Tentar de novo"', async () => {
    fetchMe.mockImplementation(async () => resposta(500));
    render(arvore(true));
    await semLoop({ me: 1, renovacoes: 0, eventos: 0 });
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('401 com renovação sem rede: não sai e fica no "Tentar de novo"', async () => {
    supabase.auth.refreshSession.mockImplementation(async () => renovacaoFalha(new AuthRetryableFetchError('offline', 0)));
    render(arvore(true));
    await semLoop({ me: 1, renovacoes: 1, eventos: 0 });
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('desmontado durante a renovação: nada acontece quando ela termina', async () => {
    const d = adiada();
    supabase.auth.refreshSession.mockImplementation(() => d.promise);
    const tela = render(arvore(true));
    await passar();
    expect(supabase.auth.refreshSession).toHaveBeenCalledTimes(1);
    tela.rerender(arvore(false));
    await act(async () => { d.resolver(renovacaoOk()); });
    await semLoop({ me: 1, renovacoes: 1, eventos: 0 });
    expect(org.contextStatus).toBe('loading');
  });

  it('renovação pendurada: o limite do /me vale para ela e aparece o "Tentar de novo"', async () => {
    const d = adiada();
    supabase.auth.refreshSession.mockImplementation(() => d.promise);
    render(arvore(true));
    await passar(TIMEOUT_ME_MS - 1);
    expect(org.contextStatus).toBe('loading');
    await passar(2);
    expect(org.contextStatus).toBe('error');
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    // Solta a renovação compartilhada do api.js; a resposta atrasada não gera outro /me.
    await act(async () => { d.resolver(renovacaoOk()); });
    await semLoop({ me: 1, renovacoes: 1, eventos: 0 });
  });
});

describe('ContextoClinicaTela — "Sair"', () => {
  afterEach(cleanup);

  it.each(['erro', 'semClinica'])('%s: o "Sair" chama onSair (sem argumentos) e não tenta de novo', (estado) => {
    const onSair = vi.fn();
    const onTentarDeNovo = vi.fn();
    render(<ContextoClinicaTela estado={estado} onTentarDeNovo={onTentarDeNovo} onSair={onSair} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    expect(onSair.mock.calls).toEqual([[]]);
    expect(onTentarDeNovo).not.toHaveBeenCalled();
  });
});
