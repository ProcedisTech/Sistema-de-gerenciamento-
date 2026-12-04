import { describe, expect, it } from 'vitest';
import { planejamentoItemIdsDaSessao } from './termoResolucao.js';

describe('planejamentoItemIdsDaSessao', () => {
  it("item de plano sai na posição do catálogo dele; avulso e catálogo sem linha saem ''", () => {
    const sessao = [
      { catalogoProcedimentoSaudeId: 'cat-c', planejamentoItemId: 'item-c' },
      { catalogoProcedimentoSaudeId: 'cat-b' },
      { nomeProcedimentoCatalogoId: 'cat-a', planejamentoItemId: 'item-a' },
    ];
    expect(planejamentoItemIdsDaSessao(['cat-a', 'cat-b', 'cat-sem-linha', 'cat-c'], sessao)).toEqual([
      'item-a',
      '',
      '',
      'item-c',
    ]);
  });

  it('linha avulsa não empresta o item; a linha de plano do mesmo catálogo vale', () => {
    const avulsa = { catalogoProcedimentoSaudeId: 'cat-a', isAvulso: true, planejamentoItemId: 'item-avulso' };
    const doPlano = { catalogoProcedimentoSaudeId: 'cat-a', planejamentoItemId: 'item-plano' };
    expect(planejamentoItemIdsDaSessao(['cat-a'], [null, avulsa, doPlano])).toEqual(['item-plano']);
    expect(planejamentoItemIdsDaSessao(['cat-a'], [avulsa])).toEqual([]);
  });

  it.each(['catalogoProcedimentoId', 'catalogoId', 'id'])('reconhece o catálogo da linha em %s', (campo) => {
    expect(planejamentoItemIdsDaSessao(['cat-a'], [{ [campo]: 'cat-a', planejamentoItemId: 'item-a' }])).toEqual([
      'item-a',
    ]);
  });

  it.each([
    ['só linhas sem plano', ['cat-a', 'cat-b'], [{ catalogoId: 'cat-a' }, { catalogoId: 'cat-b', isAvulso: true }]],
    ['item de plano de catálogo que não foi pedido', ['cat-a'], [{ catalogoId: 'cat-z', planejamentoItemId: 'z' }]],
    ["catálogo '' não casa com linha sem catálogo", [''], [{ planejamentoItemId: 'item-solto' }]],
    ['sessão vazia', ['cat-a'], []],
    ['sem catálogos nem sessão', undefined, undefined],
  ])('nenhum de plano devolve [] (%s)', (_nome, catalogoIds, sessao) => {
    expect(planejamentoItemIdsDaSessao(catalogoIds, sessao)).toEqual([]);
  });
});
