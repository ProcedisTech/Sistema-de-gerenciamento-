// Cartões do hub por permissão e repasse dos itens de plano à resolução de termos.
import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { assentar } from '../../test/snapshotConsulta.jsx';
import { PERMISSOES } from '../../constants/permissoes.js';
import { termosApi } from '../../services/api.js';
import { ConsultaHub } from './ConsultaHub.jsx';

const contexto = vi.hoisted(() => ({ papel: null, permissoes: [] }));

vi.mock('../../services/api.js', async (importOriginal) => {
  const { apiVazia } = await import('../../test/snapshotConsulta.jsx');
  return apiVazia(await importOriginal());
});
// Só o contexto é montado; usePapel e capacidadesPapel são os de verdade.
vi.mock('../../contexts/OrgContext', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    useOrg: () => ({ ...real.useOrg(), orgId: 'org-1', roleUserId: 'ru-1', contextStatus: 'ready', ...contexto }),
  };
});

// Descrição única de cada cartão, na ordem da grade.
const DESCRICAO = {
  anamnese: 'Ficha e histórico clínico',
  avaliacao: 'Fotos e desenho sobre as imagens',
  planejamento: 'Planos de tratamento e procedimentos',
  termos: 'Consentimentos e assinaturas',
  procedimento: 'Registro, fotos e finalização',
  'retorno-avulso': 'Avaliar retorno de procedimento anterior',
  retorno: 'Foto do resultado, avaliação pós, mapa de retoque e conclusão',
};
const CONSULTA = ['anamnese', 'avaliacao', 'planejamento', 'termos', 'procedimento', 'retorno-avulso'];
const RETORNO = ['anamnese', 'avaliacao', 'planejamento', 'termos', 'retorno'];

const REALIZAR = 'ATENDIMENTO_REALIZAR';
const AVALIACAO = 'ATENDIMENTO_AVALIACAO_VER';
const PLANEJAMENTO = 'ATENDIMENTO_PLANEJAMENTO_VER';
const ORCAMENTO = 'PACIENTE_ORCAMENTO_VER';
const PROCEDIMENTO = 'ATENDIMENTO_PROCEDIMENTO_EXECUTAR';
const DOS_CARTOES = [REALIZAR, AVALIACAO, PLANEJAMENTO, ORCAMENTO, PROCEDIMENTO];
const sem = (...codigos) => Object.values(PERMISSOES).filter((c) => !codigos.includes(c));

async function montar({ papel = 'CST_TESTE', permissoes = [], ...props } = {}) {
  Object.assign(contexto, { papel, permissoes });
  render(<ConsultaHub paciente={{ id: 'p-1', nome: 'Ana Souza' }} onSelectModule={() => {}} {...props} />);
  await assentar();
}

function cartoes() {
  // sinal positivo: a grade montou ("Termos" nunca depende de permissão)
  screen.getByText(DESCRICAO.termos);
  return Object.keys(DESCRICAO).filter((id) => screen.queryByText(DESCRICAO[id]));
}

describe('ConsultaHub · cartões por permissão', () => {
  beforeEach(() => vi.clearAllMocks());

  it('os códigos usados aqui são códigos reais do front', () => {
    expect(Object.values(PERMISSOES)).toEqual(expect.arrayContaining(DOS_CARTOES));
  });

  it.each([
    ['nenhum código', [], ['termos', 'retorno-avulso']],
    [REALIZAR, [REALIZAR], ['anamnese', 'termos', 'retorno-avulso']],
    [AVALIACAO, [AVALIACAO], ['avaliacao', 'termos', 'retorno-avulso']],
    [PLANEJAMENTO, [PLANEJAMENTO], ['planejamento', 'termos', 'retorno-avulso']],
    [ORCAMENTO, [ORCAMENTO], ['planejamento', 'termos', 'retorno-avulso']],
    [PROCEDIMENTO, [PROCEDIMENTO], ['termos', 'procedimento', 'retorno-avulso']],
  ])('consulta só com %s', async (_nome, permissoes, esperado) => {
    await montar({ permissoes });
    expect(cartoes()).toEqual(esperado);
  });

  it.each([
    ['anamnese', [REALIZAR]],
    ['avaliacao', [AVALIACAO]],
    ['planejamento', [PLANEJAMENTO, ORCAMENTO]],
    ['procedimento', [PROCEDIMENTO]],
  ])('consulta com tudo menos o de %s: só esse cartão some', async (cartao, codigos) => {
    await montar({ permissoes: sem(...codigos) });
    expect(cartoes()).toEqual(CONSULTA.filter((id) => id !== cartao));
  });

  it.each([
    ['nenhum código', [], ['termos']],
    [REALIZAR, [REALIZAR], ['anamnese', 'termos', 'retorno']],
    [AVALIACAO, [AVALIACAO], ['avaliacao', 'termos']],
    [PLANEJAMENTO, [PLANEJAMENTO], ['planejamento', 'termos']],
    [PROCEDIMENTO, [PROCEDIMENTO], ['termos']],
    ['tudo menos ' + REALIZAR, sem(REALIZAR), ['avaliacao', 'planejamento', 'termos']],
  ])('retorno com %s', async (_nome, permissoes, esperado) => {
    await montar({ permissoes, isRetorno: true });
    expect(cartoes()).toEqual(esperado);
  });

  it.each([
    ['consulta', false, CONSULTA],
    ['retorno', true, RETORNO],
  ])('contexto sem papel e sem permissões não esconde nada (%s)', async (_nome, isRetorno, esperado) => {
    await montar({ papel: null, permissoes: [], isRetorno });
    expect(cartoes()).toEqual(esperado);
  });

  it('sem papel mas com permissões o contexto é conhecido: filtra', async () => {
    await montar({ papel: null, permissoes: [AVALIACAO] });
    expect(cartoes()).toEqual(['avaliacao', 'termos', 'retorno-avulso']);
  });

  it.each([
    ['consulta', false, CONSULTA],
    ['retorno', true, RETORNO],
  ])('dono com a lista cheia do servidor vê tudo (%s)', async (_nome, isRetorno, esperado) => {
    await montar({ papel: 'DONO', permissoes: Object.values(PERMISSOES), isRetorno });
    expect(cartoes()).toEqual(esperado);
  });
});

describe('ConsultaHub · itens de plano na resolução de termos', () => {
  beforeEach(() => vi.clearAllMocks());

  it('repassa planejamentoItemIds ao useTermosPendentes (chega ao pedido)', async () => {
    await montar({ catalogoIds: ['cat-1', 'cat-2'], planejamentoItemIds: ['', 'item-2'] });
    expect(termosApi.resolver).toHaveBeenCalledWith({
      pacienteId: 'p-1',
      catalogoIds: ['cat-1', 'cat-2'],
      planejamentoItemIds: ['', 'item-2'],
    });
  });

  it('sem a prop o pedido não leva planejamentoItemIds', async () => {
    await montar({ catalogoIds: ['cat-1'] });
    expect(termosApi.resolver).toHaveBeenCalledWith({ pacienteId: 'p-1', catalogoIds: ['cat-1'] });
  });
});
