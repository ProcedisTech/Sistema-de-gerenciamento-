import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ModalDeCancelamento from './CancelarAgendaModal.jsx';
import { usePapel } from '../../hooks/usePapel.js';
import { motivosCancelamentoApi } from '../../services/api.js';

vi.mock('../../hooks/usePapel.js', () => ({ usePapel: vi.fn() }));
vi.mock('../../services/api.js', async () => ({
  motivosCancelamentoApi: { listar: vi.fn() },
  getApiErrorToastMessage: vi.fn((erro, padrao) => erro?.message || padrao),
}));

const motivosBase = [
  { motivoCancelamentoId: 'm-1', codigo: 'paciente_desistiu', nome: 'Paciente desistiu', ativo: true },
  { motivoCancelamentoId: 'm-2', codigo: 'outro', nome: 'Outro motivo', ativo: true },
  { motivoCancelamentoId: 'm-3', codigo: 'antigo', nome: 'Motivo aposentado', ativo: false },
];

function abrir(props = {}) {
  const onClose = vi.fn();
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  render(<ModalDeCancelamento agenda={{ id: 'a-1' }} onClose={onClose} onConfirm={onConfirm} {...props} />);
  return { onClose, onConfirm };
}

const botaoConfirmar = () => screen.getByRole('button', { name: /confirmar cancelamento|cancelando/i });

afterEach(() => vi.clearAllMocks());

beforeEach(async () => {
  usePapel.mockImplementation(() => ({ canDeleteAgenda: true }));
  motivosCancelamentoApi.listar.mockResolvedValue(motivosBase);
});

describe('CancelarAgendaModal: quem pode abrir', () => {
  it('mostra o modal para papel com canDeleteAgenda true', async () => {
    abrir();
    expect(screen.getByRole('heading', { name: 'Cancelar agendamento' })).toBeInTheDocument();
    await screen.findByText('Paciente desistiu');
  });

  it('não desenha nada com canDeleteAgenda false', async () => {
    usePapel.mockReturnValue({ canDeleteAgenda: false });
    const { onConfirm } = abrir();
    expect(screen.queryByRole('heading', { name: 'Cancelar agendamento' })).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
    await waitFor(() => expect(motivosCancelamentoApi.listar).toHaveBeenCalled());
  });

  it('sem a flag no papel, o modal abre (só false bloqueia)', async () => {
    usePapel.mockReturnValue({});
    abrir();
    expect(screen.getByRole('heading', { name: 'Cancelar agendamento' })).toBeInTheDocument();
    await screen.findByText('Paciente desistiu');
  });
});

describe('CancelarAgendaModal: motivos e confirmação', () => {
  it('lista só os motivos ativos depois de carregar', async () => {
    abrir();
    expect(screen.getByText(/Carregando motivos/)).toBeInTheDocument();
    await screen.findByText('Paciente desistiu');
    expect(screen.getByText('Outro motivo')).toBeInTheDocument();
    expect(screen.queryByText('Motivo aposentado')).toBeNull();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
  });

  it('confirmar fica desabilitado até escolher um motivo', async () => {
    const { onConfirm } = abrir();
    await screen.findByText('Paciente desistiu');
    expect(botaoConfirmar()).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Paciente desistiu'));
    expect(botaoConfirmar()).toBeEnabled();
    fireEvent.click(botaoConfirmar());
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(onConfirm).toHaveBeenCalledWith({
      motivoCancelamentoId: 'm-1',
      motivoCancelamentoTexto: undefined,
      cancelarRetornos: [],
    });
  });

  it('o comentário opcional segue aparado no envio', async () => {
    const { onConfirm } = abrir();
    await screen.findByText('Paciente desistiu');
    fireEvent.click(screen.getByLabelText('Paciente desistiu'));
    fireEvent.change(screen.getByPlaceholderText('Detalhes adicionais para a clínica'), {
      target: { value: '  viajou  ' },
    });
    fireEvent.click(botaoConfirmar());
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(onConfirm.mock.calls[0][0].motivoCancelamentoTexto).toBe('viajou');
  });

  it('o motivo "outro" exige descrição antes de liberar a confirmação', async () => {
    const { onConfirm } = abrir();
    await screen.findByText('Outro motivo');
    fireEvent.click(screen.getByLabelText('Outro motivo'));
    expect(screen.getByText('Descreva o motivo *')).toBeInTheDocument();
    expect(botaoConfirmar()).toBeDisabled();
    const campo = screen.getByPlaceholderText('Explique o motivo do cancelamento');
    fireEvent.change(campo, { target: { value: '   ' } });
    expect(botaoConfirmar()).toBeDisabled();
    fireEvent.change(campo, { target: { value: 'Clínica fechada' } });
    expect(botaoConfirmar()).toBeEnabled();
    fireEvent.click(botaoConfirmar());
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(onConfirm.mock.calls[0][0]).toMatchObject({
      motivoCancelamentoId: 'm-2',
      motivoCancelamentoTexto: 'Clínica fechada',
    });
  });

  it('a descrição é cortada em 500 caracteres', async () => {
    abrir();
    await screen.findByText('Outro motivo');
    fireEvent.click(screen.getByLabelText('Outro motivo'));
    fireEvent.change(screen.getByPlaceholderText('Explique o motivo do cancelamento'), {
      target: { value: 'x'.repeat(650) },
    });
    expect(screen.getByText('500/500')).toBeInTheDocument();
  });

  it('mostra a mensagem de erro quando a lista de motivos falha', async () => {
    motivosCancelamentoApi.listar.mockRejectedValue(new Error('Servidor fora do ar'));
    abrir();
    expect(await screen.findByText('Servidor fora do ar')).toBeInTheDocument();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(botaoConfirmar()).toBeDisabled();
  });
});

describe('CancelarAgendaModal: retornos vinculados e botões', () => {
  const retornos = [
    { agendaId: 'r-1', data: '2026-03-10', horaInicio: '09:00' },
    { agendaId: 'r-2', data: '2026-03-17', horaInicio: '10:30' },
  ];

  it('avisa dos retornos e os envia junto por padrão', async () => {
    const { onConfirm } = abrir({ retornosVinculados: retornos });
    await screen.findByText('Paciente desistiu');
    expect(screen.getByText('Retorno vinculado detectado')).toBeInTheDocument();
    expect(screen.getByText(/2 retornos agendados/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeChecked();
    fireEvent.click(screen.getByLabelText('Paciente desistiu'));
    fireEvent.click(botaoConfirmar());
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(onConfirm.mock.calls[0][0].cancelarRetornos).toEqual(retornos);
  });

  it('desmarcar a caixa manda a lista de retornos vazia', async () => {
    const { onConfirm } = abrir({ retornosVinculados: retornos.slice(0, 1) });
    await screen.findByText('Paciente desistiu');
    expect(screen.getByText(/1 retorno agendado/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByLabelText('Paciente desistiu'));
    fireEvent.click(botaoConfirmar());
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(onConfirm.mock.calls[0][0].cancelarRetornos).toEqual([]);
  });

  it('sem retornos, o aviso não aparece', async () => {
    abrir();
    await screen.findByText('Paciente desistiu');
    expect(screen.queryByText('Retorno vinculado detectado')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('Voltar chama onClose', async () => {
    const { onClose } = abrir();
    await screen.findByText('Paciente desistiu');
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('enquanto envia, trava os botões e troca o texto', async () => {
    abrir({ isSubmitting: true });
    await screen.findByText('Paciente desistiu');
    expect(screen.getByRole('button', { name: 'Cancelando...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeDisabled();
  });
});
