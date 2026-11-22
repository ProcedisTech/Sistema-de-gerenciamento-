import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RelatoAcompanhamentoModal } from './RelatoAcompanhamentoModal.jsx';

vi.mock('../../services/api.js', () => ({
  buscarRelatoPorSessao: vi.fn(),
  criarRelatoAcompanhamento: vi.fn(),
  atualizarRelatoAcompanhamento: vi.fn(),
  getApiErrorDetail: vi.fn(),
}));
vi.mock('../../hooks/usePapel.js', async (orig) => ({
  ...(await orig()),
  usePapel: vi.fn(),
}));

import {
  atualizarRelatoAcompanhamento,
  buscarRelatoPorSessao,
  criarRelatoAcompanhamento,
  getApiErrorDetail,
} from '../../services/api.js';
import { PERMISSOES, usePapel } from '../../hooks/usePapel.js';

const SESSAO = 'abcdef1234567890';
const PROCS = [
  { id: 'p-1', procedimentoNome: 'Botox' },
  { id: 'p-2', nome: 'Peeling' },
  { id: 'p-3' },
];

function papel(...codigos) {
  usePapel.mockReturnValue({ hasPerm: (c) => codigos.includes(c) });
}

function abrir(props = {}) {
  const p = {
    isOpen: true,
    onClose: vi.fn(),
    procedimentoFeitoId: SESSAO,
    pacienteId: 'pac-1',
    procedures: PROCS,
    onConfirmProsseguir: vi.fn(),
    onAjustarPlano: vi.fn(),
    ...props,
  };
  return { ...render(<RelatoAcompanhamentoModal {...p} />), props: p };
}

const erro404 = () => Object.assign(new Error('nf'), { status: 404 });
const RELATO = {
  relatoAcompanhamentoId: 'r-9',
  evolucao: 'Melhora',
  reacoes: '',
  observacoes: 'Ok',
  podeProsseguir: true,
};

describe('RelatoAcompanhamentoModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getApiErrorDetail.mockReturnValue('');
    buscarRelatoPorSessao.mockRejectedValue(erro404());
    papel(PERMISSOES.PRONTUARIO_EDITAR);
  });

  it('fechado nao renderiza nada nem busca', () => {
    const { container } = abrir({ isOpen: false });
    expect(container).toBeEmptyDOMElement();
    expect(buscarRelatoPorSessao).not.toHaveBeenCalled();
  });

  it('carrega: mostra aviso e depois o formulario vazio no 404', async () => {
    abrir();
    expect(screen.getByText('Carregando relato...')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Salvar relato' })).toBeEnabled();
    expect(buscarRelatoPorSessao).toHaveBeenCalledWith(SESSAO);
    expect(screen.getByText('Sessão #abcdef12')).toBeInTheDocument();
    expect(screen.queryByText(/não foi possível/i)).toBeNull();
  });

  it('relato existente abre em leitura com Editar e rodape Prosseguir', async () => {
    buscarRelatoPorSessao.mockResolvedValue(RELATO);
    const { props } = abrir();
    await screen.findByText('Melhora');
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('Sim')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Prosseguir para Execução' }));
    expect(props.onConfirmProsseguir).toHaveBeenCalledTimes(1);
  });

  it('relato nao apto mostra Ajustar Plano', async () => {
    buscarRelatoPorSessao.mockResolvedValue({ ...RELATO, podeProsseguir: false });
    const { props } = abrir();
    await userEvent.click(await screen.findByRole('button', { name: 'Ajustar Plano' }));
    expect(props.onAjustarPlano).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Não')).toBeInTheDocument();
  });

  it('cria o relato novo com o payload do formulario', async () => {
    criarRelatoAcompanhamento.mockResolvedValue({
      relatoAcompanhamentoId: 'r-1',
      evolucao: 'Evol',
      reacoes: 'Reac',
      observacoes: 'Obs',
      podeProsseguir: true,
    });
    abrir();
    await screen.findByRole('button', { name: 'Salvar relato' });
    await userEvent.type(screen.getByLabelText('Evolução desde a última sessão'), 'Evol');
    await userEvent.type(screen.getByLabelText('Reações ou intercorrências'), 'Reac');
    await userEvent.type(screen.getByLabelText('Observações gerais'), 'Obs');
    await userEvent.click(screen.getByRole('switch', { name: 'Paciente apto para próxima sessão' }));
    expect(screen.getByText('Apto para próxima sessão')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar relato' }));
    expect(criarRelatoAcompanhamento).toHaveBeenCalledWith({
      procedimentoFeitoId: SESSAO,
      pacienteId: 'pac-1',
      evolucao: 'Evol',
      reacoes: 'Reac',
      observacoes: 'Obs',
      podeProsseguir: true,
    });
    expect(atualizarRelatoAcompanhamento).not.toHaveBeenCalled();
    expect(await screen.findByText('Relato salvo com sucesso.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument();
  });

  it('atualiza o relato existente (editar, salvar)', async () => {
    buscarRelatoPorSessao.mockResolvedValue(RELATO);
    atualizarRelatoAcompanhamento.mockResolvedValue({ ...RELATO, evolucao: 'Nova' });
    abrir();
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    const evo = screen.getByLabelText('Evolução desde a última sessão');
    await userEvent.clear(evo);
    await userEvent.type(evo, 'Nova');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar relato' }));
    expect(atualizarRelatoAcompanhamento).toHaveBeenCalledWith('r-9', {
      procedimentoFeitoId: SESSAO,
      pacienteId: 'pac-1',
      evolucao: 'Nova',
      reacoes: '',
      observacoes: 'Ok',
      podeProsseguir: true,
    });
    expect(criarRelatoAcompanhamento).not.toHaveBeenCalled();
    expect(await screen.findByText('Relato atualizado com sucesso.')).toBeInTheDocument();
  });

  it('cancelar edicao volta a leitura sem salvar', async () => {
    buscarRelatoPorSessao.mockResolvedValue(RELATO);
    abrir();
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar edição' }));
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument();
    expect(atualizarRelatoAcompanhamento).not.toHaveBeenCalled();
  });

  it('erro ao carregar: detalhe do corpo, message do erro e frase fixa', async () => {
    getApiErrorDetail.mockReturnValue('Detalhe do corpo');
    buscarRelatoPorSessao.mockRejectedValue(new Error('x'));
    const a = abrir();
    expect(await screen.findByText('Detalhe do corpo')).toBeInTheDocument();
    a.unmount();

    getApiErrorDetail.mockReturnValue('');
    buscarRelatoPorSessao.mockRejectedValue(new Error('Falha de rede'));
    const b = abrir();
    expect(await screen.findByText('Falha de rede')).toBeInTheDocument();
    b.unmount();

    buscarRelatoPorSessao.mockRejectedValue({});
    abrir();
    expect(await screen.findByText('Não foi possível carregar o relato desta sessão.')).toBeInTheDocument();
  });

  it('erro ao salvar: detalhe e frase fixa, formulario mantido', async () => {
    getApiErrorDetail.mockReturnValue('Corpo ruim');
    criarRelatoAcompanhamento.mockRejectedValue(new Error('x'));
    abrir();
    await userEvent.click(await screen.findByRole('button', { name: 'Salvar relato' }));
    expect(await screen.findByText('Corpo ruim')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar relato' })).toBeEnabled();

    getApiErrorDetail.mockReturnValue('');
    criarRelatoAcompanhamento.mockRejectedValue({});
    await userEvent.click(screen.getByRole('button', { name: 'Salvar relato' }));
    expect(await screen.findByText('Não foi possível salvar o relato de acompanhamento.')).toBeInTheDocument();
  });

  it('sem paciente: erro e nenhuma chamada', async () => {
    abrir({ pacienteId: undefined });
    expect(await screen.findByText(/paciente desta sessão não foi identificado/i)).toBeInTheDocument();
    expect(buscarRelatoPorSessao).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Salvar relato' })).toBeDisabled();
  });

  it('sem procedimento: select ignora item invalido, exige escolha e busca ao escolher', async () => {
    abrir({ procedimentoFeitoId: '' });
    const select = await screen.findByLabelText('Procedimento da sessão');
    expect(buscarRelatoPorSessao).not.toHaveBeenCalled();
    expect([...select.options].map((o) => o.text)).toEqual(['Selecione o procedimento...', 'Botox', 'Peeling']);
    expect(screen.getByText('Sessão')).toBeInTheDocument();
    fireEvent.submit(screen.getByLabelText('Observações gerais').form);
    expect(await screen.findByText('Selecione o procedimento')).toBeInTheDocument();
    expect(criarRelatoAcompanhamento).not.toHaveBeenCalled();
    await userEvent.selectOptions(select, 'p-2');
    await waitFor(() => expect(buscarRelatoPorSessao).toHaveBeenCalledWith('p-2'));
    expect(await screen.findByText('Sessão #p-2')).toBeInTheDocument();
  });

  it('fecha por Escape, X e fundo; o cartao nao fecha', async () => {
    const { props } = abrir();
    await screen.findByRole('button', { name: 'Salvar relato' });
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(props.onClose).toHaveBeenCalledTimes(2);
    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(props.onClose).toHaveBeenCalledTimes(3);
    fireEvent.mouseDown(screen.getByText('Relato de acompanhamento'));
    expect(props.onClose).toHaveBeenCalledTimes(3);
  });

  describe('permissao', () => {
    it('sem PRONTUARIO_EDITAR: novo relato fica so leitura e sem Salvar', async () => {
      papel();
      abrir();
      const evo = await screen.findByLabelText('Evolução desde a última sessão');
      expect(evo).toHaveAttribute('readonly');
      expect(screen.getByRole('switch')).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Salvar relato' })).toBeNull();
    });

    it('sem PRONTUARIO_EDITAR: relato existente sem Editar, mas Prosseguir segue', async () => {
      papel();
      buscarRelatoPorSessao.mockResolvedValue(RELATO);
      abrir();
      await screen.findByText('Melhora');
      expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Salvar relato' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Prosseguir para Execução' })).toBeInTheDocument();
    });

    it('sem permissao o envio do formulario nao chama a API', async () => {
      papel();
      abrir();
      await screen.findByLabelText('Observações gerais');
      fireEvent.submit(screen.getByLabelText('Observações gerais').form);
      expect(criarRelatoAcompanhamento).not.toHaveBeenCalled();
    });

    it('com PRONTUARIO_EDITAR tudo habilitado', async () => {
      abrir();
      const evo = await screen.findByLabelText('Evolução desde a última sessão');
      expect(evo).not.toHaveAttribute('readonly');
      expect(screen.getByRole('switch')).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Salvar relato' })).toBeEnabled();
    });
  });
});
