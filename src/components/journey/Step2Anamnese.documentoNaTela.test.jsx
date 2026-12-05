import React, { createRef } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { Step2Anamnese } from './Step2Anamnese.jsx';

vi.mock('../../services/api', () => ({
  anamneseApi: {
    listFichas: vi.fn(),
    listPaciente: vi.fn(),
    getFicha: vi.fn(),
    getPaciente: vi.fn(),
    getDocumento: vi.fn(),
  },
  anamneseEnvioApi: { cancelar: vi.fn(), status: vi.fn() },
  getOrgId: () => null,
  setOrgId: vi.fn(),
}));

vi.mock('../../hooks/usePerfilClinico', () => ({ usePerfilClinico: () => ({}) }));
vi.mock('../perfil-clinico/PerfilClinicoBloco', () => ({ PerfilClinicoBloco: () => null }));
vi.mock('../anamnese/DynamicQuestion.jsx', () => ({
  DynamicQuestion: ({ pergunta }) => <div data-testid={`dq-${pergunta?.id}`}>{pergunta?.enunciado}</div>,
}));
vi.mock('../anamnese/AnamneseDocumentoAssinadoView.jsx', () => ({
  AnamneseDocumentoView: ({ preenchimentoId }) => <div data-testid="documento-stub">{preenchimentoId}</div>,
}));

import { anamneseApi } from '../../services/api';

const FICHA = 'f1';
const FICHA_COM_OBRIGATORIA = {
  id: FICHA,
  nome: 'Estética',
  itens: [
    { ordem: 1, obrigatorio: true, pergunta: { id: 'q1', enunciado: 'Pergunta um', tipoResposta: 'texto' } },
  ],
};
const assinada = {
  id: 'pre-assinada',
  anamneseId: FICHA,
  status: 'finalizada',
  preenchidoPorPaciente: false,
  quantidadeRespostas: 9,
  dataHora: '2026-08-01T10:00:00Z',
};

const rascunhoComResposta = {
  pacienteId: 'p1',
  fichaSelecionadaId: FICHA,
  fichaDropdownNovo: FICHA,
  respostas: { q1: { perguntaId: 'q1', tipoResposta: 'texto', respostaTexto: 'digitado e nao salvo' } },
  preenchimentoAnterior: null,
  modoVisualizacao: false,
};
const rascunhoSemResposta = { ...rascunhoComResposta, respostas: {} };

async function montarComDocumento(savedAnamneseState) {
  const ref = createRef();
  render(
    <Step2Anamnese
      ref={ref}
      consultaMode
      pacienteId="p1"
      queixa=""
      setQueixa={() => {}}
      expectativas=""
      setExpectativas={() => {}}
      savedAnamneseState={savedAnamneseState}
      onSavedAnamneseStateChange={vi.fn()}
    />,
  );
  await screen.findByTestId('documento-stub');
  await waitFor(() => expect(anamneseApi.getFicha).toHaveBeenCalled());
  await act(async () => {}); // ficha do rascunho entregue ao estado escondido
  return ref;
}

describe('Step2Anamnese: com o documento na tela, o estado escondido do formulário não conta', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    anamneseApi.listFichas.mockResolvedValue([{ id: FICHA, nome: 'Estética' }]);
    anamneseApi.listPaciente.mockResolvedValue([assinada]);
    anamneseApi.getFicha.mockResolvedValue(FICHA_COM_OBRIGATORIA);
  });

  it('cabeçalho e "Nova ficha" aparecem e isDirty() é false', async () => {
    const ref = await montarComDocumento(rascunhoComResposta);
    expect(screen.getByRole('heading', { name: 'Anamnese' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nova ficha' })).toBeInTheDocument();
    expect(ref.current.isDirty()).toBe(false);
  });

  it('skipQueixaExpectativas() é true', async () => {
    const ref = await montarComDocumento(rascunhoComResposta);
    expect(ref.current.skipQueixaExpectativas()).toBe(true);
  });

  it('validateObrigatorias() não cobra pergunta obrigatória do formulário escondido', async () => {
    const ref = await montarComDocumento(rascunhoSemResposta);
    expect(ref.current.validateObrigatorias()).toEqual({ ok: true, faltando: [] });
  });

  it('contraprova: "Nova ficha" traz o formulário de volta e o aviso volta junto', async () => {
    const user = userEvent.setup();
    const ref = await montarComDocumento(rascunhoSemResposta);

    await user.click(screen.getByRole('button', { name: 'Nova ficha' }));

    await screen.findByText('Dados clínicos do paciente');
    expect(screen.queryByTestId('documento-stub')).not.toBeInTheDocument();
    expect(ref.current.isDirty()).toBe(true);
    expect(ref.current.skipQueixaExpectativas()).toBe(false);
    // a ficha está carregada e a obrigatória sem resposta é cobrada (prova que o caso 3 tinha o que cobrar)
    expect(ref.current.validateObrigatorias()).toEqual({ ok: false, faltando: ['q1'] });
  });

  it('depois de recarregarAposSolicitacao com o documento na tela, isDirty() é false', async () => {
    const ref = await montarComDocumento(rascunhoComResposta);

    await act(async () => {
      await ref.current.recarregarAposSolicitacao();
    });

    expect(screen.getByTestId('documento-stub')).toBeInTheDocument();
    expect(ref.current.isDirty()).toBe(false);
  });
});
