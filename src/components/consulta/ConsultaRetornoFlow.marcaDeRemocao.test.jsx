import React, { useEffect, useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import { limparAmbienteSnapshot, prepararAmbienteSnapshot } from '../../test/snapshotConsulta.jsx';
import { VISTA_MAPA_APLICACAO_PADRAO } from '../../constants/vistasMapaAplicacao.js';
import { useMapaAplicacaoState } from '../hooks/useMapaAplicacaoState.js';
import { ConsultaRetornoFlow } from './ConsultaRetornoFlow.jsx';
import {
  baseDosItens,
  diferencasDosItens,
  esquecerMarcaDeRemocao,
  itensMarcadosParaRemover,
  linhaDoItemServidor,
  mapearItensDaSessao,
} from './consultaServidor.js';

vi.mock('../../services/api.js', async (importOriginal) => {
  const { apiVazia } = await import('../../test/snapshotConsulta.jsx');
  return apiVazia(await importOriginal());
});
vi.mock('../../contexts/OrgContext', async (importOriginal) => {
  const { orgComTodasPermissoes } = await import('../../test/snapshotConsulta.jsx');
  const { PERMISSOES } = await import('../../constants/permissoes.js');
  return orgComTodasPermissoes(await importOriginal(), Object.values(PERMISSOES));
});

const CAT_X = '11111111-1111-4111-8111-111111111111';
const CAT_Y = '22222222-2222-4222-8222-222222222222';
const noop = () => {};

const itens = [
  { id: 'srv-x', ordem: 0, agendaId: 'ag-1', catalogoProcedimentoSaudeId: CAT_X, procedimentoNome: 'Toxina X' },
  { id: 'srv-y', ordem: 1, agendaId: null, catalogoProcedimentoSaudeId: CAT_Y, procedimentoNome: 'Bioestimulador Y' },
];
const base = baseDosItens(itens);

let sessaoAtual = [];

function Harness() {
  const mapaRetornoState = useMapaAplicacaoState();
  const [procedimentosSessao, setProcedimentosSessao] = useState(() => itens.map(linhaDoItemServidor));
  sessaoAtual = procedimentosSessao;
  useEffect(() => {
    mapaRetornoState.setFotoVista(VISTA_MAPA_APLICACAO_PADRAO, { displayUrl: 'blob:foto', source: 'upload' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <ConsultaRetornoFlow
      pacienteId="pac-1"
      procedimentoFeitoOrigemId="pf-origem-1"
      catalogoId={CAT_X}
      nomeProcedimento="Toxina X"
      onOrigemResolved={noop}
      procedimentosSessao={procedimentosSessao}
      setProcedimentosSessao={setProcedimentosSessao}
      mapaRetornoState={mapaRetornoState}
      houveRetoque
      setHouveRetoque={noop}
      onConcluirRetorno={noop}
    />
  );
}

describe('ConsultaRetornoFlow — remover marca o item para o servidor', () => {
  beforeEach(() => {
    prepararAmbienteSnapshot();
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  });
  afterEach(() => {
    esquecerMarcaDeRemocao();
    limparAmbienteSnapshot();
  });

  it('tirar o segundo procedimento no retorno marca só o itemId dele e o diff manda apagar só ele', async () => {
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: /Abrir Mapeamento/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir menu de ferramentas' }));
    const remover = await screen.findByRole('button', { name: 'Remover Bioestimulador Y' });
    await act(async () => {
      fireEvent.click(remover);
    });

    await waitFor(() => expect(sessaoAtual.map((p) => p.itemId)).toEqual(['srv-x']));

    const marcados = itensMarcadosParaRemover();
    expect([...marcados]).toContain('srv-y');
    expect([...marcados]).not.toContain('srv-x');

    const mapa = mapearItensDaSessao(sessaoAtual, itens);
    expect(diferencasDosItens(sessaoAtual, mapa, base, marcados).remover).toEqual(['srv-y']);
  });
});

