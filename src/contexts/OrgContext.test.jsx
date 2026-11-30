import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../services/api';
import * as sonda from '../utils/authMeProbe';
import { OrgProvider, useOrg } from './OrgContext';

vi.mock('../services/api', () => ({ getOrgId: vi.fn(), setOrgId: vi.fn() }));
vi.mock('../utils/authMeProbe', () => {
  return { invalidateAuthMeCache: vi.fn() };
});

const CLINICA_A = 'aaaaaaaa-1111-4222-8333-444444444444';
const CLINICA_B = 'bbbbbbbb-5555-4666-8777-888888888888';

const RESPOSTA_ME = {
  papel: 'SECRETARIA', roleUserId: 'vinculo', roleNome: 'Recepcao', perfilNome: 'Balcao',
  permissoes: ['PACIENTE_VER'], apareceNaAgenda: true, fusoHorario: 'America/Rio_Branco',
};
const SEM_AUTORIZACAO = {
  papel: null, roleUserId: '', roleNome: '', perfilNome: '',
  permissoes: [], apareceNaAgenda: null, fusoHorario: null,
};

function abrirComClinicaSalva() {
  localStorage.setItem('procedi_org_id', CLINICA_A);
  const { result } = renderHook(() => useOrg(), { wrapper: OrgProvider });
  const agir = (passo) => act(() => passo(result.current));
  return { ctx: () => result.current, agir };
}

function aplicarMe({ agir }) {
  agir((c) => {
    c.setPapel(RESPOSTA_ME.papel);
    c.setRoleUserId(RESPOSTA_ME.roleUserId);
    c.setRoleNome(RESPOSTA_ME.roleNome);
    c.setPerfilNome(RESPOSTA_ME.perfilNome);
    c.setPermissoes(RESPOSTA_ME.permissoes);
    c.setApareceNaAgenda(RESPOSTA_ME.apareceNaAgenda);
    c.setFusoHorario(RESPOSTA_ME.fusoHorario);
    c.setContextStatus('ready');
  });
}

describe('OrgProvider: o que sobrevive quando a clínica é (re)informada', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('a mesma clínica confirmada depois do /me mantém tudo e só acrescenta o slug', () => {
    const tela = abrirComClinicaSalva();
    expect(tela.ctx()).toMatchObject({ orgId: CLINICA_A, contextStatus: 'idle' });
    aplicarMe(tela);
    vi.clearAllMocks();

    tela.agir((c) => c.setOrgId(CLINICA_A, 'clinica-top'));

    expect(tela.ctx()).toMatchObject({
      ...RESPOSTA_ME, orgId: CLINICA_A, orgSlug: 'clinica-top', contextStatus: 'ready',
    });
    expect(localStorage.getItem('procedi_org_slug')).toBe('clinica-top');
    expect(localStorage.getItem('procedi_papel')).toBe('SECRETARIA');
    expect(api.setOrgId).not.toHaveBeenCalled();
    expect(sonda.invalidateAuthMeCache).not.toHaveBeenCalled();
  });

  it('a confirmação que chega antes do /me não encerra nem reinicia o carregamento', () => {
    const tela = abrirComClinicaSalva();
    tela.agir((c) => {
      c.setContextStatus('loading');
      c.setFusoHorario('America/Rio_Branco');
    });
    vi.clearAllMocks();

    tela.agir((c) => c.setOrgId(CLINICA_A, 'clinica-top'));

    expect(tela.ctx()).toMatchObject({
      orgId: CLINICA_A, orgSlug: 'clinica-top', contextStatus: 'loading',
      fusoHorario: 'America/Rio_Branco',
    });
    expect(sonda.invalidateAuthMeCache).not.toHaveBeenCalled();

    aplicarMe(tela);
    expect(tela.ctx()).toMatchObject({ ...RESPOSTA_ME, contextStatus: 'ready' });
  });

  it('outra clínica zera a autorização, volta a carregar e descarta o cache do /me', () => {
    const tela = abrirComClinicaSalva();
    tela.agir((c) => c.setOrgId(CLINICA_A, 'clinica-top'));
    aplicarMe(tela);
    vi.clearAllMocks();

    tela.agir((c) => c.setOrgId(CLINICA_B));

    expect(tela.ctx()).toMatchObject({
      ...SEM_AUTORIZACAO, orgId: CLINICA_B, contextStatus: 'loading',
    });
    expect(localStorage.getItem('procedi_org_id')).toBe(CLINICA_B);
    expect(localStorage.getItem('procedi_org_slug')).toBeNull();
    expect(api.setOrgId.mock.calls).toEqual([[CLINICA_B], [CLINICA_B], [CLINICA_B]]);
    expect(sonda.invalidateAuthMeCache).toHaveBeenCalledTimes(1);
  });

  it('depois de sair, entrar na mesma clínica recarrega sem reaproveitar permissões', () => {
    const tela = abrirComClinicaSalva();
    tela.agir((c) => c.setOrgId(CLINICA_A, 'clinica-top'));
    aplicarMe(tela);
    vi.clearAllMocks();

    tela.agir((c) => c.clearOrgSession());

    expect(tela.ctx()).toMatchObject({
      ...SEM_AUTORIZACAO, orgId: '', orgSlug: '', contextStatus: 'idle',
    });
    for (const chave of ['org_id', 'org_slug', 'papel', 'role_user_id_v2']) {
      expect(localStorage.getItem(`procedi_${chave}`)).toBeNull();
    }
    expect(api.setOrgId.mock.calls).toEqual([[''], ['']]);
    expect(sonda.invalidateAuthMeCache).toHaveBeenCalledTimes(1);

    tela.agir((c) => c.setOrgId(CLINICA_A));

    expect(tela.ctx()).toMatchObject({
      ...SEM_AUTORIZACAO, orgId: CLINICA_A, orgSlug: '', contextStatus: 'loading',
    });
    expect(sonda.invalidateAuthMeCache).toHaveBeenCalledTimes(2);
  });
});
